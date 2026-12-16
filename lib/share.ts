import { Workload, normalizeWorkload } from "./engine";
import { validateWorkload } from "./parser";

/** Shareable report: workloads encoded in the URL (?r=base64url JSON). No backend. */
export function encodeReport(workloads: Workload[]): string {
  const json = JSON.stringify(workloads);
  const b64 = typeof window === "undefined"
    ? Buffer.from(json, "utf8").toString("base64")
    : btoa(unescape(encodeURIComponent(json)));
  return b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function decodeReport(encoded: string): Workload[] | null {
  try {
    const b64 = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const json = typeof window === "undefined"
      ? Buffer.from(b64, "base64").toString("utf8")
      : decodeURIComponent(escape(atob(b64)));
    const arr = JSON.parse(json);
    if (!Array.isArray(arr) || !arr.length) return null;
    const migrated = arr.map(w => normalizeWorkload(w as Workload));
    if (migrated.some(w => validateWorkload(w).length)) return null;
    return migrated;
  } catch { return null; }
}
