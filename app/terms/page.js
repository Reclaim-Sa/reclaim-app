import PublicTop from "../../components/PublicTop";
import { LEGAL_NAME, CONTACT, UPDATED } from "../../lib/legal";
export const metadata = { title: "Terms of Service · RECLAIM" };
export default function Terms() {
  return <div style={{ background: "#fff", minHeight: "100vh" }}><PublicTop /><article className="rc-legal">
    <div className="rc-eyebrow">Legal</div><h1>Terms of Service</h1><p className="rc-muted">Last updated {UPDATED}</p>
    <p>These terms apply when a business ("you") uses RECLAIM, provided by {LEGAL_NAME} ("we"). By creating an account you agree to them on behalf of your business.</p>
    <h2>1. The service</h2><p>RECLAIM helps you record and follow up stock problems, supplier and courier issues, tasks and recovery of losses. Figures in RECLAIM are based on what your team enters; RECLAIM does not guarantee that any amount will be recovered.</p>
    <h2>2. Accounts</h2><p>Each person needs their own account. Keep your password private. You are responsible for who you invite and the roles you give them.</p>
    <h2>3. Free trial and plans</h2><p>New workspaces get a 14-day free trial. After that, a paid plan is needed to keep adding or changing records; without one, the workspace becomes read-only. Plans are billed monthly in advance. Prices may change with 30 days' notice.</p>
    <h2>4. Cancelling</h2><p>You may cancel at any time; your plan runs until the end of the paid month. Payments already made are not refunded unless the law requires it. After cancelling you keep read-only access, and you can ask for an export of your records.</p>
    <h2>5. Your data</h2><p>Your business owns the records it enters. We use them only to provide the service, as described in our Privacy Notice. Don't enter information you aren't allowed to share, or sensitive personal information such as health records.</p>
    <h2>6. Acceptable use</h2><p>Don't misuse the service: no attempts to access other businesses' data, overload the service, or use it for anything unlawful. We may suspend accounts that do.</p>
    <h2>7. Availability</h2><p>We work to keep RECLAIM available and secure, but it may sometimes be unavailable for maintenance or reasons beyond our control. Keep your own copies of anything critical.</p>
    <h2>8. Liability</h2><p>To the extent the law allows, we are not liable for indirect losses, lost profits or lost data, and our total liability is limited to the fees you paid in the 12 months before the claim. Nothing in these terms limits rights you have under consumer protection law that cannot be excluded.</p>
    <h2>9. Changes</h2><p>We may update these terms. We'll tell account owners about important changes before they apply.</p>
    <h2>10. Law</h2><p>These terms are governed by the laws of South Africa.</p>
    <h2>Contact</h2><p>{CONTACT ? <a className="rc-link" href={`mailto:${CONTACT}`}>{CONTACT}</a> : "See the contact details on our website."}</p>
  </article></div>;
}
