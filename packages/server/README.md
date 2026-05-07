# ⚙️ @cybrba/server
### *Research & Analysis Engine*

The backbone of the application, responsible for live web research, browser automation, and AI-driven career analysis via AWS Bedrock.

## 🚀 Core Pipelines

### 1. Research Pipeline (`lib/browser-search.ts`)
- **Horizontal Search**: Rotates through SearXNG instances to bypass rate limits.
- **Vertical Deep-Dive**: Navigates to actual articles, extracts meaningful text, and filters out junk (ads, nav, menus).
- **Domain Resilience**: Skips social media and login-gated pages to ensure Claude receives high-quality data.

### 2. Analysis Engine (`lib/bedrock.ts`)
- **Claude 3.5 Integration**: Leverages AWS Bedrock for low-latency, long-context reasoning.
- **Anchor Logic**: Mathematically weights high-proficiency skills to protect the user's risk score from being dragged down by automatable secondary skills.
- **Time Correlation**: Dynamically estimates "Time to Impact" based on real-time AI growth rates found in the research.

## 📡 API Architecture
- **SSE (Server-Sent Events)**: The `/api/analyze` endpoint uses a long-running HTTP connection to stream progress updates directly to the client.
- **MongoDB**: Persistent storage for all analysis reports, linked to unique share IDs.

## ⚡ Build & Run
```bash
npm run build   # Compiles TypeScript to /dist
npm run start   # Runs the production Express server
```
