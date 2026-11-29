import { resolve } from "node:path"
import tailwindcss from "@tailwindcss/vite"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

const DEFAULT_API_BASE_URL = "http://127.0.0.1:8000"

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Real environment variables win over .env files (loadEnv merges both).
  const env = loadEnv(mode, process.cwd(), "")

  // The evaluator may supply any of these (brief §7); first non-empty wins.
  // "/" means same origin (the UI host proxies /api to the API).
  const apiBaseUrl = (
    env.VITE_API_BASE_URL ||
    env.API_BASE_URL ||
    env.REACT_APP_API_BASE_URL ||
    DEFAULT_API_BASE_URL
  ).replace(/\/+$/, "")

  return {
    plugins: [react(), tailwindcss()],
    define: {
      __API_BASE_URL__: JSON.stringify(apiBaseUrl),
    },
    server: {
      host: env.HOST || "127.0.0.1",
      port: Number(env.PORT) || 5173,
      strictPort: !!env.PORT,
    },
    preview: {
      host: env.HOST || "127.0.0.1",
      port: Number(env.PORT) || 4173,
    },
    resolve: {
      alias: {
        "@": resolve(import.meta.dirname, "./src"),
      },
    },
  }
})
