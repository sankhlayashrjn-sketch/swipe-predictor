"use client";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

const DEMO = [82, 90, 64, 41, 28, 35, 58, 71, 66, 48, 77, 93];
const hue = (v: number) => `hsl(${Math.round((v / 100) * 130)} 90% 55%)`;

export default function Hero() {
  const root = useRef<HTMLDivElement>(null);
  useGSAP(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
    tl.fromTo(".hero-char", { yPercent: 120, rotate: 8, opacity: 0 }, { yPercent: 0, rotate: 0, opacity: 1, stagger: 0.025, duration: 0.9 })
      .fromTo(".hero-sub", { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6 }, "-=0.5")
      .fromTo(".hero-sticker", { scale: 0, rotate: -30 }, { scale: 1, rotate: -3, ease: "back.out(2.5)", duration: 0.6 }, "-=0.4")
      .fromTo(".hero-phone", { y: 60, rotate: 6, opacity: 0 }, { y: 0, rotate: 0, opacity: 1, duration: 1 }, "-=0.9")
      .fromTo(".hero-bar", { scaleY: 0 }, { scaleY: 1, transformOrigin: "bottom", stagger: 0.05, duration: 0.5, ease: "back.out(2)" }, "-=0.6");
    gsap.fromTo(".hero-playhead", { left: "0%" }, { left: "100%", duration: 3.2, ease: "none", repeat: -1, delay: 1.6 });
    gsap.to(".hero-float", { y: -10, duration: 2, ease: "sine.inOut", yoyo: true, repeat: -1, stagger: 0.4 });
  }, { scope: root });

  const split = (s: string, cls = "") => s.split("").map((c, i) => (
    <span key={i} className="inline-block overflow-hidden align-bottom"><span className={`hero-char inline-block ${cls}`}>{c === " " ? " " : c}</span></span>
  ));

  return (
    <section ref={root} className="grid md:grid-cols-[1.4fr_1fr] gap-8 items-center">
      <div className="relative">
        <span className="hero-sticker sticker bg-pink -rotate-3 mb-4">pre-production x-ray</span>
        <h1 className="font-display font-extrabold tracking-tight leading-[0.95] text-5xl sm:text-7xl">
          <span className="block">{split("Find the")}</span>
          <span className="block">{split("swipe", "glow-text")}{split(" before")}</span>
          <span className="block">{split("you film.")}</span>
        </h1>
        <p className="hero-sub mt-5 max-w-lg text-white/70 text-base">
          Paste a micro-drama script. We map every ~5 seconds, flag where thumbs will swipe, explain why with a rules engine + AI, and rewrite the weak bits — before a single take.
        </p>
        <div className="hero-sub mt-5 flex flex-wrap gap-2 text-xs">
          <span className="sticker bg-lime rotate-1">10 code rules</span>
          <span className="sticker bg-yellow -rotate-1">28 real heatmaps</span>
          <span className="sticker bg-blue text-white rotate-2">click a zone → fix it</span>
        </div>
      </div>
      <div className="hero-phone relative mx-auto w-60">
        <div className="hero-float absolute -left-10 top-10 z-10 sticker bg-lime -rotate-6">hook 94</div>
        <div className="hero-float absolute -right-8 top-40 z-10 sticker bg-pink rotate-6">swipe zone!</div>
        <div className="rounded-[2.2rem] border-2 border-ink bg-[#121218] p-3" style={{ boxShadow: "8px 8px 0 0 var(--pink)" }}>
          <div className="rounded-[1.6rem] bg-black aspect-[9/16] p-4 flex flex-col justify-end gap-3 overflow-hidden">
            <div className="text-[10px] font-mono text-white/50">EP 07 · 1:32</div>
            <div className="font-display text-lg font-bold leading-tight">&quot;You stole two crore — and thought nobody would notice?&quot;</div>
            <div className="relative flex h-14 items-end gap-[3px]">
              {DEMO.map((v, i) => <div key={i} className="hero-bar flex-1 rounded-sm" style={{ height: `${v}%`, background: hue(v) }} />)}
              <div className="hero-playhead absolute top-0 bottom-0 left-0 w-[2px] bg-white shadow-[0_0_10px_white]" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
