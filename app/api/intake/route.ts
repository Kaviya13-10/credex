import { NextRequest, NextResponse } from "next/server";
import { parseIntake, validateWorkload } from "@/lib/parser";

/**
 * Intake stub: deterministic parser behind a schema-validated route.
 * No secret is read here. To upgrade: set a server-only LLM key in the
 * deployment environment, call the model to produce the same Workload JSON,
 * validate with validateWorkload(), and fall back to parseIntake() on any
 * error or schema failure. Never expose the key to the client.
 */
export async function POST(req: NextRequest) {
  let body: unknown;
  try { body = await req.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const text = (body as { text?: unknown })?.text;
  if (typeof text !== "string" || !text.trim() || text.length > 4000)
    return NextResponse.json({ error: "text (1-4000 chars) is required" }, { status: 400 });
  const result = parseIntake(text);
  const errors = validateWorkload(result.workload);
  return NextResponse.json({ ...result, valid: errors.length === 0, errors, engine: "deterministic-stub" });
}
