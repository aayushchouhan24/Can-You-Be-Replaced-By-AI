import { Router, type Request, type Response } from "express";
import { authMiddleware } from "../middleware/auth.js";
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
  credentials: config.aws.accessKeyId && config.aws.secretAccessKey
    ? {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      }
    : undefined,
});

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: config.uploads.maxBytes,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) {
      cb(new Error("Only image uploads are allowed"));
      return;
    }
    cb(null, true);
  },
});

// GET /api/user/latest-result (requires auth)
router.get("/latest-result", authMiddleware, async (req: Request, res: Response) => {
  try {
    const userId = req.user?.userId;

    if (!userId) {
      res.status(401).json({ error: "User ID not found in token" });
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

// POST /api/user/update (requires auth)
router.post("/update", authMiddleware, async (req: Request, res: Response) => {
  try {
    await connectDB();
    const userId = req.user?.userId;
    const { name, password } = req.body;

    if (!userId) {
      res.status(401).json({ error: "User ID not found in token" });
      return;
    }

    const updateData: Record<string, string> = {};
    if (name) updateData.name = name;

    if (password) {
      if (password.length < 6) {
        res.status(400).json({ error: "Password must be at least 6 characters" });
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

// POST /api/user/upload-pic (requires auth)
router.post("/upload-pic", authMiddleware, (req: Request, res: Response) => {
  upload.single("file")(req, res, async (uploadError?: unknown) => {
    if (uploadError) {
      const message = uploadError instanceof Error ? uploadError.message : "Upload failed";
      res.status(400).json({ error: message });
      return;
    }

    try {
      await connectDB();
      const file = req.file;
      const userId = req.user?.userId;

      if (!file || !userId) {
        res.status(400).json({ error: "Missing file or user ID" });
        return;
      }

      if (!file.mimetype.startsWith("image/")) {
        res.status(400).json({ error: "Only image uploads are allowed" });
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
});

export default router;
