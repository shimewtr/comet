/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_WEBSOCKET_URL?: string;
  readonly VITE_STAMP_API_URL?: string;
  readonly VITE_HISTORY_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
