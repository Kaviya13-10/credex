"use client";
import { useEffect, useMemo, useState } from "react";
import { PROVIDERS } from "@/lib/providers";
import { Workload, TASK_TYPES, normalizeWorkload, optimizePortfolio, money } from "@/lib/engine";
import { encodeReport, decodeReport } from "@/lib/share";

const seed: Workload[] = [
  { id: "w1", name: "Support chatbot", providerId: "openai", tier: "flagship", taskType: "Support / chat", qualityRequirement: "standard", monthlyRequests: 200000, avgInputTokens: 1200, avgOutputTokens: 350, repeatedPrefixPct: 45, batchSharePct: 0, simplePct: 60, latencySensitive: true },
  { id: "w2", name: "Document summarisation", providerId: "anthropic", tier: "flagship", taskType: "Summarisation", qualityRequirement: "standard", monthlyRequests: 40000, avgInputTokens: 6000, avgOutputTokens: 800, repeatedPrefixPct: 20, batchSharePct: 80, simplePct: 30, latencySensitive: false },
];
const blank = (): Workload => ({ id: "w" + Date.now(), name: "New workload", providerId: "openai", tier: "flagship", taskType: "Other", qualityRequirement: "standard", monthlyRequests: 10000, avgInputTokens: 1000, avgOutputTokens: 300, repeatedPrefixPct: 30, batchSharePct: 20, simplePct: 40, latencySensitive: false });

export default function Page() {
  const [workloads, setWorkloads] = useState<Workload[]>(seed);
  const [intake, setIntake] = useState("");
  const [warnings, setWarnings] = useState<string[]>([]);
  const [lead, setLead] = useState({ name: "", email: "", company: "" });
  const [leadMsg, setLeadMsg] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const r = new URLSearchParams(location.search).get("r");
    const shared = r ? decodeReport(r) : null;
    if (shared) { setWorkloads(shared); return; }
    try { const saved = localStorage.getItem("meterline-workloads");
      if (saved) setWorkloads((JSON.parse(saved) as Workload[]).map(normalizeWorkload)); } catch {}
  }, []);
  useEffect(() => { try { localStorage.setItem("meterline-workloads", JSON.stringify(workloads)); } catch {} }, [workloads]);

  const result = useMemo(() => optimizePortfolio(workloads), [workloads]);
  const max = Math.max(result.current, 1);
  const update = (id: string, patch: Partial<Workload>) =>
    setWorkloads(ws => ws.map(w => w.id === id ? { ...w, ...patch } : w));

  async function runIntake() {
    const res = await fetch("/api/intake", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: intake }) });
    const data = await res.json();
    if (data.workload) { setWorkloads(ws => [...ws, data.workload]); setWarnings(data.warnings ?? []); }
    else setWarnings([data.error ?? "Could not parse that — add a workload manually below."]);
  }
  function share() {
    const url = `${location.origin}${location.pathname}?r=${encodeReport(workloads)}`;
    navigator.clipboard?.writeText(url); history.replaceState(null, "", url); setCopied(true);
  }
  function submitLead(e: React.FormEvent) {
    e.preventDefault();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(lead.email)) { setLeadMsg("Please enter a valid work email."); return; }
    try { const leads = JSON.parse(localStorage.getItem("meterline-leads") ?? "[]");
      leads.push({ ...lead, at: new Date().toISOString(), monthlySaving: Math.round(result.saving) });
      localStorage.setItem("meterline-leads", JSON.stringify(leads)); } catch {}
    setLeadMsg("Saved. (MVP: leads are stored locally only — connect a CRM/email backend before launch.)");
  }

  const num = (w: Workload, k: keyof Workload, label: string) => (
    <label key={k}>{label}<input type="number" value={w[k] as number}
      onChange={e => update(w.id, { [k]: Number(e.target.value) })} /></label>);

  return <main>
    <small>CREDEX</small>
    <h1>Meterline — what should your LLM bill be?</h1>
    <p className="sub">Add each workload. Meterline applies downgrade, routing, repeated-prefix caching, batch share and committed-use (flat 20%) levers in a fixed order — no double counting, every saving auditable.</p>

    <div className="card">
      <h2 style={{ marginTop: 0 }}>Describe a workload in plain English</h2>
      <textarea rows={3} value={intake} onChange={e => setIntake(e.target.value)}
        placeholder="e.g. Support chatbot on Claude flagship, 200k requests per month, 1200 input tokens, 350 output tokens, 45% repeated prefix, real-time" />
      <div className="row" style={{ marginTop: 10 }}><button onClick={runIntake}>Parse &amp; add workload</button></div>
      {warnings.map((w, i) => <p className="warn" key={i}>⚠ {w}</p>)}
    </div>

    <h2>Workloads</h2>
    {workloads.map(w => <div className="card" key={w.id}>
      <div className="grid">
        <label>Name<input value={w.name} onChange={e => update(w.id, { name: e.target.value })} /></label>
        <label>Provider<select value={w.providerId} onChange={e => update(w.id, { providerId: e.target.value })}>
          {PROVIDERS.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label>Tier<select value={w.tier} onChange={e => update(w.id, { tier: e.target.value as Workload["tier"] })}>
          <option value="flagship">Flagship</option><option value="mid">Mid</option><option value="small">Small</option></select></label>
        {num(w, "monthlyRequests", "Requests / month")}
        {num(w, "avgInputTokens", "Avg input tokens")}
        {num(w, "avgOutputTokens", "Avg output tokens")}
        <label>Task type<select value={w.taskType} onChange={e => update(w.id, { taskType: e.target.value as Workload["taskType"] })}>
          {TASK_TYPES.map(t => <option key={t} value={t}>{t}</option>)}</select></label>
        <label>Quality requirement<select value={w.qualityRequirement} onChange={e => update(w.id, { qualityRequirement: e.target.value as Workload["qualityRequirement"] })}>
          <option value="standard">Standard</option><option value="high">High</option>
          <option value="critical">Critical (no downgrade)</option></select></label>
        {num(w, "repeatedPrefixPct", "Repeated prefix %")}
        {num(w, "batchSharePct", "Batch share %")}
        {num(w, "simplePct", "Simple / routable %")}
      </div>
      <div className="row" style={{ marginTop: 10 }}>
        <label><input type="checkbox" style={{ width: "auto" }} checked={w.latencySensitive}
          onChange={e => update(w.id, { latencySensitive: e.target.checked })} /> Latency-sensitive (no batch)</label>
        <button className="ghost" onClick={() => setWorkloads(ws => ws.filter(x => x.id !== w.id))}>Remove</button>
      </div>
    </div>)}
    <button className="ghost" onClick={() => setWorkloads(ws => [...ws, blank()])}>+ Add workload</button>

    <h2>Result</h2>
    <div className="card">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <div><small>Current / month</small><div className="big">{money(result.current)}</div></div>
        <div><small>Optimized / month</small><div className="big save">{money(result.optimized)}</div></div>
        <div><small>Saving / month</small><div className="big save">{money(result.saving)} ({result.savingPct.toFixed(1)}%)</div></div>
        <div><small>Saving / year</small><div className="big save">{money(result.annualSaving)}</div></div>
      </div>
      <p>{result.verdict}</p>
      <p><small>Annual: {money(result.annualCurrent)} current → {money(result.annualOptimized)} optimized.
      Committed-use modelled as a flat 20% — an assumption to verify with the provider, not a quote.</small></p>
      <small>Current</small><div className="bar"><i style={{ width: "100%" }} /></div>
      <small>Optimized</small><div className="bar opt"><i style={{ width: `${result.optimized / max * 100}%` }} /></div>
      <h3>Savings by lever</h3>
      {result.byLever.map(t => <div key={t.lever}>
        <small>{t.lever} — {money(t.saving)}/mo ({money(t.saving * 12)}/yr)</small>
        <div className="bar opt"><i style={{ width: `${result.byLever[0]?.saving ? t.saving / result.byLever[0].saving * 100 : 0}%` }} /></div>
      </div>)}
      <h3>Top recommendations</h3>
      <table><tbody>{result.top3.map((t, i) =>
        <tr key={t.lever}><td>{i + 1}. {t.lever}</td><td className="save">{money(t.saving)}/mo</td></tr>)}</tbody></table>
      <h3>Per workload</h3>
      <table><thead><tr><th>Workload</th><th>Current</th><th>Optimized</th><th>Saving</th></tr></thead>
        <tbody>{result.lines.map(l => <tr key={l.workload.id}><td>{l.workload.name}</td>
          <td>{money(l.current)}</td><td>{money(l.optimized)}</td><td className="save">{money(l.saving)}</td></tr>)}</tbody></table>
      <p><small>Prices are illustrative list prices — verify on official provider pricing pages before quoting. See PRICING_SOURCES.md in the repo.</small></p>
      <button onClick={share}>{copied ? "Share link copied ✓" : "Copy shareable report link"}</button>
    </div>

    <h2>Get the full audit</h2>
    <form className="card" onSubmit={submitLead}>
      <div className="grid">
        <label>Name<input value={lead.name} onChange={e => setLead({ ...lead, name: e.target.value })} required /></label>
        <label>Work email<input value={lead.email} onChange={e => setLead({ ...lead, email: e.target.value })} required /></label>
        <label>Company<input value={lead.company} onChange={e => setLead({ ...lead, company: e.target.value })} /></label>
      </div>
      <div className="row" style={{ marginTop: 12 }}><button type="submit">Request audit</button></div>
      {leadMsg && <p>{leadMsg}</p>}
    </form>
  </main>;
}
