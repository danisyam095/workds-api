export type Bindings = {
  ENVIRONMENT?: "development" | "staging" | "production";
  CORS_ORIGINS?: string;
  DATABASE_URL?: string;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  AUTH_TRUSTED_ORIGINS?: string;
  FILES?: {
    get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer> } | null>;
    delete(key: string): Promise<void>;
    head(key: string): Promise<unknown | null>;
  };
  R2_ACCOUNT_ID?: string;
  R2_BUCKET_NAME?: string;
  R2_ACCESS_KEY_ID?: string;
  R2_SECRET_ACCESS_KEY?: string;
  DOCUMENT_CLEANUP_SECRET?: string;
};
