import Link from "next/link";
import Logo from "./Logo";
export default function PublicTop() {
  return <header className="rc-public-top"><Logo /><nav><Link className="rc-btn rc-btn-ghost" href="/pricing">Pricing</Link><Link className="rc-btn rc-btn-ghost" href="/demo">Demo</Link>
    <Link className="rc-btn rc-btn-secondary" href="/login">Sign in</Link><Link className="rc-btn rc-btn-primary" href="/signup">Start free trial</Link></nav></header>;
}
