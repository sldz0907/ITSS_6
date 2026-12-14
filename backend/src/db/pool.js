import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const connectionString = String(process.env.DATABASE_URL || "").trim();
export const databaseSchema = String(process.env.DB_SCHEMA || "").trim();
if (databaseSchema && !/^[a-z_][a-z0-9_]{0,62}$/.test(databaseSchema)) {
  throw new Error("DB_SCHEMA phải là tên schema PostgreSQL viết thường hợp lệ.");
}
const isLocalDb =
  connectionString.includes("localhost") || connectionString.includes("127.0.0.1");
const isSupabaseDb =
  connectionString.includes("supabase.co") || connectionString.includes("supabase.com");

// Tự động bật SSL khi chạy production, đặt DB_SSL=true hoặc nối tới Supabase Session Pooler
const useSsl =
  process.env.DB_SSL === "true" ||
  process.env.NODE_ENV === "production" ||
  isSupabaseDb ||
  (Boolean(connectionString) && !isLocalDb && process.env.DB_SSL !== "false");

export const pool = new Pool({
  connectionString: connectionString || undefined,
  ssl: useSsl ? { rejectUnauthorized: false } : false,
  onConnect: databaseSchema
    ? async client => {
        await client.query("select set_config('search_path', $1, false)", [databaseSchema]);
      }
    : undefined,
});

export async function query(text, params = []) {
  return pool.query(text, params);
}
