import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { databaseSchema, pool } from "./pool.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TOPIC_COURSE_CODES = [
  ["web", "IT4409"],
  ["network", "IT4060"],
  ["database", "IT3090"],
  ["oop", "IT3100"],
  ["algorithm", "IT3011"],
];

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
  } finally {
    client.release();
  }
}
