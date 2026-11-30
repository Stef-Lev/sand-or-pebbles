import mongoose from "mongoose";

const imageSchema = new mongoose.Schema(
  {
    ownerId: { type: String, required: true, index: true },
    purpose: { type: String, enum: ["beach", "profile"], required: true },
    data: { type: Buffer, required: true, select: false },
    hidden: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "images" },
);

export default mongoose.models.Image || mongoose.model("Image", imageSchema);
