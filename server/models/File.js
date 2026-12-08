import mongoose from "mongoose";

const fileSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    originalName: { type: String, required: true },
    blobName: { type: String, required: true, unique: true },
    size: { type: Number, required: true },
    contentType: { type: String, default: "application/octet-stream" },
    // "pending" = upload link issued, "uploaded" = confirmed to exist in Blob Storage
    status: { type: String, enum: ["pending", "uploaded"], default: "pending" },
    shareToken: { type: String, index: true, sparse: true },
    shareExpiresAt: { type: Date },
  },
  { timestamps: true }
);

export default mongoose.model("File", fileSchema);
