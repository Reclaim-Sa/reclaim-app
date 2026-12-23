import "./globals.css";
import Providers from "../components/Providers";

export const metadata = {
  title: "RECLAIM · Stop losing money to stock, supplier and delivery mistakes",
  description: "RECLAIM helps businesses track stock problems, supplier mistakes, courier issues and follow-ups, and measure the money they actually recover.",
  metadataBase: new URL("https://reclaim-app-beta.vercel.app"),
  openGraph: { title: "RECLAIM", description: "Less chasing. More control. Track operational losses and what you recover.", type: "website" },
};
export const viewport = { width: "device-width", initialScale: 1, themeColor: "#101e36" };

export default function RootLayout({ children }) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
