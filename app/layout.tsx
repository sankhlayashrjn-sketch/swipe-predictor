import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Swipe Predictor — find the swipe before you film",
  description: "Predicts where viewers swipe away from a micro-drama script, before filming.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col font-sans">
        <div className="bg-amber-500/15 border-b border-amber-500/30 text-amber-200 text-xs text-center py-1.5 px-3">
          Scores are predictions, not real audience data for this script.
        </div>
        <header className="border-b border-white/10">
          <nav className="mx-auto max-w-6xl flex items-center gap-6 px-4 py-3 text-sm">
            <Link href="/" className="font-semibold text-base">Swipe<span className="text-fuchsia-400">Predictor</span></Link>
            <Link href="/" className="text-white/70 hover:text-white">Analyze</Link>
            <Link href="/proof" className="text-white/70 hover:text-white">Proof</Link>
            <Link href="/library" className="text-white/70 hover:text-white">Library</Link>
            <Link href="/about" className="text-white/70 hover:text-white">About</Link>
          </nav>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
        <footer className="text-center text-xs text-white/40 py-4">Mesa GTM Buildathon · Magicroll Quest 2 · Predictions, not real audience data.</footer>
      </body>
    </html>
  );
}
