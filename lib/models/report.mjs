import mongoose from "mongoose";

const schema = new mongoose.Schema(
  {
    userId: { type: String, required: true, index: true },
    targetType: { type: String, enum: ["beach", "review"], required: true },
    targetId: { type: mongoose.Schema.Types.ObjectId, required: true },
    reason: { type: String, required: true },
    details: { type: String, maxlength: 1000, default: "" },
    status: { type: String, enum: ["open", "resolved"], default: "open" },
    resolvedBy: { type: String },
    resolvedAt: { type: Date },
  },
  { timestamps: true },
);
schema.index({ userId: 1, targetType: 1, targetId: 1 }, { unique: true });
export default mongoose.models.Report || mongoose.model("Report", schema);
