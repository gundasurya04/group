import { Pool, PoolClient, QueryResult, QueryResultRow } from "pg";
import { ENV } from "../config/env.js";

const isLocalDb = /localhost|127\.0\.0\.1/.test(ENV.DATABASE_URL);
const useSsl =
  process.env.DATABASE_SSL === "true" ||
  (!isLocalDb && process.env.DATABASE_SSL !== "false");

export const pool = new Pool({
  connectionString: ENV.DATABASE_URL,
  ssl: useSsl ? { rejectUnauthorized: false } : undefined,
  max: 15,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
});

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  return pool.query<T>(text, params);
}

export async function withTransaction<T>(
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (err) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
}

export type Queryable = Pool | PoolClient;
