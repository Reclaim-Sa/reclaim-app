import PublicTop from "../../components/PublicTop";
import { LEGAL_NAME, CONTACT, UPDATED } from "../../lib/legal";
export const metadata = { title: "Privacy Notice · RECLAIM" };
export default function Privacy() {
  const contact = CONTACT ? <a className="rc-link" href={`mailto:${CONTACT}`}>{CONTACT}</a> : "the contact details on our website";
  return <div style={{ background: "#fff", minHeight: "100vh" }}><PublicTop /><article className="rc-legal">
    <div className="rc-eyebrow">Legal</div><h1>Privacy Notice</h1><p className="rc-muted">Last updated {UPDATED}</p>
    <p>This notice explains how {LEGAL_NAME} ("we") handles personal information when you use RECLAIM. We follow the Protection of Personal Information Act, 2013 (POPIA) in South Africa and, for users in the UK and European Economic Area, the UK GDPR and EU GDPR.</p>
    <h2>Two kinds of information</h2>
    <p><strong>Account information</strong>: your name, email address and sign-in details. For this, we decide how it is used.</p>
    <p><strong>Business records</strong>: the stock, cases, tasks, suppliers and notes your business enters. Your business decides what goes in and who can see it. We process these records only to provide RECLAIM to your business.</p>
    <h2>What we collect</h2>
    <ul><li>Name, email address and password (passwords are stored only in protected, scrambled form by our authentication provider).</li>
      <li>The workspace you belong to and your role.</li><li>Records you or your team create, with who made each change and when.</li>
      <li>Basic technical information needed to keep the service secure and working, such as error logs.</li></ul>
    <p>Please don't enter patients' or customers' health or other sensitive personal information into RECLAIM. It is designed for stock, supplier and operational records.</p>
    <h2>Why we use it</h2>
    <ul><li>To provide your account and your business's workspace (performing our contract with you).</li><li>To keep the service secure, prevent misuse and fix problems (our legitimate interests).</li>
      <li>To send service messages such as sign-in, password reset and important changes. We don't sell personal information, and we don't send marketing without your consent.</li></ul>
    <h2>Who we share it with</h2>
    <p>We use trusted service providers to run RECLAIM: hosting (Vercel) and database and authentication (Supabase). Their servers may be outside South Africa. We only use providers that protect information to standards comparable to POPIA and the GDPR. We share information if the law requires it.</p>
    <h2>How long we keep it</h2>
    <p>We keep your account while it is active. Business records are kept while the workspace exists. If a workspace is closed, we delete or anonymise its records within 90 days, unless the law requires us to keep them longer.</p>
    <h2>Security</h2>
    <p>Each business has a separate workspace, protected by database rules that stop other businesses from seeing its records. Access within a workspace depends on each person's role. Information is encrypted in transit.</p>
    <h2>Your rights</h2>
    <p>You can ask to see, correct or delete your personal information, object to how it is used, or ask for a copy. If your business administers your account, we may pass the request to them. In South Africa you can complain to the Information Regulator (inforegulator.org.za); in the UK, to the ICO; in the EEA, to your local data protection authority.</p>
    <h2>Contact</h2><p>Questions or requests: {contact}.</p>
  </article></div>;
}
