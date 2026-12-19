// The user's own AI key. It stays in this browser (localStorage) and is sent only with an analysis request.
export type AiKey = { baseUrl: string; apiKey: string; model: string };

export const PROVIDERS = [
  { name: "Groq (free tier)", baseUrl: "https://api.groq.com/openai/v1", model: "llama-3.3-70b-versatile", keyUrl: "https://console.groq.com/keys" },
  { name: "Google Gemini (free tier)", baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai", model: "gemini-2.5-flash", keyUrl: "https://aistudio.google.com/apikey" },
  { name: "OpenAI", baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", keyUrl: "https://platform.openai.com/api-keys" },
  { name: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", model: "meta-llama/llama-3.3-70b-instruct:free", keyUrl: "https://openrouter.ai/keys" },
];

const KEY = "cyrba-ai-key";
export const loadAiKey = (): AiKey | null => {
  try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch { return null; }
};
export const saveAiKey = (k: AiKey | null) => (k ? localStorage.setItem(KEY, JSON.stringify(k)) : localStorage.removeItem(KEY));
