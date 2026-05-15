import path from "path"
import react from "@vitejs/plugin-react"
import { defineConfig } from "vite"
import { inspectAttr } from 'kimi-plugin-inspect-react'
import { browserCriticPlugin } from './vite-plugin-browser-critic'

export default defineConfig({
  base: './',
  plugins: [inspectAttr(), react(), browserCriticPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  optimizeDeps: {
    exclude: ['playwright', 'playwright-core'],
  },
  ssr: {
    external: ['playwright', 'playwright-core', 'chromium-bidi'],
  },
});
