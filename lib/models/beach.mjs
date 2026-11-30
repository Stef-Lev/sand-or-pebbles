import mongoose from "mongoose";
import { translate } from "../i18n.mjs";
import {
  FACILITIES,
  GREECE_BOUNDS,
  REGIONS,
  findDuplicateBeach,
  normalizedBeachKey,
} from "../catalog.mjs";
import { RequestError } from "../validation.mjs";
const Schema = mongoose.Schema;

const BeachSchema = new Schema(
  {
    ownerId: {
      type: String,
      index: true,
    },
    hidden: { type: Boolean, default: false },
    title: {
      type: String,
      required: [true, translate("en", "errors.titleRequired")],
    },
    location: {
      type: String,
      required: [true, translate("en", "errors.locationRequired")],
    },
    region: { type: String, enum: [...REGIONS, null] },
    latitude: {
      type: Number,
      min: GREECE_BOUNDS.latitude[0],
      max: GREECE_BOUNDS.latitude[1],
    },
    longitude: {
      type: Number,
      min: GREECE_BOUNDS.longitude[0],
      max: GREECE_BOUNDS.longitude[1],
    },
    facilities: {
      type: [{ type: String, enum: FACILITIES }],
      default: undefined,
    },
    catalogKey: { type: String, select: false },
    description: {
      type: String,
      required: false,
    },
    imageUrl: {
      type: String,
      required: false,
    },
    sandQuality: {
      type: Number,
      min: 1,
      max: 6,
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: translate("en", "errors.scale", {
          field: "sandQuality",
          max: 6,
        }),
      },
    },
    waterQuality: {
      type: Number,
      min: 1,
      max: 5,
      validate: {
        validator: (value) => value == null || Number.isInteger(value),
        message: translate("en", "errors.scale", {
          field: "waterQuality",
          max: 5,
        }),
      },
    },
  },
  { timestamps: true },
);

// Only indexed catalog entries participate; pre-existing unkeyed rows remain valid.
BeachSchema.index(
  { catalogKey: 1 },
  {
    unique: true,
    partialFilterExpression: { catalogKey: { $type: "string" } },
  },
);
BeachSchema.pre("validate", function () {
  this.catalogKey = normalizedBeachKey(this);
});
BeachSchema.pre("save", async function () {
  const candidates = await this.constructor.find({}).lean();
  if (findDuplicateBeach(candidates, this, this._id)) {
    throw new RequestError("catalog.errors.duplicate", 409);
  }
});
BeachSchema.pre("findOneAndUpdate", async function () {
  const update = this.getUpdate();
  const data = update.$set || update;
  if (typeof data.title !== "string" || typeof data.location !== "string")
    return;
  const candidates = await this.model.find({}).lean();
  if (findDuplicateBeach(candidates, data, this.getFilter()._id)) {
    throw new RequestError("catalog.errors.duplicate", 409);
  }
  data.catalogKey = normalizedBeachKey(data);
});

export default mongoose.models.Beach || mongoose.model("Beach", BeachSchema);
