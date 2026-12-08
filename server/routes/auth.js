import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const router = Router();

const issueToken = (user) =>
  jwt.sign({ sub: user._id.toString() }, process.env.JWT_SECRET, { expiresIn: "7d" });

router.post("/register", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password || password.length < 8) {
      return res.status(400).json({ error: "Enter an email and a password of at least 8 characters." });
    }
    if (await User.findOne({ email })) {
      return res.status(409).json({ error: "That email is already registered." });
    }
    const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 12) });
    res.status(201).json({ token: issueToken(user), email: user.email });
  } catch (err) {
    next(err);
  }
});

router.post("/login", async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email: (email || "").toLowerCase().trim() });
    // Same message for both failures so attackers cannot tell which emails exist
    if (!user || !(await bcrypt.compare(password || "", user.passwordHash))) {
      return res.status(401).json({ error: "Incorrect email or password." });
    }
    res.json({ token: issueToken(user), email: user.email });
  } catch (err) {
    next(err);
  }
});

export default router;
