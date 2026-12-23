import Logo from "./Logo";
import { CheckCircle2 } from "lucide-react";

export default function AuthLayout({ children }) {
  return <div className="rc-auth">
    <div className="rc-auth-side">
      <Logo light />
      <div>
        <h2>Stop losing money to small mistakes.</h2>
        <p>Wrong deliveries, missing credit notes, stock that disappears. RECLAIM keeps every problem owned, followed up and measured until the money is back.</p>
        <ul>
          <li><CheckCircle2 size={18} /> Each business has its own private, secure workspace</li>
          <li><CheckCircle2 size={18} /> Staff, managers and admins see only what they should</li>
          <li><CheckCircle2 size={18} /> 14-day free trial. No card needed to start</li>
        </ul>
      </div>
      <small>© {new Date().getFullYear()} RECLAIM · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a></small>
    </div>
    <div className="rc-auth-main"><div className="rc-auth-card">{children}</div></div>
  </div>;
}
