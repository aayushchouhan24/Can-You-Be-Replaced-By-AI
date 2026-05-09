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

export async function connectToBrowser() {
  const browser = await chromium.connectOverCDP({
    endpointURL: `ws://${SERVER_IP}/devtools/browser`,
    headers: { "x-api-key": API_KEY },
  });
  const ctx = await browser.newContext({
    userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  });
  const page = await ctx.newPage();
  return { browser, ctx, page };
}

export async function disconnectBrowser(): Promise<void> {}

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

    // Get snippet text cleanly from SearXNG result containers to avoid noise
    const resultEls = document.querySelectorAll(".result, .result-default");
    let snippetBuilder = "";
    if (resultEls.length > 0) {
      resultEls.forEach(el => {
        const title = (el.querySelector("h3, h4") as HTMLElement)?.innerText || "";
        const content = (el.querySelector(".content, p") as HTMLElement)?.innerText || "";
        if (title || content) {
          snippetBuilder += `[Title: ${title}]\n${content}\n\n`;
        }
      });
    }
    const snippet = snippetBuilder ? snippetBuilder.substring(0, 4000) : (document.body.innerText || "").substring(0, 4000);

    // Extract ONLY result links from SearXNG result containers
    const links: string[] = [];
    const host = window.location.hostname;
    const skip = [
      "google.com", "bing.com", "duckduckgo.com", "youtube.com", "facebook.com",
      "twitter.com", "instagram.com", "linkedin.com", "wikipedia.org",
      "canva.com", "pinterest.com", "tiktok.com", "amazon.com",
      "web.archive.org", "archive.org", "github.com", "reddit.com",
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
  }).catch(() => null);

  return result || { snippet: "", links: [] };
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

      return ((source as HTMLElement).innerText || "").replace(/\s+/g, " ").trim().substring(0, 8000);
    });

    return text;
  } catch {
    return "";
  }
}

// ═══════════════════════════════════════════════════════════════
//  AGENTIC SEARCH PHASE
// ═══════════════════════════════════════════════════════════════

export async function executeSearches(
  queries: string[],
  onProgress?: ProgressCallback
) {
  const total = queries.length;
  const searchResults: { query: string; snippet: string }[] = [];
  const allLinks: string[] = [];
  const PARALLEL = 8;

  // Process in parallel batches
  for (let batch = 0; batch < total; batch += PARALLEL) {
    const batchQueries = queries.slice(batch, batch + PARALLEL);
    
    const batchPromises = batchQueries.map(async (q, batchIdx) => {
      const i = batch + batchIdx;
      let browserObj: any = null;
      onProgress?.({ type: "search", query: q, index: i, total, status: "started" });

      try {
        for (let attempt = 0; attempt < 4; attempt++) {
          try {
            if (!browserObj) browserObj = await connectToBrowser();
            const result = await searchSearx(browserObj.page, q);
            if (result && result.snippet && result.snippet.length > 50) {
              onProgress?.({ type: "search", query: q, index: i, total, status: "done", chars: result.snippet.length });
              console.log(`[Search] ✓ ${i + 1}/${total} "${q.substring(0, 50)}" (${result.snippet.length}c, ${result.links.length} links)`);
              return { query: q, snippet: result.snippet, links: result.links || [] };
            } else {
              throw new Error("Search returned empty or null result");
            }
          } catch (err) {
            if (browserObj?.browser) {
              try { await browserObj.browser.close(); } catch {}
              browserObj = null; // Force reconnect on retry
            }
            const msg = ((err as Error).message || "").substring(0, 50);
            if (attempt === 0) {
              console.warn(`[Search] ↻ "${q.substring(0, 25)}" — ${msg}`);
            } else {
              console.warn(`[Search] ✗ "${q.substring(0, 25)}" — ${msg}`);
              onProgress?.({ type: "search", query: q, index: i, total, status: "failed" });
            }
          }
        }
        return null;
      } finally {
        if (browserObj?.browser) {
          try { await browserObj.browser.close(); } catch {}
        }
      }
    });

    const batchResults = await Promise.all(batchPromises);
    for (const r of batchResults) {
      if (r) {
        searchResults.push({ query: r.query, snippet: r.snippet });
        for (const link of r.links) {
          if (!allLinks.includes(link)) allLinks.push(link);
        }
      }
    }
  }

  return { searchResults, allLinks };
}

// ═══════════════════════════════════════════════════════════════
//  AGENTIC READING PHASE
// ═══════════════════════════════════════════════════════════════

export async function readSpecificArticles(
  urls: string[],
  onProgress?: ProgressCallback
) {
  // Filter out null/undefined/non-string URLs that AI might have returned
  const validUrls = urls.filter(u => typeof u === "string" && u.startsWith("http"));
  const articles: { url: string; text: string }[] = [];
  const TARGET_ARTICLES = Math.min(8, validUrls.length);

  // Process articles in parallel batches to speed up execution
  let currentIdx = 0;
  while (currentIdx < validUrls.length && articles.length < TARGET_ARTICLES) {
    const batchUrls = validUrls.slice(currentIdx, currentIdx + 8);
    currentIdx += 8;

    const batchPromises = batchUrls.map(async (articleUrl) => {
      const shortUrl = articleUrl.substring(0, 60);
      onProgress?.({ type: "article", url: articleUrl, status: "reading" });

      let browserObj: any = null;
      let text = "";
      try {
        browserObj = await connectToBrowser();
        text = await readArticle(browserObj.page, articleUrl) || "";
      } catch (err) {
        console.warn(`[Article] ✗ Connect/Read Error for ${shortUrl}:`, err);
      } finally {
        if (browserObj?.browser) {
          try { await browserObj.browser.close(); } catch {}
        }
      }

      return { articleUrl, shortUrl, text };
    });

    const batchResults = await Promise.all(batchPromises);

    for (const res of batchResults) {
      if (articles.length >= TARGET_ARTICLES) break; // Don't add more than we need

      const { articleUrl, shortUrl, text } = res;
      // 500c minimum to filter out "Please enable JS" or Anti-Bot block pages
      if (text && text.length > 500) {
        articles.push({ url: articleUrl, text });
        onProgress?.({ type: "article", url: articleUrl, status: "done", chars: text.length });
        console.log(`[Article] ✓ ${articles.length}/${TARGET_ARTICLES} ${shortUrl} (${text.length}c)`);
      } else {
        onProgress?.({ type: "article", url: articleUrl, status: "failed" });
        console.log(`[Article] ✗ Skipping failed/blocked URL: ${shortUrl}`);
      }
    }
  }

  return articles;
}
