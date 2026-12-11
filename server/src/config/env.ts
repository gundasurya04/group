import "dotenv/config";

export const ENV = {
  PORT: Number(process.env.PORT || 8080),
  DATABASE_URL:
    process.env.DATABASE_URL ||
    "postgresql://postgres@127.0.0.1:5432/groupcart",
  JWT_SECRET:
    process.env.JWT_SECRET ||
    "groupcart-neighbourhood-jwt-secret-2026-dev-only-64-chars-long-key",
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "24h",
  CORS_ORIGINS: (process.env.CORS_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
};
