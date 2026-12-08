import { Router } from "express";
import crypto from "node:crypto";
import path from "node:path";
import File from "../models/File.js";
import User from "../models/User.js";
import { requireAuth } from "../middleware/auth.js";
import { createSasUrl, getBlobSize, deleteBlob } from "../lib/storage.js";

const router = Router();
router.use(requireAuth);

const MB = 1024 * 1024;
const maxFileBytes = () => Number(process.env.MAX_FILE_MB || 50) * MB;
const quotaBytes = () => Number(process.env.USER_QUOTA_MB || 200) * MB;

const cleanName = (name) =>
  path.basename(String(name)).replace(/[^\w.\- ]/g, "_").slice(0, 120) || "file";

const toDto = (f) => ({
  id: f._id,
  name: f.originalName,
  size: f.size,
  contentType: f.contentType,
  createdAt: f.createdAt,
  shareExpiresAt: f.shareExpiresAt && f.shareExpiresAt > new Date() ? f.shareExpiresAt : null,
  shareToken: f.shareExpiresAt && f.shareExpiresAt > new Date() ? f.shareToken : null,
});

// Step 1 of upload: ask for permission. The server checks limits and returns a 10-minute upload link.
// The file itself never passes through this server.
router.post("/upload-url", async (req, res, next) => {
  try {
    const { fileName, size, contentType } = req.body;
    if (!fileName || !Number.isFinite(size) || size <= 0) {
      return res.status(400).json({ error: "A file name and size are required." });
    }
    if (size > maxFileBytes()) {
      return res.status(413).json({ error: `Files can be at most ${process.env.MAX_FILE_MB || 50} MB.` });
    }
    const user = await User.findById(req.userId);
    if (user.usedBytes + size > quotaBytes()) {
      return res.status(413).json({ error: "This upload would exceed your storage quota." });
    }

    const name = cleanName(fileName);
    // Each user's files live under their own prefix, with a random id so names never collide
    const blobName = `${req.userId}/${crypto.randomUUID()}-${name}`;
    const file = await File.create({
      owner: req.userId,
      originalName: name,
      blobName,
      size,
      contentType: contentType || "application/octet-stream",
    });
    const uploadUrl = createSasUrl(blobName, { permissions: "cw", minutes: 10 });
    res.status(201).json({ fileId: file._id, uploadUrl });
  } catch (err) {
    next(err);
  }
});

// Step 2 of upload: the browser says it finished. We verify with Blob Storage rather than trusting the browser.
router.post("/:id/complete", async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, owner: req.userId });
    if (!file) return res.status(404).json({ error: "File not found." });
    if (file.status === "uploaded") return res.json(toDto(file));

    const actualSize = await getBlobSize(file.blobName);
    if (actualSize === null) return res.status(400).json({ error: "The upload did not reach storage." });
    if (actualSize > maxFileBytes()) {
      await deleteBlob(file.blobName);
      await file.deleteOne();
      return res.status(413).json({ error: "The uploaded file is larger than allowed." });
    }

    file.size = actualSize; // store the real size, not the size the browser claimed
    file.status = "uploaded";
    await file.save();
    await User.updateOne({ _id: req.userId }, { $inc: { usedBytes: actualSize } });
    res.json(toDto(file));
  } catch (err) {
    next(err);
  }
});

router.get("/", async (req, res, next) => {
  try {
    const [files, user] = await Promise.all([
      File.find({ owner: req.userId, status: "uploaded" }).sort({ createdAt: -1 }),
      User.findById(req.userId),
    ]);
    res.json({ files: files.map(toDto), usedBytes: user.usedBytes, quotaBytes: quotaBytes() });
  } catch (err) {
    next(err);
  }
});

// Short-lived read link (5 minutes) for the owner
router.get("/:id/download-url", async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, owner: req.userId, status: "uploaded" });
    if (!file) return res.status(404).json({ error: "File not found." });
    res.json({ url: createSasUrl(file.blobName, { permissions: "r", minutes: 5, downloadName: file.originalName }) });
  } catch (err) {
    next(err);
  }
});

// Create a public share link that expires after 1-168 hours
router.post("/:id/share", async (req, res, next) => {
  try {
    const hours = Math.min(Math.max(Number(req.body.hours) || 24, 1), 168);
    const file = await File.findOne({ _id: req.params.id, owner: req.userId, status: "uploaded" });
    if (!file) return res.status(404).json({ error: "File not found." });
    file.shareToken = crypto.randomBytes(24).toString("base64url");
    file.shareExpiresAt = new Date(Date.now() + hours * 3600 * 1000);
    await file.save();
    res.json(toDto(file));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id/share", async (req, res, next) => {
  try {
    const file = await File.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      { $unset: { shareToken: 1, shareExpiresAt: 1 } },
      { new: true }
    );
    if (!file) return res.status(404).json({ error: "File not found." });
    res.json(toDto(file));
  } catch (err) {
    next(err);
  }
});

router.delete("/:id", async (req, res, next) => {
  try {
    const file = await File.findOne({ _id: req.params.id, owner: req.userId });
    if (!file) return res.status(404).json({ error: "File not found." });
    await deleteBlob(file.blobName);
    await file.deleteOne();
    if (file.status === "uploaded") {
      await User.updateOne({ _id: req.userId }, { $inc: { usedBytes: -file.size } });
    }
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

export default router;
