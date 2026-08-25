import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";

describe("PostgreSQL migration", () => {
  it("creates persistence, access-control, and dual-chat tables", async () => {
    const db = new PGlite();
    for (const name of ["0000_amazing_blur.sql", "0001_agent_access_and_chat_modes.sql", "0002_encrypted_model_credentials.sql"]) {
      const sql = await readFile(new URL(`../../packages/db/drizzle/${name}`, import.meta.url), "utf8");
      for (const statement of sql.split("--> statement-breakpoint")) if (statement.trim()) await db.exec(statement);
    }
    const tables = await db.query<{ table_name: string }>("select table_name from information_schema.tables where table_schema='public'");
    expect(tables.rows.map((row) => row.table_name)).toEqual(expect.arrayContaining(["users", "agents", "agent_access", "conversation_skills", "conversations", "messages", "runs"]));
    const columns = await db.query<{ column_name: string; is_nullable: string }>("select column_name,is_nullable from information_schema.columns where table_name='conversations'");
    expect(columns.rows).toEqual(expect.arrayContaining([expect.objectContaining({ column_name: "type" }), expect.objectContaining({ column_name: "model_id" }), expect.objectContaining({ column_name: "agent_version_id", is_nullable: "YES" })]));
    const modelColumns = await db.query<{ column_name: string }>("select column_name from information_schema.columns where table_name='models'");
    expect(modelColumns.rows).toEqual(expect.arrayContaining([expect.objectContaining({ column_name: "api_key_encrypted" })]));
    await db.close();
  }, 60_000);
});
