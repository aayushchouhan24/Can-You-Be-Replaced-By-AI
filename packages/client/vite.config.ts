import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

export default defineConfig({
  plugins: [react()],

  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },

  server: {
    port: 5173,
    proxy: {
      "/api": "http://localhost:3001",
    },
  },

  build: {
    // ── Minifier: Terser — max compression, module-graph-safe ────
    minify: "terser",
    terserOptions: {
      compress: {
        drop_console: true,
        drop_debugger: true,
        passes: 3,
        pure_funcs: ["console.log", "console.info", "console.debug", "console.warn"],
        unsafe: true,
        unsafe_arrows: true,
        unsafe_comps: true,
        unsafe_methods: true,
        unsafe_proto: true,
        unsafe_regexp: true,
        booleans_as_integers: true,
        collapse_vars: true,
        evaluate: true,
        hoist_funs: true,
        hoist_vars: false,
        if_return: true,
        join_vars: true,
        loops: true,
        negate_iife: true,
        reduce_vars: true,
        sequences: true,
        side_effects: true,
        toplevel: false,
        unused: true,
      },
      mangle: {
        toplevel: false,
        eval: false,
        properties: false, // mangling properties breaks React
      },
      format: {
        comments: false,   // strip ALL comments
        ascii_only: true,  // pure ASCII output
        beautify: false,
        indent_level: 0,
      },
    },

    // ── Source maps: OFF in prod ──────────────────────────────────
    sourcemap: false,

    // ── Chunk splitting ───────────────────────────────────────────
    rollupOptions: {
      output: {
        chunkFileNames: "assets/[hash].js",
        entryFileNames: "assets/[hash].js",
        assetFileNames: "assets/[hash].[ext]",
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("react") || id.includes("react-dom")) return "r";
            if (id.includes("framer-motion")) return "fm";
            if (id.includes("recharts") || id.includes("d3")) return "ch";
            if (id.includes("@radix-ui")) return "rx";
            if (id.includes("lucide")) return "ic";
            return "v";
          }
        },
      },
    },

    target: ["es2020", "chrome90", "firefox88", "safari14"],
    assetsInlineLimit: 4096,
    chunkSizeWarningLimit: 1000,
  },
});
