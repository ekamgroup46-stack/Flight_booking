/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_USE_MOCKS?: string
  /** The Ekam CRM's address, such as http://localhost:8090. Unset: the website loads no CRM tracker. */
  readonly VITE_CRM_URL?: string
  /** Google OAuth web client ID for "Continue with Google". Unset: no Google button. */
  readonly VITE_GOOGLE_CLIENT_ID?: string
  /** 'cashfree' when the backend takes payments through Cashfree. */
  readonly VITE_PAYMENT_GATEWAY?: string
  readonly VITE_MOCK_LATENCY?: string
  readonly VITE_MOCK_FAILURE_RATE?: string
  readonly VITE_GOOGLE_TAG_ID?: string
  readonly VITE_GOOGLE_ADS_CONVERSION?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
