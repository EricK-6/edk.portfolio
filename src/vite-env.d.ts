/// <reference types="vite/client" />

// Baked in at build time by vite.config.ts's `define`: the last commit's ISO date.
declare const __LAST_UPDATED__: string

interface ImportMetaEnv {
  // The chat's language model endpoint, the Cloudflare Worker in /worker
  // (e.g. https://erickk-chat.<you>.workers.dev). Unset: the chat answers
  // from the page and the in-browser matcher only.
  readonly VITE_CHAT_API?: string
}
