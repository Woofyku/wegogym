/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

interface ImportMetaEnv {
  /** Identifiant Google de remplacement (tests). */
  readonly VITE_GOOGLE_CLIENT_ID?: string;
  readonly VITE_FRIENDS_URL?: string;
}
