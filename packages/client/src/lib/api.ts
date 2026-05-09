// ═══════════════════════════════════════════════════════════════
//  API Base URL — resolves to "" in dev (Vite proxy handles it)
//  and to the full API domain in production (CloudFront + ALB)
// ═══════════════════════════════════════════════════════════════

export const API_BASE = import.meta.env.VITE_API_URL || "";

export function api(path: string): string {
  return `${API_BASE}${path}`;
}
