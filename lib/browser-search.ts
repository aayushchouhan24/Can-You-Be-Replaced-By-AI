import { chromium } from "playwright";
import type { Browser, Page } from "playwright";

const SERVER_IP = process.env.OBSCURA_SERVER_IP || "";
const API_KEY = process.env.OBSCURA_X_API_KEY || "";
const NAV_TIMEOUT = 20000;
const SEARCH_HARD_LIMIT = 30000;
const MAX_RETRIES = 1;

export type ProgressCallback = (event: ProgressEvent) => void;

export type ProgressEvent =
  | { type: "connect"; status: "starting" | "connected" | "failed" }
  | { type: "search"; query: string; index: number; total: number; status: "started" | "done" | "failed" | "retrying"; chars?: number }
  | { type: "research_done"; totalSearches: number; totalChars: number; sections: number }
  | { type: "ai_start" }
  | { type: "ai_done"; risk?: number }
  | { type: "ai_queries"; queries: string[] }
  | { type: "error"; message: string };

export interface QueryDef {
  label: string;
  query: string;
}

export async function disconnectBrowser(): Promise<void> {}

// ═══════════════════════════════════════════════════════════════
//  PAGE TEXT — universal, no CSS selectors
// ═══════════════════════════════════════════════════════════════

async function extractPageText(page: Page, maxChars = 3000): Promise<string> {
  return page.evaluate((max: number) => {
    document.querySelectorAll("script,style,nav,footer,header,iframe,noscript").forEach(el => el.remove());
    return ((document.body.innerText || "").replace(/\s+/g, " ").trim()).substring(0, max);
  }, maxChars);
}

// ═══════════════════════════════════════════════════════════════
//  GOOGLE SEARCH — Bypasses consent wall via SOCS cookie
// ═══════════════════════════════════════════════════════════════

interface SearchResult { text: string; links: string[]; }

// ═══════════════════════════════════════════════════════════════
//  WEBCRAWLER SEARCH — Fast, lightweight aggregator
// ═══════════════════════════════════════════════════════════════

interface SearchResult { text: string; links: string[]; }

async function searchWebCrawler(page: Page, query: string): Promise<SearchResult> {
  console.log("[Search] 🔍 " + query);

  const doSearch = async (): Promise<SearchResult> => {
    // WebCrawler search URL
    const url = "https://www.webcrawler.com/serp?q=" + encodeURIComponent(query);

    await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT });
    await page.waitForTimeout(1000); // WebCrawler sometimes takes a second to render results

    const pageTitle = await page.title().catch(() => "?");
    console.log("[Search] 📋 Title: " + pageTitle + " | URL: " + page.url().substring(0, 80));

    const result = await page.evaluate(() => {
      const text = (document.body.innerText || "").substring(0, 4000);

      const allHrefs: string[] = [];
      const anchors = document.querySelectorAll("a[href]");
      for (let i = 0; i < anchors.length; i++) {
        const h = anchors[i].getAttribute("href") || "";
        if (h) allHrefs.push(h);
      }

      const skipDomains = ["webcrawler.com", "infospace.com", "google.com", "bing.com", "youtube.com"];
      const links: string[] = [];
      for (const href of allHrefs) {
        let u = "";
        
        // WebCrawler results are often direct links, but skip the aggregator overhead
        if (href.startsWith("http") && !skipDomains.some(d => href.includes(d))) {
          u = href;
        }

        if (!u) continue;
        if (!links.includes(u) && u.length > 20) links.push(u);
        if (links.length >= 8) break;
      }

      return { text, links };
    });

    console.log("[Search] ✅ " + result.text.length + " chars | " + result.links.length + " links" +
      (result.links[0] ? " | " + result.links[0].substring(0, 60) : ""));
    return result;
  };

  return Promise.race([
    doSearch(),
    new Promise<SearchResult>((_, reject) =>
      setTimeout(() => reject(new Error("SEARCH_TIMEOUT")), SEARCH_HARD_LIMIT)
    )
  ]);
}

// ═══════════════════════════════════════════════════════════════
//  VISIT ARTICLE — read actual site content
// ═══════════════════════════════════════════════════════════════

async function visitArticle(page: Page, url: string): Promise<string> {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT });
    await page.waitForTimeout(400);
    const text = await extractPageText(page, 3000);
    if (text.length > 150) {
      console.log("[Article] 📄 " + url.substring(0, 55) + " (" + text.length + " chars)");
      return text;
    }
  } catch (e) {
    console.warn("[Article] ✗ " + url.substring(0, 40) + " — " + (e as Error).message.substring(0, 40));
  }
  return "";
}

// ═══════════════════════════════════════════════════════════════
//  DEEP RESEARCH
// ═══════════════════════════════════════════════════════════════

async function makePage(browser: Browser): Promise<Page> {
  const doMakePage = async () => {
    const ctx = browser.contexts().length > 0 ? browser.contexts()[0] : await browser.newContext();
    const page = await ctx.newPage();
    await page.route("**/*", route => {
      const t = route.request().resourceType();
      if (["image", "font", "media", "stylesheet"].includes(t)) route.abort().catch(() => {});
      else route.continue().catch(() => {});
    });
    return page;
  };

  return Promise.race([
    doMakePage(),
    new Promise<Page>((_, reject) => setTimeout(() => reject(new Error("MAKE_PAGE_TIMEOUT")), 10000))
  ]);
}

async function freshBrowser(): Promise<Browser> {
  const browser = await chromium.connectOverCDP(
    `ws://${SERVER_IP}/devtools/browser`,
    { headers: { "x-api-key": API_KEY } }
  );
  console.log("[Browser] ✓ Connected");
  return browser;
}

export async function deepResearch(
  queryDefs: QueryDef[],
  onProgress?: ProgressCallback
): Promise<string> {
  const startTime = Date.now();
  const total = queryDefs.length;
  console.log("[Research] 🚀 " + total + " searches via DuckDuckGo Lite + article reads...");
  onProgress?.({ type: "connect", status: "starting" });

  let browser = await freshBrowser();
  let page = await makePage(browser);
  onProgress?.({ type: "connect", status: "connected" });

  const searchTexts: { label: string; text: string; links: string[] }[] = [];
  const allLinks: string[] = [];

  // ── Phase A: DDG searches ──
  for (let i = 0; i < total; i++) {
    const qd = queryDefs[i];
    let done = false;

    for (let attempt = 0; attempt <= MAX_RETRIES && !done; attempt++) {
      try {
        if (attempt > 0) {
          onProgress?.({ type: "search", query: qd.query, index: i, total, status: "retrying" });
          try { await page.close(); } catch {}
          try { await browser.close(); } catch {}
          await new Promise(r => setTimeout(r, 1500));
          browser = await freshBrowser();
          page = await makePage(browser);
        } else {
          onProgress?.({ type: "search", query: qd.query, index: i, total, status: "started" });
        }

        const result = await searchWebCrawler(page, qd.query);

        if (result.text.length > 50) {
          searchTexts.push({ label: qd.label, text: result.text, links: result.links });
          result.links.forEach(l => { if (!allLinks.includes(l)) allLinks.push(l); });
          onProgress?.({ type: "search", query: qd.query, index: i, total, status: "done", chars: result.text.length });
          console.log("[Browser] ✓ " + (i + 1) + "/" + total);
          done = true;
        }
      } catch (err) {
        const msg = (err as Error).message || "";
        console.warn("[Browser] ✗ Search " + (i + 1) + " fail: " + msg.substring(0, 80));
        if (msg.includes("closed") || msg.includes("Target") || msg.includes("TIMEOUT")) {
          try { await page.close(); } catch {}
          try { await browser.close(); } catch {}
          browser = await freshBrowser();
          page = await makePage(browser);
        }
      }
    }

    if (!done) onProgress?.({ type: "search", query: qd.query, index: i, total, status: "failed" });
  }

  // ── Phase B: visit top articles ──
  const MAX_ARTICLES = 5;
  const articleTexts: string[] = [];

  if (allLinks.length > 0) {
    console.log("[Research] 📚 Visiting " + Math.min(allLinks.length, MAX_ARTICLES) + " articles...");
    for (let i = 0; i < Math.min(allLinks.length, MAX_ARTICLES); i++) {
      const text = await visitArticle(page, allLinks[i]);
      if (text) articleTexts.push("### " + allLinks[i].substring(0, 60) + "\n" + text);
    }
  }

  try { await browser.close(); } catch {}

  // ── Assemble ──
  const sections: string[] = [];
  for (const sr of searchTexts) sections.push("## " + sr.label + "\n" + sr.text);
  if (articleTexts.length > 0) sections.push("## ARTICLE READS\n" + articleTexts.join("\n\n---\n\n"));

  const combined = sections.join("\n\n---\n\n");
  onProgress?.({ type: "research_done", totalSearches: total, totalChars: combined.length, sections: sections.length });

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log("[Research] ✓ " + searchTexts.length + "/" + total + " searches + " + articleTexts.length + " articles, " + combined.length + " chars in " + elapsed + "s");

  if (combined.length < 100) throw new Error("RESEARCH_EMPTY — No meaningful data returned");
  return combined;
}
