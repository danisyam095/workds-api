export type Bindings = {
  ENVIRONMENT?: "development" | "staging" | "production";
  CORS_ORIGINS?: string;
  DATABASE_URL?: string;
  BETTER_AUTH_URL?: string;
  BETTER_AUTH_SECRET?: string;
  AUTH_TRUSTED_ORIGINS?: string;
};
