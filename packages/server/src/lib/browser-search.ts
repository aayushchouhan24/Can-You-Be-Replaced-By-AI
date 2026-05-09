import { chromium } from "playwright";
import type { Browser, Page } from "playwright";
import { config } from "./config.js";

const SERVER_IP = config.obscura.serverIp;
const API_KEY = config.obscura.xApiKey;
const NAV_TIMEOUT = 15000;

const SEARCH_INSTANCES = [
  "https://search.bladerunn.in",
  "https://search.internetsucks.net",
  "https://searx.redgarden.cv",
  "https://search.rhscz.eu",
  "https://searx.rhscz.eu",
  "https://searx.tiekoetter.com",
  "https://search.mdosch.de",
  "https://search.pi.vps.pw"
];

export type ProgressCallback = (event: ProgressEvent) => void;

export type ProgressEvent =
  | { type: "connect"; status: "starting" | "connected" | "failed" }
  | { type: "search"; query: string; index: number; total: number; status: "started" | "done" | "failed" | "retrying"; chars?: number }
  | { type: "article"; url: string; status: "reading" | "done" | "failed"; chars?: number }
  | { type: "research_done"; totalSearches: number; totalArticles: number; totalChars: number; sections: number }
  | { type: "ai_start" }
  | { type: "ai_done"; risk?: number }
  | { type: "ai_queries"; queries: string[] }
  | { type: "error"; message: string };

export interface QueryDef {
  label: string;
  query: string;
}

let browserPromise: Promise<Browser> | null = null;
let browserInstance: Browser | null = null;

async function getBrowser(): Promise<Browser> {
  if (browserInstance && browserInstance.isConnected()) {
    return browserInstance;
  }

  if (!browserPromise) {
    browserPromise = chromium.connectOverCDP({
      endpointURL: `ws://${SERVER_IP}/devtools/browser`,
      headers: { "x-api-key": API_KEY },
    }).then((browser) => {
      browserInstance = browser;
      browser.once("disconnected", () => {
        browserInstance = null;
        browserPromise = null;
      });
      return browser;
    });
  }

  browserInstance = await browserPromise;
  return browserInstance;
}

export async function disconnectBrowser(): Promise<void> {
  if (!browserInstance) return;
  try {
    await browserInstance.close();
  } catch {
    // ignore
  } finally {
    browserInstance = null;
    browserPromise = null;
  }
}

// ═══════════════════════════════════════════════════════════════
//  CONNECT
// ═══════════════════════════════════════════════════════════════

let _instIdx = 0;
function nextInstance(): string {
  const inst = SEARCH_INSTANCES[_instIdx % SEARCH_INSTANCES.length];
  _instIdx++;
  return inst;
}

// ═══════════════════════════════════════════════════════════════
//  SEARCH — get search snippet text AND article links
// ═══════════════════════════════════════════════════════════════

interface SearchResult { snippet: string; links: string[]; }

async function searchSearx(page: Page, query: string): Promise<SearchResult> {
  const instance = nextInstance();
  const url = `${instance}/search?q=${encodeURIComponent(query)}&category_general=1&language=en-US`;

  await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT });
  await page.waitForTimeout(500);

  const result = await page.evaluate(() => {
    if (!document.body) return { snippet: "", links: [] as string[] };

    // Get snippet text (SearXNG result descriptions)
    const snippet = (document.body.innerText || "").substring(0, 2000);

    // Extract ONLY result links from SearXNG result containers
    const links: string[] = [];
    const host = window.location.hostname;
    const skip = [
      "google.com", "bing.com", "duckduckgo.com", "youtube.com", "facebook.com",
      "twitter.com", "instagram.com", "linkedin.com", "wikipedia.org",
      "canva.com", "pinterest.com", "tiktok.com", "amazon.com",
      "web.archive.org", "archive.org", "github.com",
      "/login", "/signup", "/join", "/register", "/auth",
      ".pdf", ".jpg", ".png", ".gif", ".mp4", ".zip",
      "msockid=", "utm_", "?ref="
    ];

    // Target SearXNG result containers specifically
    const resultSelectors = ".result a[href], .result-default a[href], h3 a[href], h4 a[href], .url_wrapper a[href]";
    let anchors = document.querySelectorAll(resultSelectors);

    // Fallback: if no results found via selectors, try all links but filter aggressively
    if (anchors.length === 0) {
      anchors = document.querySelectorAll("a[href]");
    }

    anchors.forEach(a => {
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("http")) return;
      if (href.includes(host)) return;
      if (skip.some(d => href.toLowerCase().includes(d))) return;
      if (links.includes(href)) return;
      if (href.length < 25 || href.length > 300) return;
      links.push(href);
    });

    return { snippet, links: links.slice(0, 6) };
  });

  return result;
}

// ═══════════════════════════════════════════════════════════════
//  READ ARTICLE — actually open and extract real content
// ═══════════════════════════════════════════════════════════════

async function readArticle(page: Page, url: string): Promise<string> {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 20000 });
    await page.waitForTimeout(800);

    const text = await page.evaluate(() => {
      if (!document.body) return "";

      // Remove noise elements
      document.querySelectorAll("script,style,nav,footer,header,iframe,noscript,aside,.sidebar,.menu,.ad,.advertisement,.cookie").forEach(el => el.remove());

      // Try to get main content area first
      const main = document.querySelector("main, article, [role='main'], .post-content, .article-content, .entry-content");
      const source = main || document.body;

      return ((source as HTMLElement).innerText || "").replace(/\s+/g, " ").trim().substring(0, 3000);
    });

    return text;
  } catch {
    return "";
  }
}

// ═══════════════════════════════════════════════════════════════
//  DEEP RESEARCH — search + read articles like a real human
// ═══════════════════════════════════════════════════════════════

export async function deepResearch(
  queryDefs: QueryDef[],
  onProgress?: ProgressCallback
): Promise<string> {
  const startTime = Date.now();
  const total = queryDefs.length;
  console.log(`[Research] 🚀 ${total} searches + article deep-dives...`);
  onProgress?.({ type: "connect", status: "starting" });

  const browser = await getBrowser();
  console.log("[Browser] ✓ Connected");

  const ctx = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });
  const page = await ctx.newPage();
  onProgress?.({ type: "connect", status: "connected" });

  // ── Phase 1: Search — collect snippets AND links ──
  const searchResults: { label: string; snippet: string }[] = [];
  const allLinks: string[] = [];

  for (let i = 0; i < total; i++) {
    const qd = queryDefs[i];
    onProgress?.({ type: "search", query: qd.query, index: i, total, status: "started" });

    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const result = await searchSearx(page, qd.query);
        if (result.snippet.length > 50) {
          searchResults.push({ label: qd.label, snippet: result.snippet });
          // Collect unique links for article reading
          for (const link of result.links) {
            if (!allLinks.includes(link)) allLinks.push(link);
          }
          onProgress?.({ type: "search", query: qd.query, index: i, total, status: "done", chars: result.snippet.length });
          console.log(`[Search] ✓ ${i + 1}/${total} "${qd.label}" (${result.snippet.length}c, ${result.links.length} links)`);
          break;
        }
      } catch (err) {
        const msg = ((err as Error).message || "").substring(0, 50);
        if (attempt === 0) {
          console.warn(`[Search] ↻ "${qd.label.substring(0, 25)}" — ${msg}`);
        } else {
          console.warn(`[Search] ✗ "${qd.label.substring(0, 25)}" — ${msg}`);
          onProgress?.({ type: "search", query: qd.query, index: i, total, status: "failed" });
        }
      }
    }
  }

  // ── Phase 2: Read actual articles — this is where real data comes from ──
  const TARGET_ARTICLES = 8;
  const articles: { url: string; text: string }[] = [];

  if (allLinks.length > 0) {
    // Deduplicate by domain — don't read 5 articles from the same site
    const seenDomains = new Set<string>();
    const diverseLinks: string[] = [];
    for (const link of allLinks) {
      try {
        const domain = new URL(link).hostname;
        if (!seenDomains.has(domain)) {
          seenDomains.add(domain);
          diverseLinks.push(link);
        } else if (diverseLinks.length < TARGET_ARTICLES * 2) {
          diverseLinks.push(link); // allow some repeats as fallback
        }
      } catch { diverseLinks.push(link); }
    }

    const toRead = diverseLinks.slice(0, TARGET_ARTICLES + 4); // try extra in case some fail
    console.log(`[Research] 📚 Reading up to ${toRead.length} articles for real content...`);

    for (let i = 0; i < toRead.length && articles.length < TARGET_ARTICLES; i++) {
      const articleUrl = toRead[i];
      const shortUrl = articleUrl.substring(0, 60);
      onProgress?.({ type: "article", url: articleUrl, status: "reading" });

      const text = await readArticle(page, articleUrl);
      if (text.length > 200) {
        articles.push({ url: articleUrl, text });
        onProgress?.({ type: "article", url: articleUrl, status: "done", chars: text.length });
        console.log(`[Article] ✓ ${articles.length}/${TARGET_ARTICLES} ${shortUrl} (${text.length}c)`);
      } else {
        onProgress?.({ type: "article", url: articleUrl, status: "failed" });
        console.log(`[Article] ✗ ${shortUrl} (${text.length}c)`);
      }
    }
  }

  try {
    await page.close();
  } catch {}
  try {
    await ctx.close();
  } catch {}

  // ── Assemble: search snippets (brief) + article content (detailed) ──
  const sections: string[] = [];

  // Search snippets give broad overview
  if (searchResults.length > 0) {
    sections.push("## SEARCH RESULTS OVERVIEW\n" +
      searchResults.map(r => `### ${r.label}\n${r.snippet}`).join("\n\n"));
  }

  // Article content gives real, deep data
  if (articles.length > 0) {
    sections.push("## FULL ARTICLE CONTENT\n" +
      articles.map(a => `### Source: ${a.url.substring(0, 80)}\n${a.text}`).join("\n\n---\n\n"));
  }

  const combined = sections.join("\n\n===\n\n");
  const articleCount = articles.length;

  onProgress?.({ type: "research_done", totalSearches: total, totalArticles: articleCount, totalChars: combined.length, sections: sections.length });

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[Research] ✓ ${searchResults.length}/${total} searches + ${articleCount} articles read, ${combined.length} chars in ${elapsed}s`);

  if (combined.length < 100) throw new Error("RESEARCH_EMPTY — No meaningful data returned");
  return combined;
}
