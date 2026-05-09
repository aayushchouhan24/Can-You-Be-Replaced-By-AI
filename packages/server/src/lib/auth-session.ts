import type { Response } from "express";
import { config } from "./config.js";
import { getRedisClient } from "./redis.js";
import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  type RefreshTokenPayload,
} from "./jwt.js";

const REFRESH_COOKIE_NAME = "refresh_token";
const REFRESH_PREFIX = "refresh:token:";
const ACCESS_BLACKLIST_PREFIX = "access:blacklist:";

export interface AuthUserSnapshot {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
  profilePic?: string;
  hasPassword?: boolean;
}

export interface SessionUser {
  _id: { toString(): string } | string;
  email: string;
  isAdmin: boolean;
}

function toMs(expiresIn: string): number {
  const match = expiresIn.trim().match(/^(\d+)([smhd])$/i);
  if (!match) return 30 * 24 * 60 * 60 * 1000;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const unitMs = unit === "s" ? 1000 : unit === "m" ? 60_000 : unit === "h" ? 3_600_000 : 86_400_000;
  return value * unitMs;
}

function cookieMaxAgeMs(): number {
  return toMs(config.jwt.refreshExpiresIn);
}

function refreshKey(jti: string): string {
  return `${REFRESH_PREFIX}${jti}`;
}

function blackListKey(token: string): string {
  return `${ACCESS_BLACKLIST_PREFIX}${token}`;
}

export function buildAuthUserSnapshot(user: {
  _id: { toString(): string } | string;
  name: string;
  email: string;
  isAdmin: boolean;
  profilePic?: string;
  password?: string;
}): AuthUserSnapshot {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    isAdmin: user.isAdmin,
    profilePic: user.profilePic,
    hasPassword: !!user.password,
  };
}

export async function issueAuthSession(res: Response, user: SessionUser): Promise<{ accessToken: string; refreshToken: string }> {
  const accessToken = generateAccessToken({
    userId: user._id.toString(),
    email: user.email,
    isAdmin: user.isAdmin,
  });

  const { token: refreshToken, jti } = generateRefreshToken({
    userId: user._id.toString(),
    email: user.email,
    isAdmin: user.isAdmin,
  });

  const redis = getRedisClient();
  const ttlSeconds = Math.max(60, Math.floor(cookieMaxAgeMs() / 1000));
  await redis.set(refreshKey(jti), JSON.stringify({ userId: user._id.toString(), email: user.email, isAdmin: user.isAdmin }), "EX", ttlSeconds);

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "lax",
    path: "/api/auth",
    maxAge: cookieMaxAgeMs(),
  });

  return { accessToken, refreshToken };
}

export async function rotateAuthSession(refresh: RefreshTokenPayload, res: Response): Promise<{ accessToken: string; refreshToken: string } | null> {
  const redis = getRedisClient();
  const existing = await redis.get(refreshKey(refresh.jti));
  if (!existing) return null;

  await redis.del(refreshKey(refresh.jti));
  return issueAuthSession(res, {
    _id: refresh.userId,
    email: refresh.email,
    isAdmin: !!refresh.isAdmin,
  });
}

export async function revokeAuthSession(token: string | undefined, refreshToken: string | undefined, res: Response): Promise<void> {
  const redis = getRedisClient();

  if (token) {
    const accessBlacklistMs = toMs(config.jwt.accessExpiresIn);
    await redis.set(blackListKey(token), "1", "PX", accessBlacklistMs);
  }

  if (refreshToken) {
    const payload = verifyRefreshToken(refreshToken);
    if (payload) {
      await redis.del(refreshKey(payload.jti));
    }
  }

  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: config.isProd,
    sameSite: "lax",
    path: "/api/auth",
  });
}

export function getRefreshCookieName(): string {
  return REFRESH_COOKIE_NAME;
}

export async function isAccessTokenBlacklisted(token: string): Promise<boolean> {
  const redis = getRedisClient();
  const value = await redis.get(blackListKey(token));
  return !!value;
}
