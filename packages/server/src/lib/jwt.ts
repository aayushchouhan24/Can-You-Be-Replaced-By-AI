import crypto from "crypto";
import jwt, { type SignOptions, type Secret } from "jsonwebtoken";
import { config } from "./config.js";

export interface AccessTokenPayload {
  userId: string;
  email: string;
  isAdmin?: boolean;
  tokenType: "access";
  iat?: number;
  exp?: number;
}

export interface RefreshTokenPayload {
  userId: string;
  email: string;
  isAdmin?: boolean;
  tokenType: "refresh";
  jti: string;
  iat?: number;
  exp?: number;
}

function signToken(payload: string | object, secret: string, expiresIn: SignOptions["expiresIn"]): string {
  const jwtSecret: Secret = secret as unknown as Secret;
  const opts: SignOptions = { expiresIn };
  return jwt.sign(payload, jwtSecret, opts);
}

export function generateAccessToken(payload: Omit<AccessTokenPayload, "iat" | "exp" | "tokenType">): string {
  return signToken(
    { ...payload, tokenType: "access" },
    config.jwt.secret,
    config.jwt.accessExpiresIn as SignOptions["expiresIn"]
  );
}

export function generateRefreshToken(payload: Omit<RefreshTokenPayload, "iat" | "exp" | "tokenType" | "jti">): { token: string; jti: string } {
  const jti = crypto.randomBytes(16).toString("hex");
  const token = signToken(
    { ...payload, tokenType: "refresh", jti },
    config.jwt.refreshSecret,
    config.jwt.refreshExpiresIn as SignOptions["expiresIn"]
  );
  return { token, jti };
}

export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const secret: Secret = config.jwt.secret as unknown as Secret;
    const decoded = jwt.verify(token, secret);
    const payload = decoded as Partial<AccessTokenPayload>;
    if (payload.tokenType !== "access") return null;
    return payload as AccessTokenPayload;
  } catch (error) {
    return null;
  }
}

export function verifyRefreshToken(token: string): RefreshTokenPayload | null {
  try {
    const secret: Secret = config.jwt.refreshSecret as unknown as Secret;
    const decoded = jwt.verify(token, secret);
    const payload = decoded as Partial<RefreshTokenPayload>;
    if (payload.tokenType !== "refresh" || !payload.jti) return null;
    return payload as RefreshTokenPayload;
  } catch (error) {
    return null;
  }
}

export function generateToken(payload: Omit<AccessTokenPayload, "iat" | "exp" | "tokenType">): string {
  return generateAccessToken(payload);
}

export function verifyToken(token: string): AccessTokenPayload | null {
  return verifyAccessToken(token);
}

export function extractToken(authHeader: string | undefined): string | null {
  if (!authHeader) return null;
  const parts = authHeader.split(" ");
  if (parts.length !== 2 || parts[0] !== "Bearer") return null;
  return parts[1];
}
