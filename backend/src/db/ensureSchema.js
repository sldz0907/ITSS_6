import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { databaseSchema, pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TOPIC_COURSE_CODES = [
  ["web", "IT4409"],
  ["network", "IT4060"],
  ["database", "IT3090"],
  ["oop", "IT3100"],
  ["algorithm", "IT3011"],
];

const DEFAULT_DEMO_ACCOUNTS = [
  { email: "minhanh@cunghoc.edu.vn", display_name: "Minh Anh", role: "student", initials: "MA", color: "purple" },
  { email: "duchuy@cunghoc.edu.vn", display_name: "Đức Huy", role: "student", initials: "DH", color: "blue" },
  { email: "admin@cunghoc.edu.vn", display_name: "Minh Lộc", role: "admin", initials: "ML", color: "green" },
];

function shouldSeedLocalAccounts() {
  if (process.env.NODE_ENV === "production") return false;
  try {
    const { hostname } = new URL(process.env.DATABASE_URL || "");
    return ["localhost", "127.0.0.1", "[::1]"].includes(hostname);
  } catch {
    return false;
  }
}

export async function ensureSchema() {
  const schemaSql = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  const client = await pool.connect();
  try {
    if (databaseSchema) {
      await client.query(`create schema if not exists "${databaseSchema}"`);
      await client.query("select set_config('search_path', $1, false)", [databaseSchema]);
    }
    await client.query(schemaSql);
    for (const [id, code] of TOPIC_COURSE_CODES) {
      await client.query(
        "update topics set course_code = $1 where id = $2 and coalesce(course_code, '') = ''",
        [code, id]
      );
    }
    if (shouldSeedLocalAccounts()) {
      const defaultHash = await bcrypt.hash("123456", 10);
      for (const account of DEFAULT_DEMO_ACCOUNTS) {
        await client.query(
          `insert into users (email, password_hash, display_name, role, initials, color)
           values ($1, $2, $3, $4, $5, $6)
           on conflict (email) do nothing`,
          [account.email, defaultHash, account.display_name, account.role, account.initials, account.color]
        );
      }
    }
    await client.query(
      "update users set role = 'admin' where email = 'admin@cunghoc.edu.vn' and role <> 'admin'"
    );
  } finally {
    client.release();
  }
}
