# 🛠️ System Deep Dive: Engineering Specification
## *Technical Blueprint of the Research & Analysis Pipeline*

This document provides a deep technical analysis of the current codebase, focusing on the algorithmic logic, data flow, and architectural constraints.

---

## 1. Request Lifecycle & SSE Protocol
The system implements a **Server-Sent Events (SSE)** streaming architecture to handle long-running research tasks (60s–120s) without browser timeouts.

- **Endpoint**: `POST /api/analyze`
- **Data Flow**:
    1.  **Validation**: `Zod` validates the skill array and context parameters.
    2.  **Sanitization**: The `about` field is stripped of prompt-injection patterns using `sanitizeAbout()`.
    3.  **Stream Initiation**: The server flushes headers with `Content-Type: text/event-stream`.
    4.  **Async Orchestration**: The `getClaudeAnalysis` function manages the internal pipeline, firing events back to the stream at every milestone (`ai_queries`, `search`, `research_done`, `ai_start`).

---

## 2. Research Engine: The Two-Phase Algorithm

### Phase 1: Horizontal Query Synthesis
The system does not perform a literal search of user skills. Instead, it uses `generateSmartQueries()` to synthesize thematic search strategies.
- **Thematic Grouping**: Skills are grouped by industry context (e.g., "React" and "Tailwind" are combined into a "Frontend Architecture" query).
- **Redundancy & Failover**: Queries are distributed across a pool of **SearXNG instances**. If one instance is unreachable, the pipeline automatically cycles to the next available node in the pool.

### Phase 2: Vertical Content Extraction
Once links are harvested, the **Playwright CDP** session performs deep-content extraction.
- **Sequential Scraping**: To maintain stability on the WebSocket proxy, the system navigates articles one-by-one.
- **DOM Distillation**: The `cleanResearch()` function performs a "lossy compression" of the HTML, removing all tags except paragraph-level text to maximize the information density within the **20,000 character context buffer**.
- **Domain Filtering**: Strict blacklists (e.g., social media, landing pages, login walls) ensure the AI only sees actual evidence.

---

## 3. Analysis Logic: Anchor-Weighted Scoring

The core reasoning in `bedrock.ts` implements a **Non-Linear Risk Assessment**.

- **Anchor Skill Priority**: The system prompt forces Claude to identify "Anchors"—skills with high proficiency in AI-resistant niches.
- **Risk Calculation**: Risk is derived from the **AI Growth Gradient** found in the research. If the research shows stagnation in the user's primary niche, the risk score is mathematically suppressed, regardless of how many "easy" skills the user has.
- **Time Correlation**: The `time` (Projected Impact) is not a random number. It is an estimate of the "Capability Gap" between current AI and the user's expertise, derived from the article evidence.

---

## 4. Client State: The Zustand-SSE Bridge

The frontend uses a specialized **Pipeline Progress** state in the Zustand store.

- **Buffer Handling**: As SSE chunks arrive, the client uses a `TextDecoder` and a line-buffer to handle fragmented JSON packets.
- **Dynamic Progress Labels**: The UI doesn't use hardcoded steps; it reflects the `searchesTotal` and `searchesDone` values sent by the server, allowing the UI to adapt to the complexity of the research task.
- **Persistence Logic**: Upon completion, the final result is saved to MongoDB and the user's `store` is updated with a `shareId`, enabling instant page reloading without data loss.

---

## 5. Security Architecture
- **Input Hardening**: The `about` text is sanitized to prevent prompt injection (`ignore previous instructions`, etc.).
- **Token Security**: AWS credentials and MongoDB strings are managed exclusively via server-side environment variables, never exposed to the client bundle.
- **CORS & Rate Limiting**: The API is restricted to the specific frontend origin, preventing unauthorized research execution.

---

## 6. Data Schema: Persistence Layer

### AnalysisResult Model
```typescript
{
  shareId: String,       // Unique 6-char public ID
  userId: ObjectId,      // Optional link to User profile
  skills: Array,         // User's skill portfolio
  proficiency: Map,      // 0-100 normalized scores
  context: Object,       // WorkType, Enrollment, etc.
  risk: Number,          // 10-95 percentage
  time: Number,          // 0.5-8.0 year estimate
  summary: String,       // Claude's deep-dive synthesis
  news: Array,           // Evidence-based industry findings
  analyzedAt: Date       // ISO Timestamp
}
```
The schema is designed for **atomic updates**, ensuring that "Try Again" runs overwrite the previous result to keep the user's history clean.
