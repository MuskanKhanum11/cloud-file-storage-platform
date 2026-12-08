import { Router } from "express";
import File from "../models/File.js";
import { createSasUrl } from "../lib/storage.js";

const router = Router();

// Public: no login. Works only while the share link has not expired.
router.get("/:token", async (req, res, next) => {
  try {
    const file = await File.findOne({
      shareToken: req.params.token,
      shareExpiresAt: { $gt: new Date() },
      status: "uploaded",
    });
    if (!file) return res.status(404).json({ error: "This link is invalid or has expired." });
    res.json({
      name: file.originalName,
      size: file.size,
      expiresAt: file.shareExpiresAt,
      url: createSasUrl(file.blobName, { permissions: "r", minutes: 5, downloadName: file.originalName }),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
