// Launch prices. Change here and they update on the pricing page and in Settings.
export const PLANS = [
  { id: "starter", name: "Starter", zar: 349, usd: 19, users: "Up to 5 team members", blurb: "For a single practice, shop or workshop.",
    features: ["1 location", "Recovery cases with full history", "Stock, purchase orders and stock takes", "Courier issues and team tasks", "In-app notifications", "CSV import and export"] },
  { id: "business", name: "Business", zar: 749, usd: 39, users: "Up to 15 team members", blurb: "For busier teams with several departments.", featured: true,
    features: ["Everything in Starter", "Up to 15 team members", "Priority email support", "Help setting up your stock list", "Monthly recovery summary"] },
  { id: "multi_branch", name: "Multi-branch", zar: 1499, usd: 79, from: true, users: "Unlimited team members", blurb: "For groups with more than one branch.",
    features: ["Everything in Business", "Several workspaces (one per branch)", "Unlimited team members", "Onboarding call for your managers", "Custom invoicing"] },
];
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_RECLAIM_CONTACT_EMAIL || "";
export function price(p, cur) { return cur === "USD" ? `$${p.usd}` : `R${p.zar.toLocaleString("en-ZA")}`; }
