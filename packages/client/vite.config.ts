import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { viteObfuscateFile } from "vite-plugin-obfuscator";

const isProd = process.env.NODE_ENV === "production";

export default defineConfig({
  plugins: [
    react(),

    // ── JavaScript Obfuscator — production only ──────────────────
    // Runs AFTER Terser minification for a two-pass hardening.
    isProd &&
      viteObfuscateFile({
        options: {
          // ── Identifier mangling ──────────────────────────────
          identifierNamesGenerator: "mangled-shuffled", // a,b,c… shuffled
          renameGlobals: false,             // keep global names safe
          renameProperties: false,          // too aggressive → runtime breaks

          // ── String obfuscation ───────────────────────────────
          stringArray: true,
          stringArrayEncoding: ["rc4"],     // RC4-encode string literals
          stringArrayThreshold: 0.85,       // 85 % of strings go into array
          stringArrayIndexShift: true,
          stringArrayRotate: true,
          stringArrayShuffle: true,
          stringArrayWrappersCount: 3,
          stringArrayWrappersChainedCalls: true,
          stringArrayWrappersParametersMaxCount: 5,
          stringArrayWrappersType: "function",

          // ── Control flow ─────────────────────────────────────
          controlFlowFlattening: true,
          controlFlowFlatteningThreshold: 0.5, // balance size vs security

          // ── Dead / junk code injection ───────────────────────
          deadCodeInjection: true,
          deadCodeInjectionThreshold: 0.2,

          // ── Number & unicode obfuscation ─────────────────────
          numbersToExpressions: true,
          unicodeEscapeSequence: false,     // keep output ASCII-safe

          // ── Self-defending & debug protection ────────────────
          selfDefending: false,             // breaks in strict CSP envs
          disableConsoleOutput: false,      // keep console (Sentry needs it)
          debugProtection: false,           // causes DevTools freezes

          // ── Source map ───────────────────────────────────────
          sourceMap: false,
          sourceMapMode: "separate",

          // ── Misc ─────────────────────────────────────────────
          splitStrings: true,
          splitStringsChunkLength: 6,
          transformObjectKeys: true,
          simplify: true,
          compact: true,
        },
      }),
  ].filter(Boolean),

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
    // ── Minifier: Terser (more aggressive than esbuild default) ──
    minify: "terser",
    terserOptions: {
      compress: {
        // Max dead-code elimination
        drop_console: true,          // strip all console.* calls
        drop_debugger: true,         // strip debugger statements
        passes: 3,                   // 3 compression passes
        pure_funcs: [                // treat these as side-effect-free
          "console.log",
          "console.info",
          "console.debug",
          "console.warn",
        ],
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
        // Shorten all local variable + function names
        toplevel: false,
        eval: false,
        properties: false,          // mangling properties breaks React
      },
      format: {
        comments: false,            // strip ALL comments
        ascii_only: true,           // pure ASCII output
        beautify: false,
        indent_level: 0,
      },
    },

    // ── Source maps: OFF in prod ──────────────────────────────────
    sourcemap: false,

    // ── Chunk splitting strategy ──────────────────────────────────
    rollupOptions: {
      output: {
        // Deterministic but opaque chunk names
        chunkFileNames: "assets/[hash].js",
        entryFileNames: "assets/[hash].js",
        assetFileNames: "assets/[hash].[ext]",

        // Manual chunk splitting: keeps vendor cache separate
        manualChunks(id) {
          if (id.includes("node_modules")) {
            if (id.includes("react") || id.includes("react-dom")) return "r";
            if (id.includes("framer-motion")) return "fm";
            if (id.includes("recharts") || id.includes("d3") || id.includes("victory")) return "ch";
            if (id.includes("@radix-ui")) return "rx";
            if (id.includes("lucide")) return "ic";
            return "v"; // everything else in one vendor chunk
          }
        },
      },
    },

    // ── Target: modern browsers only (smaller output) ─────────────
    target: ["es2020", "chrome90", "firefox88", "safari14"],

    // ── Asset inlining threshold ──────────────────────────────────
    assetsInlineLimit: 4096,

    // ── Chunk size warning ────────────────────────────────────────
    chunkSizeWarningLimit: 1000,
  },
});
