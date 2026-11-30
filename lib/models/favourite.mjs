import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    beachId: { type: mongoose.Schema.Types.ObjectId, required: true },
    userId: { type: String, required: true },
  },
  { timestamps: true },
);
schema.index({ userId: 1, beachId: 1 }, { unique: true });
export default mongoose.models.Favourite || mongoose.model("Favourite", schema);
