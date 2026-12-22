# 🤖 Can You Be Replaced By AI?
### *Deep Research & Professional Risk Assessment Engine*

This is a high-performance, resilient AI research pipeline designed to accurately evaluate professional risk by thinking like a human career advisor. It moves beyond simple "keyword matching" to perform live, evidence-based research on the current state of AI capabilities in 2026.

---

## 🏗️ High-Level Architecture

The system is built as a **Turborepo-ready Monorepo** separating the high-frequency UI from the heavy-lifting research server.

```mermaid
graph TD
    User([User Profile]) --> Client[React Vite Frontend]
    Client -->|SSE Stream| Server[Express Node Backend]
    
    subgraph Research Engine
        Server -->|Phase 1: Search| SearXNG[SearXNG Multi-Instance Pool]
        SearXNG -->|Extract Links| Playwright[Playwright CDP Proxy]
        Playwright -->|Phase 2: Deep Read| Articles[Real Article Extraction]
    end
    
    subgraph Analysis Agent
        Articles -->|Research Context| Bedrock[AWS Bedrock - Claude 3.5]
        Bedrock -->|Anchor Skill Logic| FinalResult[Risk Assessment + News]
    end
    
    FinalResult -->|Persist| MongoDB[(MongoDB)]
    FinalResult -->|Stream| Client
```

---

## 🧠 The "Anchor Skill" Philosophy

The core intelligence of this application is not hardcoded—it is **emergent from research**. Unlike other risk calculators, we don't treat all skills as equal.

### 1. Anchor Identification
The AI is instructed to find **Anchor Skills**:
- **Definition**: High-proficiency (80%+) skills in AI-resistant domains (e.g., System Architecture, Hardware, Human-centric Design, Complex DevOps).
- **Effect**: If a user has even **1-2 strong anchors**, they are largely protected.
- **Breadth Protection**: Having 50+ skills across different domains makes a person exponentially harder to replace by a single AI system.

### 2. Research-Driven Reasoning
The AI does not rely on its training data alone. It receives up to **20,000 characters of live article content** scraped moments before the analysis. It looks for:
- Current AI growth rates in specific niches.
- Real-world 2026 industry news.
- Disparity between "AI can generate code" vs "AI can maintain production systems."

---

## 🛠️ Technical Stack

### **Frontend** (`packages/client`)
- **Vite + React**: For ultra-fast development and optimized production bundles.
- **Zustand**: Lightweight state management for the multi-step context form.
- **Framer Motion**: Premium micro-animations and smooth transitions.
- **TailwindCSS**: Flexible, consistent design system.
- **Lucide**: High-quality iconography.

### **Backend** (`packages/server`)
- **Express 5.0**: Modern, type-safe API routing.
- **Server-Sent Events (SSE)**: Provides real-time "thinking" feedback to the user during the 60-120s research phase.
- **Playwright (CDP)**: Connected via a WebSocket proxy (Obscura) for stable, long-running browser sessions.
- **AWS Bedrock**: Enterprise-grade access to Claude 3.5 for deep reasoning.
- **MongoDB**: Schema-based persistence for reports and user history.

---

## 📂 Project Structure

```text
├── packages/
│   ├── client/              # React Frontend (Vite)
│   │   ├── src/
│   │   │   ├── components/  # Atomic UI & Specialized Sections (News, Risk, Charts)
│   │   │   ├── store/       # Zustand State (Analyzer & Pipeline progress)
│   │   │   ├── pages/       # Landing, Analyze, Admin, Shared Result
│   │   │   └── types/       # Global Domain Models
│   └── server/              # Node Backend (Express)
│       ├── src/
│       │   ├── lib/         # Core Logic (Bedrock Pipeline, Browser Search)
│       │   ├── routes/      # SSE & API Endpoints
│       │   └── models/      # MongoDB Mongoose Schemas
├── .env.local               # Obscura & AWS Credentials (Root)
└── amplify.yml              # Deployment Build Spec
```

---

## 🚀 Research Pipeline Detail

### Phase 1: The Search (Horizontal)
The system performs a round-robin rotation across 8 public SearXNG instances. It doesn't just search for "AI vs React"—it generates **20+ thematic queries** to cover the user's entire skill portfolio without triggering rate limits.

### Phase 2: The Deep Read (Vertical)
The system extracts the top 8 high-quality article links. It then navigates to each, **stripping away navigation, ads, and footers**, to extract the core text. This feeds the AI "truth" rather than search engine snippets.

---

## 🔧 Installation & Setup

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Environment Configuration**:
   Create a root `.env` with:
   - `OBSCURA_SERVER_IP` & `API_KEY` (Playwright Proxy)
   - `AWS_ACCESS_KEY_ID` & `SECRET` (Bedrock)
   - `MONGODB_URI`

3. **Run Locally**:
   ```bash
   npm run dev
   ```

4. **Build for Production**:
   ```bash
   npm run build
   ```

---

## 🛡️ Security & Resilience
- **Prompt Injection Protection**: The `sanitizeAbout` function strips JSON blocks, code fences, and "system-ignore" instructions from user inputs.
- **Proxy Stability**: Single-tab sequential browsing prevents CDP proxy crashes.
- **Type Safety**: End-to-end TypeScript ensures data integrity across the monorepo boundary.
