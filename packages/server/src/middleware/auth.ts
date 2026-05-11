import type { Request, Response, NextFunction } from "express";

/**
 * Middleware: require X-Admin-Key header matching the server secret.
 * Used to protect all /api/admin/* routes.
 *
 * In production, the admin key is set as an SSM parameter and injected
 * as ADMIN_SECRET env var. In dev it falls back to "dev-admin-secret".
 */
export function adminOnly(req: Request, res: Response, next: NextFunction): void {
  // Accept admin key from header OR query param (EventSource doesn't support headers)
  const key = (req.headers["x-admin-key"] as string | undefined) || (req.query.key as string | undefined);
  const expected = process.env.ADMIN_SECRET || "dev-admin-secret";

  if (!key || key !== expected) {
    res.status(403).json({ error: "Forbidden" });
    return;
  }
  next();
}

/**
 * Middleware: require X-User-Id header and compare it to a route param or body field.
 * Used to prevent IDOR (one user modifying another user's data).
 */
export function requireSelf(
  getTargetId: (req: Request) => string | undefined
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const callerId = req.headers["x-user-id"] as string | undefined;
    const targetId = getTargetId(req);

    if (!callerId || !targetId || callerId !== targetId) {
      res.status(403).json({ error: "Forbidden: cannot modify another user" });
      return;
    }
    next();
  };
}
