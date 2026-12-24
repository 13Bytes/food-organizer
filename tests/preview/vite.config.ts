import { fileURLToPath } from "node:url"
import { defineConfig } from "vite"
const path = (relative: string) =>
  fileURLToPath(new URL(relative, import.meta.url))
export default defineConfig({
  root: path("./"),
  server: {
    host: "127.0.0.1",
    port: 4173,
    strictPort: true,
    fs: { allow: [path("../../")] },
  },
  resolve: {
    alias: [
      { find: "~/trpc/react", replacement: path("./trpc.tsx") },
      { find: "next/dynamic", replacement: path("./dynamic.tsx") },
      { find: "next/link", replacement: path("./link.tsx") },
      { find: "next/navigation", replacement: path("./navigation.ts") },
      { find: "@clerk/nextjs", replacement: path("./clerk.tsx") },
      { find: "~", replacement: path("../../src") },
    ],
  },
  oxc: { jsx: { runtime: "automatic" } },
  css: { postcss: path("../../") },
})
