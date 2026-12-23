"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import PublicTop from "../../components/PublicTop";
import { PLANS, price } from "../../lib/plans";

const FAQ = [
  ["Do I need a card for the free trial?", "No. You get 14 days with every feature. If you don't choose a plan, your workspace becomes read-only. Nothing is deleted."],
  ["How do I pay?", "We invoice monthly. You can pay by EFT or card. Prices are per workspace (one business or branch), not per person."],
  ["Can I cancel?", "Yes, any time. You keep read-only access to your records, and you can ask us for an export."],
  ["Is my data private?", "Each business has its own walled-off workspace. Staff only see what their role allows, and important changes are kept in a permanent history."],
  ["Do you work outside South Africa?", "Yes. Choose your currency when you set up, and prices are also available in US dollars."],
];

export default function Pricing() {
  const [cur, setCur] = useState("ZAR");
  useEffect(() => { document.title = "Pricing · RECLAIM"; try { if (!/Johannesburg|Africa/.test(Intl.DateTimeFormat().resolvedOptions().timeZone || "")) setCur("USD"); } catch { /* keep ZAR */ } }, []);
  return <div style={{ background: "#fff", minHeight: "100vh" }}>
    <PublicTop />
    <main style={{ maxWidth: 1120, margin: "0 auto", padding: "40px 22px 80px" }}>
      <div style={{ textAlign: "center", marginBottom: 34 }}><div className="rc-eyebrow">Pricing</div>
        <h1 style={{ fontSize: "clamp(30px,5vw,46px)", letterSpacing: "-1.2px", margin: "10px 0" }}>One recovered credit note can pay for a year.</h1>
        <p className="rc-muted" style={{ maxWidth: 600, margin: "0 auto 20px" }}>Simple monthly plans per workspace. Every plan starts with a 14-day free trial, with no card needed.</p>
        <div className="rc-seg" role="group" aria-label="Currency"><button className={cur === "ZAR" ? "on" : ""} onClick={() => setCur("ZAR")}>Rand (ZAR)</button><button className={cur === "USD" ? "on" : ""} onClick={() => setCur("USD")}>US dollar (USD)</button></div></div>
      <div className="rc-plans">{PLANS.map(p => <div key={p.id} className={`rc-plan${p.featured ? " featured" : ""}`}>
        <h3>{p.name}</h3><p className="rc-muted rc-small" style={{ margin: 0 }}>{p.blurb}</p>
        <div className="rc-price">{p.from ? <small>from </small> : null}{price(p, cur)}<small> / month</small></div><p className="rc-small rc-strong" style={{ margin: 0 }}>{p.users}</p>
        <ul>{p.features.map(f => <li key={f}><Check size={16} />{f}</li>)}</ul>
        <Link className={`rc-btn ${p.featured ? "rc-btn-primary" : "rc-btn-secondary"}`} href="/signup">Start free trial</Link></div>)}</div>
      <p className="rc-small rc-muted" style={{ textAlign: "center", marginTop: 18 }}>{cur === "ZAR" ? "Prices in South African rand." : "Prices in US dollars."} Any taxes that apply are shown on your invoice.</p>
      <section style={{ maxWidth: 760, margin: "56px auto 0" }}><h2 style={{ fontSize: 26, marginBottom: 14 }}>Questions</h2>
        {FAQ.map(([q, a]) => <details key={q} className="rc-card" style={{ padding: "16px 20px", marginBottom: 10 }}><summary className="rc-strong" style={{ cursor: "pointer" }}>{q}</summary><p className="rc-muted" style={{ marginBottom: 0 }}>{a}</p></details>)}</section>
    </main>
  </div>;
}
