import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync, type SQLInputValue } from "node:sqlite";

// In-memory SQLite with the real migrations applied, exposed through the small
// part of the D1 API this project uses, so tests execute the actual SQL.
export function sqliteD1(): { db: D1Database; sqlite: DatabaseSync } {
  const sqlite = new DatabaseSync(":memory:");
  const migrations = new URL("../migrations/", import.meta.url);
  for (const file of readdirSync(migrations).filter((name) => name.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(new URL(file, migrations), "utf8"));
  }
  const prepare = (sql: string) => {
    let bindings: SQLInputValue[] = [];
    const statement = {
      bind(...values: SQLInputValue[]) { bindings = values; return statement; },
      async all() { return { results: sqlite.prepare(sql).all(...bindings).map((row) => ({ ...row })) }; },
      async run() { return { meta: { changes: Number(sqlite.prepare(sql).run(...bindings).changes) } }; },
    };
    return statement;
  };
  return { db: { prepare } as unknown as D1Database, sqlite };
}

export function addSchool(sqlite: DatabaseSync, school: { code: string; name: string; county: string; schoolId?: string }): void {
  sqlite.prepare("INSERT INTO school_directory VALUES (?, ?, ?, '國小', '2026-09-04')").run(school.code, school.name, school.county);
  if (school.schoolId) sqlite.prepare("INSERT INTO verified_school_ids VALUES (?, ?, '2026-09-04')").run(school.code, school.schoolId);
}
