import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "./pool.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveDatabaseDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), "../database"),
    path.resolve(process.cwd(), "database"),
    path.resolve(__dirname, "../../../database"),
  ];
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "schema.sql")) && fs.existsSync(path.join(dir, "seed.sql"))) {
      return dir;
    }
  }
  return null;
}

/**
 * Automatically creates tables and seeds sample data on an empty PostgreSQL database
 * (e.g., first boot on Render), while leaving already-initialized databases untouched.
 */
export async function ensureDatabaseInitialized(): Promise<void> {
  const { rows } = await pool.query<{ tbl: string | null }>(
    "SELECT to_regclass('public.users') AS tbl"
  );
  if (rows[0]?.tbl) {
    return;
  }

  const dbDir = resolveDatabaseDir();
  if (!dbDir) {
    throw new Error("Could not locate database/schema.sql and database/seed.sql for initial setup.");
  }

  const schemaSql = fs.readFileSync(path.join(dbDir, "schema.sql"), "utf8");
  const seedSql = fs.readFileSync(path.join(dbDir, "seed.sql"), "utf8");

  await pool.query(schemaSql);
  await pool.query(seedSql);
  console.log("Initialized PostgreSQL schema and sample seed data automatically.");
}
