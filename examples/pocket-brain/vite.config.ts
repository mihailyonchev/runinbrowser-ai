import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    svgr({
      svgrOptions: {
        plugins: ["@svgr/plugin-svgo", "@svgr/plugin-jsx"],
        svgo: true,
      },
    }),
    // Saves the app on the device so it opens without a connection
    VitePWA({
      // Ask before switching versions: an automatic reload could cut off an answer
      registerType: "prompt",
      injectRegister: false,
      manifest: {
        id: "/app",
        name: "Pocket Brain",
        short_name: "Pocket Brain",
        description: "A private AI chat that runs on your own device, even offline.",
        start_url: "/app",
        display: "standalone",
        background_color: "#0a0e15",
        theme_color: "#0a0e15",
        icons: [
          { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icons/maskable-512.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,mjs,css,html,woff2,png}"],
        // The main bundle carries the WebLLM runtime and is about 13 MB before compression.
        // The build fails on larger files instead of quietly leaving them out.
        maximumFileSizeToCacheInBytes: 25 * 1024 * 1024,
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  resolve: {
    alias: {
      "~components": path.resolve(__dirname, "./src/components"),
      "~features": path.resolve(__dirname, "./src/features"),
      "~hooks": path.resolve(__dirname, "./src/features/shared/hooks"),
      "~config": path.resolve(__dirname, "./src/config"),
      "~styles": path.resolve(__dirname, "./src/styles"),
      "~pages": path.resolve(__dirname, "./src/pages"),
      "~assets": path.resolve(__dirname, "./src/assets"),
      // Ensure React resolves to the same instance everywhere
      react: path.resolve(__dirname, "./node_modules/react"),
      "react-dom": path.resolve(__dirname, "./node_modules/react-dom"),
    },
  },
  optimizeDeps: {
    include: ["react", "react-dom", "react/jsx-runtime"],
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          // Put React and React DOM in a separate chunk to ensure single instance
          if (id.includes("node_modules/react") || id.includes("node_modules/react-dom")) {
            return "react-vendor";
          }
          return undefined;
        },
      },
      onwarn(warning, warn) {
        warn(warning);
      },
    },
  },
});
