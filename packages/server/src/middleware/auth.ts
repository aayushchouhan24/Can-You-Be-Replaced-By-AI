import { Request, Response, NextFunction } from "express";
import { extractToken, verifyToken, type AccessTokenPayload } from "../lib/jwt.js";
import { getRedisClient } from "../lib/redis.js";

declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export async function authMiddleware(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = extractToken(req.headers.authorization);

  if (!token) {
    res.status(401).json({ error: "Missing authorization token" });
    return;
  }

  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: "Invalid or expired token" });
    return;
  }

  // Check Redis blacklist
  try {
    const redis = getRedisClient();
    const isBlacklisted = await redis.get(`bl:${token}`);
    if (isBlacklisted) {
      res.status(401).json({ error: "Token revoked" });
      return;
    }
  } catch {
    // ignore redis errors and allow auth to continue
  }

  req.user = payload;
  next();
}

export function adminMiddleware(req: Request, res: Response, next: NextFunction): void {
  if (!req.user || !req.user.isAdmin) {
    res.status(403).json({ error: "Admin access required" });
    return;
  }

  next();
}
