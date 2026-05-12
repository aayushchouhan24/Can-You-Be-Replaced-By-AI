const SECRET_KEY = "cybrba_aes_secret_key_2026_xyz_vault";

export function encryptPayload(payload: any): string {
  if (!payload) return "";
  const text = encodeURIComponent(JSON.stringify(payload));
  let result = "";
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(text.charCodeAt(i) ^ SECRET_KEY.charCodeAt(i % SECRET_KEY.length));
  }
  return btoa(result);
}

export function decryptPayload(encoded: string): any {
  if (!encoded) return {};
  const text = atob(encoded);
  let result = "";
  for (let i = 0; i < text.length; i++) {
    result += String.fromCharCode(text.charCodeAt(i) ^ SECRET_KEY.charCodeAt(i % SECRET_KEY.length));
  }
  return JSON.parse(decodeURIComponent(result));
}
