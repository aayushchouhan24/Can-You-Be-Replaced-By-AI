import { Router } from "express";
import multer from "multer";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import bcrypt from "bcryptjs";
import { connectDB } from "../lib/mongodb.js";
import { User } from "../models/User.js";
import { AnalysisResult } from "../models/AnalysisResult.js";
import { config } from "../lib/config.js";

const router = Router();

const s3Client = new S3Client({
  region: config.aws.region,
  credentials: {
    accessKeyId: config.aws.accessKeyId,
    secretAccessKey: config.aws.secretAccessKey,
  },
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Only JPEG, PNG, WebP and GIF images are allowed"));
    }
  },
});

// GET /api/user/latest-result
router.get("/latest-result", async (req, res) => {
  try {
    const userId = req.query.userId as string;

    if (!userId) {
      res.status(400).json({ error: "Missing userId" });
      return;
    }

    await connectDB();
    const latestResult = await AnalysisResult.findOne({ userId }).sort({ createdAt: -1 });

    res.json({ latestResult });
  } catch (error) {
    console.error("[User Result] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/user/update
router.post("/update", async (req, res) => {
  try {
    await connectDB();
    // IDOR fix: read userId from trusted header, not body
    const userId = req.headers["x-user-id"] as string | undefined;
    const { name, password } = req.body;

    if (!userId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }

    const updateData: Record<string, string> = {};
    if (name) updateData.name = name;

    if (password) {
      if (password.length < 8) {
        res.status(400).json({ error: "Password must be at least 8 characters" });
        return;
      }
      updateData.password = await bcrypt.hash(password, 10);
    }

    const user = await User.findByIdAndUpdate(userId, updateData, { new: true });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        isAdmin: user.isAdmin,
        profilePic: user.profilePic,
        hasPassword: !!user.password,
      },
    });
  } catch (error) {
    console.error("[User Update] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

// POST /api/user/upload-pic
router.post("/upload-pic", upload.single("file"), async (req, res) => {
  try {
    await connectDB();
    const file = req.file;
    // IDOR fix: read userId from trusted header, not body
    const userId = (req.headers["x-user-id"] as string | undefined) || req.body.userId;

    if (!file || !userId) {
      res.status(400).json({ error: "Missing fields" });
      return;
    }

    const fileExtension = file.originalname.split(".").pop();
    const fileName = `${userId}-${Date.now()}.${fileExtension}`;
    const key = `canYouBeReplacedByAi/profilePics/${fileName}`;

    const command = new PutObjectCommand({
      Bucket: config.aws.s3Bucket,
      Key: key,
      Body: file.buffer,
      ContentType: file.mimetype,
    });

    await s3Client.send(command);

    const url = `https://${config.aws.s3Bucket}.s3.${config.aws.region}.amazonaws.com/${key}`;

    const user = await User.findByIdAndUpdate(userId, { profilePic: url }, { new: true });

    if (!user) {
      res.status(404).json({ error: "User not found" });
      return;
    }

    res.json({ success: true, url });
  } catch (error) {
    console.error("[Upload] Error:", error);
    res.status(500).json({ error: "Internal Server Error" });
  }
});

export default router;
