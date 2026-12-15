/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_USE_MOCKS?: string
  readonly VITE_MOCK_LATENCY?: string
  readonly VITE_MOCK_FAILURE_RATE?: string
  readonly VITE_GOOGLE_TAG_ID?: string
  readonly VITE_GOOGLE_ADS_CONVERSION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
