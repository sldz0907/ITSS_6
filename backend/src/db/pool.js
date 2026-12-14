import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const connectionString = String(process.env.DATABASE_URL || "").trim();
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
});

export async function query(text, params = []) {
  return pool.query(text, params);
}
