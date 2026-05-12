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
    4.  **Async Orchestration**: The analysis function manages the internal pipeline, firing events back to the stream at every milestone (`ai_queries`, `search`, `research_done`, `ai_start`).

---

## 2. Research Engine: The Two-Phase Algorithm

### Phase 1: Horizontal Query Synthesis
The system does not perform a literal search of user skills. Instead, it uses `generateSmartQueries()` to synthesize thematic search strategies.
- **Thematic Grouping**: Skills are grouped by industry context (e.g., "React" and "Tailwind" are combined into a "Frontend Architecture" query).
- **Redundancy & Failover**: Queries are distributed across a pool of **SearXNG instances**. If one instance is unreachable, the pipeline automatically cycles to the next available node in the pool.

### Phase 2: Vertical Content Extraction
Once links are harvested, the **Playwright CDP** session performs deep-content extraction.
- **Sequential Scraping**: To maintain stability on the WebSocket proxy, the system navigates articles one-by-one.
- **DOM Distillation**: The `cleanResearch()` function performs a "lossy compression" of the HTML, removing all tags except paragraph-level text to maximize the information density within the context buffer.
- **Domain Filtering**: Strict blacklists (e.g., social media, landing pages, login walls) ensure the AI only sees actual evidence.

---

## 3. Dynamic AI Routing (AWS Bedrock)

The system leverages a dynamic AI model registry built on **AWS Bedrock**.

- **Role-Based Execution**: Models are categorized by roles (e.g., `reasoning`, `deep reasoning`, `embedding`, `reranking`, `utility`, `extraction`, `classification`).
- **Dynamic Registry**: The Admin panel controls the enabled models, their roles, and their priority ranking without needing code deployments.
- **Analysis Logic**: Risk is derived from the **AI Growth Gradient** found in the research. If the research shows stagnation in the user's primary niche, the risk score is mathematically suppressed. The `time` (Projected Impact) estimates the "Capability Gap" between current AI and the user's expertise based on empirical evidence.

---

## 4. Client State: The Zustand-SSE Bridge

The frontend uses a specialized **Pipeline Progress** state in the Zustand store.

- **Buffer Handling**: As SSE chunks arrive, the client uses a `TextDecoder` and a line-buffer to handle fragmented JSON packets.
- **Dynamic Progress Labels**: The UI reflects the `searchesTotal` and `searchesDone` values sent by the server, allowing the UI to adapt to the complexity of the research task.
- **Persistence Logic**: Upon completion, the final result is saved to MongoDB and the user's `store` is updated with a `shareId`, enabling instant page reloading without data loss.

---

## 5. Security & Build Architecture

### Client-Side Hardening
To prevent reverse-engineering of the client logic, the build process utilizes a two-pass hardening stack:
- **Terser Optimization**: Maximum dead-code elimination, stripping all console/debugger calls, collapsing variables, and mangling identifier names.
- **JavaScript Obfuscator**: Applies RC4 string encoding (85% threshold), control flow flattening, dead code injection (20%), identifier shuffling, and opaque chunk naming to obscure the application logic. Source maps are strictly disabled in production.

### Authentication & Fingerprinting
- **Client Intelligence**: The system silently gathers deep device intelligence (`ClientIntel`—including WebGL specs, network downlink, hardware concurrency, and browser features) upon registration/login. This aids in session tracking and anomaly detection.
- **Admin Authentication**: Admin endpoints require a strict `X-Admin-Key` header and password-based login to access telemetry and configuration.

---

## 6. Telemetry & Administration

The system features a robust **Admin Dashboard** allowing real-time oversight:
- **Live Logs**: An SSE stream connects directly to the server's logger (using a Redis/memory ring buffer in dev, and AWS CloudWatch in production).
- **AI Model Management**: Real-time pinging of Bedrock models to check latency, enabling/disabling instances, role assignment, and an integrated chat sandbox for prompt testing.
- **User Insights**: Comprehensive view of user demographics, their latest scan scores, and their exact browser/device telemetry (`ClientIntel`).

---

## 7. Data Schema: Persistence Layer

### User Model
```typescript
{
  name: String,
  mobile: String,
  email: String,
  password: String,      // Optional
  profilePic: String,
  isAdmin: Boolean,
  clientIntel: Object,   // Deep browser fingerprint & session data
  createdAt: Date
}
```

### AnalysisResult Model
```typescript
{
  shareId: String,       // Unique public link ID
  userId: ObjectId,      // Link to User profile
  skills: Array,         // User's skill portfolio
  proficiency: Map,      // Normalized scores
  context: Object,       // Work context details
  risk: Number,          // 10-95 percentage
  time: Number,          // Timeline estimate
  summary: String,       // AI's deep-dive synthesis
  news: Array,           // Evidence-based industry findings
  analyzedAt: Date
}
```
The schema ensures atomic updates, where "Try Again" scenarios overwrite previous results to maintain a clean history per user.
