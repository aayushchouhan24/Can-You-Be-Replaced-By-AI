# 🖥️ @cybrba/client
### *The Premium UI Engine*

This is the frontend of the AI Risk Analyzer, focused on high-performance interactivity and real-time visualization of AI research results.

## 🚀 Key Features
- **Dynamic Context Engine**: A multi-step form that captures user proficiency, work environment, and "About" descriptions with live sanitization.
- **Pipeline Progress Visualization**: Real-time feedback from the server's SSE stream (Searching -> Reading -> Analyzing).
- **Interactive Risk Charts**: High-contrast, interactive data visualizations for risk, time-to-impact, and skill-by-skill analysis.
- **Micro-Animations**: Extensive use of Framer Motion for a "premium-feel" landing and results experience.

## 🛠️ Folder Structure
- `/src/components`: UI components organized by feature (ResultCard, SkillSelector, etc.).
- `/src/store`: Zustand stores managing the state of the analysis pipeline.
- `/src/pages`: Main application routes (Vite-based).
- `/src/types`: Domain models shared conceptually with the backend.

## ⚡ Build & Run
```bash
npm run dev     # Local development with HMR
npm run build   # Production Vite build (outputs to /dist)
```
