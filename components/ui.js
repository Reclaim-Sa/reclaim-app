"use client";
import { useEffect } from "react";
import { X, AlertCircle, CheckCircle2, Info, Loader2 } from "lucide-react";

export function Button({ variant = "primary", size, className = "", busy, children, ...p }) {
  return <button className={`rc-btn rc-btn-${variant}${size ? " rc-btn-" + size : ""} ${className}`} disabled={busy || p.disabled} {...p}>
    {busy && <Loader2 size={16} className="rc-spin" aria-hidden />}{children}</button>;
}
export function PageHeader({ eyebrow, title, text, actions }) {
  return <div className="rc-page-head"><div>{eyebrow && <div className="rc-eyebrow">{eyebrow}</div>}<h1>{title}</h1>{text && <p>{text}</p>}</div>
    {actions && <div className="rc-page-actions">{actions}</div>}</div>;
}
export function Card({ title, text, actions, children, className = "" }) {
  return <section className={`rc-card ${className}`}>{(title || actions) && <div className="rc-card-head"><div>{title && <h2>{title}</h2>}{text && <p>{text}</p>}</div>{actions}</div>}{children}</section>;
}
export function Field({ label, hint, children, wide }) {
  return <label className={`rc-field${wide ? " rc-field-wide" : ""}`}><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}
export function Badge({ tone = "grey", children }) { return <span className={`rc-badge rc-badge-${tone}`}>{children}</span>; }
export function Notice({ type = "info", children, onClose }) {
  if (!children) return null;
  const Icon = type === "error" ? AlertCircle : type === "success" ? CheckCircle2 : Info;
  return <div className={`rc-notice rc-notice-${type}`} role={type === "error" ? "alert" : "status"}><Icon size={18} aria-hidden /><div>{children}</div>
    {onClose && <button type="button" aria-label="Dismiss" onClick={onClose}><X size={16} /></button>}</div>;
}
export function Empty({ icon: Icon, title, text, action }) {
  return <div className="rc-empty">{Icon && <span className="rc-empty-icon"><Icon size={22} /></span>}<h3>{title}</h3>{text && <p>{text}</p>}{action}</div>;
}
export function Stat({ label, value, note, icon: Icon, tone = "blue" }) {
  return <div className="rc-stat"><div className="rc-stat-top"><span>{label}</span>{Icon && <i className={`rc-stat-icon rc-tone-${tone}`}><Icon size={18} /></i>}</div><strong>{value}</strong>{note && <small>{note}</small>}</div>;
}
export function Modal({ open, title, onClose, children, wide }) {
  useEffect(() => {
    if (!open) return;
    const k = e => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k); document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [open, onClose]);
  if (!open) return null;
  return <div className="rc-overlay" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`rc-modal${wide ? " rc-modal-wide" : ""}`} role="dialog" aria-modal="true" aria-label={title}>
      <div className="rc-modal-head"><h2>{title}</h2><button type="button" className="rc-icon-btn" aria-label="Close" onClick={onClose}><X size={18} /></button></div>
      {children}</div></div>;
}
export function Loading({ text = "Loading…" }) { return <div className="rc-loading"><Loader2 size={20} className="rc-spin" aria-hidden /> {text}</div>; }
export function Tabs({ value, onChange, options }) {
  return <div className="rc-tabs" role="tablist">{options.map(([v, l, n]) => <button key={v} role="tab" aria-selected={value === v} className={value === v ? "on" : ""} onClick={() => onChange(v)}>{l}{n !== undefined && <em>{n}</em>}</button>)}</div>;
}

export const STATUS_TONE = { open: "blue", assigned: "purple", investigating: "amber", waiting_supplier: "amber", resolved: "green", closed: "grey",
  in_progress: "amber", completed: "green", pending: "amber", approved: "green", rejected: "red", ordered: "blue", part_received: "amber", received: "green", cancelled: "grey" };
export const PRIORITY_TONE = { high: "red", medium: "amber", low: "grey" };
