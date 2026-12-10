import type { Metadata } from "next";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const display = Bricolage_Grotesque({ variable: "--font-display", subsets: ["latin"], weight: ["500", "700", "800"] });
const body = Geist({ variable: "--font-body", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Swipe Predictor — find the swipe before you film",
  description: "Predicts where viewers swipe away from a micro-drama script, before filming.",
};

const TICKER = ["PREDICT THE SWIPE", "HOOK IN 3 SECONDS", "KILL THE DEAD AIR", "END ON A CLIFFHANGER", "28 REAL HEATMAPS", "RULES + AI", "REWRITE THE WEAK BITS"];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <div className="overflow-hidden border-b-2 border-ink bg-lime text-[#0a0a0d]">
          <div className="marquee py-1.5 text-xs font-black tracking-widest" aria-hidden>
            {[0, 1].map((k) => <span key={k} className="flex">{TICKER.map((t) => <span key={t} className="px-5">{t} ✦</span>)}</span>)}
          </div>
        </div>
        <header className="sticky top-0 z-40 border-b-2 border-white/10 bg-[#0a0a0d]/85 backdrop-blur">
          <nav className="mx-auto max-w-6xl flex items-center gap-1 sm:gap-5 px-4 py-3 text-sm">
            <Link href="/" className="font-display text-xl font-extrabold tracking-tight mr-auto">
              swipe<span className="text-pink">.</span>predictor
            </Link>
            {[["/", "Analyze"], ["/rules", "Rules"], ["/proof", "Proof"], ["/library", "Library"], ["/about", "About"]].map(([h, l]) => (
              <Link key={h} href={h} className="rounded-lg px-2 py-1 font-semibold text-white/70 hover:text-[#0a0a0d] hover:bg-lime transition">{l}</Link>
            ))}
          </nav>
        </header>
        <div className="bg-yellow text-[#0a0a0d] text-xs font-bold text-center py-1.5 px-3 border-b-2 border-ink">
          ⚠ Scores are predictions, not real audience data for this script.
        </div>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>
        <footer className="text-center text-xs text-white/40 py-6">Mesa GTM Buildathon · Magicroll Quest 2 · Predictions, not real audience data.</footer>
      </body>
    </html>
  );
}
