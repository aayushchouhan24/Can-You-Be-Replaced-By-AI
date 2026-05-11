// ═══════════════════════════════════════════════════════════════
//  PHASE 3 — CLEAN CONTENT EXTRACTION
//  Extracts meaningful article content from raw HTML
// ═══════════════════════════════════════════════════════════════

import type { Page } from "playwright";
import type { ExtractedArticle, ProgressCallback } from "./types.js";
import { connectToBrowser } from "../browser-search.js";

const NAV_TIMEOUT = 5000;

/**
 * Read an article using enhanced in-browser extraction.
 * Extracts: title, date, author, cleaned article text.
 * Rejects anti-bot pages, JS-only pages, and thin content.
 */
async function extractArticle(page: Page, url: string): Promise<ExtractedArticle | null> {
  try {
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: NAV_TIMEOUT });
    await page.waitForTimeout(400);

    const extracted = await page.evaluate(() => {
      if (!document.body) return null;

      // ── Remove noise elements ──
      const noiseSelectors = [
        "script", "style", "nav", "footer", "header", "iframe", "noscript",
        "aside", ".sidebar", ".menu", ".ad", ".advertisement", ".cookie",
        ".modal", ".popup", ".newsletter", ".social-share", ".comments",
        ".related-posts", ".breadcrumb", "[role='navigation']", "[role='banner']",
        "[role='contentinfo']", ".share-buttons", "#cookie-notice",
      ];
      noiseSelectors.forEach(sel => {
        document.querySelectorAll(sel).forEach(el => el.remove());
      });

      // ── Get title ──
      const title =
        (document.querySelector("h1") as HTMLElement)?.innerText?.trim() ||
        document.title?.trim() ||
        "";

      // ── Get date ──
      const dateMeta =
        document.querySelector("meta[property='article:published_time']")?.getAttribute("content") ||
        document.querySelector("meta[name='date']")?.getAttribute("content") ||
        document.querySelector("time")?.getAttribute("datetime") ||
        (document.querySelector("time") as HTMLElement)?.innerText?.trim() ||
        null;

      // ── Get author ──
      const authorMeta =
        document.querySelector("meta[name='author']")?.getAttribute("content") ||
        (document.querySelector("[rel='author'], .author, .byline") as HTMLElement)?.innerText?.trim() ||
        null;

      // ── Extract main content ──
      // Try specific content containers first
      const contentSelectors = [
        "article", "main", "[role='main']",
        ".post-content", ".article-content", ".entry-content",
        ".article-body", ".post-body", ".story-body",
        ".content-body", "#article-body", ".article__body",
      ];

      let source: HTMLElement | null = null;
      for (const sel of contentSelectors) {
        const el = document.querySelector(sel) as HTMLElement;
        if (el && el.innerText && el.innerText.length > 300) {
          source = el;
          break;
        }
      }

      // Fallback: find the largest text-heavy div
      if (!source) {
        let bestDiv: HTMLElement | null = null;
        let bestLen = 0;
        document.querySelectorAll("div, section").forEach(el => {
          const text = (el as HTMLElement).innerText || "";
          // Count paragraphs inside — real articles have many <p> tags
          const pCount = el.querySelectorAll("p").length;
          const score = text.length + pCount * 200;
          if (score > bestLen && text.length > 300) {
            bestLen = score;
            bestDiv = el as HTMLElement;
          }
        });
        source = bestDiv;
      }

      if (!source) source = document.body;

      // ── Extract paragraph-level text for cleanliness ──
      const paragraphs = source.querySelectorAll("p, li, h2, h3, h4, blockquote");
      let articleText = "";

      if (paragraphs.length > 3) {
        // Use paragraph-based extraction for cleaner results
        paragraphs.forEach(p => {
          const text = (p as HTMLElement).innerText?.trim();
          if (text && text.length > 20) {
            articleText += text + "\n\n";
          }
        });
      }

      // Fallback to innerText if paragraph extraction yielded little
      if (articleText.length < 300) {
        articleText = (source.innerText || "")
          .replace(/\s+/g, " ")
          .trim();
      }

      return {
        title,
        date: dateMeta,
        author: authorMeta,
        text: articleText.substring(0, 10000),
      };
    });

    if (!extracted || !extracted.text || extracted.text.length < 400) {
      return null;
    }

    // Anti-bot / JS-blocked page detection
    const lowerText = extracted.text.toLowerCase();
    const blockedPatterns = [
      "enable javascript", "please enable js", "browser is not supported",
      "captcha", "access denied", "403 forbidden", "please verify",
      "checking your browser", "just a moment", "ray id",
    ];
    if (blockedPatterns.some(p => lowerText.includes(p))) {
      return null;
    }

    const domain = new URL(url).hostname.replace("www.", "");
    const wordCount = extracted.text.split(/\s+/).length;

    return {
      url,
      title: extracted.title || domain,
      source: domain,
      date: extracted.date,
      author: extracted.author,
      text: extracted.text,
      wordCount,
    };
  } catch {
    return null;
  }
}

/**
 * Read articles from URLs using individual browser instances.
 * Returns only successfully extracted, content-rich articles.
 */
export async function extractArticles(
  urls: string[],
  onProgress?: ProgressCallback
): Promise<ExtractedArticle[]> {
  const validUrls = urls.filter(u => typeof u === "string" && u.startsWith("http"));
  const articles: ExtractedArticle[] = [];
  const TARGET = Math.min(6, validUrls.length);

  let currentIdx = 0;
  while (currentIdx < validUrls.length && articles.length < TARGET) {
    const batchUrls = validUrls.slice(currentIdx, currentIdx + 6);
    currentIdx += 6;

    const batchPromises = batchUrls.map(async (articleUrl) => {
      const shortUrl = articleUrl.substring(0, 60);
      onProgress?.({ type: "article", url: articleUrl, status: "reading" });

      let browserObj: any = null;
      try {
        browserObj = await connectToBrowser();
        const article = await extractArticle(browserObj.page, articleUrl);
        return { articleUrl, shortUrl, article };
      } catch (err) {
        console.warn(`[Phase 3] ✗ ${shortUrl}:`, err);
        return { articleUrl, shortUrl, article: null };
      } finally {
        if (browserObj?.browser) {
          try { await browserObj.browser.close(); } catch {}
        }
      }
    });

    const batchResults = await Promise.all(batchPromises);

    for (const res of batchResults) {
      if (articles.length >= TARGET) break;

      if (res.article) {
        articles.push(res.article);
        onProgress?.({ type: "article", url: res.articleUrl, status: "done", chars: res.article.text.length });
        console.log(`[Phase 3] ✓ ${articles.length}/${TARGET} "${res.article.title.substring(0, 40)}" (${res.article.wordCount}w, ${res.article.source})`);
      } else {
        onProgress?.({ type: "article", url: res.articleUrl, status: "failed" });
        console.log(`[Phase 3] ✗ Skipped: ${res.shortUrl}`);
      }
    }
  }

  return articles;
}
