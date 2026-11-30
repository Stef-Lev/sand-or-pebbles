import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    beachId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    userId: { type: String, required: true, index: true },
    authorName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, maxlength: 2000 },
    waterQuality: { type: Number, min: 1, max: 5, default: null },
    sandQuality: { type: Number, min: 1, max: 6, default: null },
    visitDate: { type: String, default: "" },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true },
);
schema.index({ beachId: 1, userId: 1 }, { unique: true });
export default mongoose.models.Review || mongoose.model("Review", schema);
