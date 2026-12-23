import Link from "next/link";

export default function Logo({ light, href = "/" }) {
  return <Link href={href} className={`rc-logo${light ? " rc-logo-light" : ""}`} aria-label="RECLAIM home">
    <span className="rc-logo-mark">R</span> RECLAIM<span className="rc-logo-dot">.</span></Link>;
}
