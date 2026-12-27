import type { Metadata } from "next";
import { Inter, Libre_Baskerville, Source_Serif_4 } from "next/font/google";
import "katex/dist/katex.min.css";
import "./globals.css";
const sans = Inter({ subsets: ["latin"], variable: "--f-sans" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--f-serif" });
const display = Libre_Baskerville({ subsets: ["latin"], weight: ["400", "700"], variable: "--f-display" });
export const metadata: Metadata = { title: "ZERO AI (Alpha)", description: "Intelligence for Independent Minds." };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en" className={`${sans.variable} ${serif.variable} ${display.variable}`}><body>{children}</body></html>;
}
