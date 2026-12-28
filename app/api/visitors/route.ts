import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
export const runtime = "nodejs";

// A single aggregate, without storing browser identifiers or request details.
function total(increment: boolean) {
  // Vercel functions have a read-only, short-lived filesystem, so a local
  // SQLite file cannot keep a durable count. The footer hides the counter when
  // this endpoint is unavailable instead of showing an invented number.
  if (process.env.VERCEL) return new Response(null, { status: 503 });
  let db: DatabaseSync | undefined;
  try {
    const dir =
      process.env.PORTFOLIO_DATA_DIR || join(process.cwd(), ".portfolio");
    mkdirSync(dir, { recursive: true });
    db = new DatabaseSync(join(dir, "counter.sqlite"));
    db.exec(
      "PRAGMA busy_timeout=1500; CREATE TABLE IF NOT EXISTS visitors(id INTEGER PRIMARY KEY,total INTEGER NOT NULL); INSERT OR IGNORE INTO visitors VALUES(1,0)",
    );
    const result = db
      .prepare(
        increment
          ? "UPDATE visitors SET total=total+1 WHERE id=1 RETURNING total"
          : "SELECT total FROM visitors WHERE id=1",
      )
      .get();
    return Response.json(result, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return new Response(null, { status: 503 });
  } finally {
    db?.close();
  }
}
export function GET() {
  return total(false);
}
export function POST(req: Request) {
  if (
    req.headers.get("sec-fetch-site") !== "same-origin" ||
    req.headers.get("x-portfolio") !== "visit"
  )
    return new Response(null, { status: 403 });
  return total(true);
}
