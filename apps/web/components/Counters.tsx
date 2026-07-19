"use client";

import { useEffect, useRef } from "react";

interface Stat {
  count: number;
  decimals?: number;
  suffix?: string;
  label: string;
}

const STATS: Stat[] = [
  { count: 248000, suffix: "+", label: "Milestones normalized" },
  { count: 640, suffix: "+", label: "Ports & terminals" },
  { count: 40, suffix: "+", label: "Carriers reconciled" },
  { count: 99.5, decimals: 1, suffix: "%", label: "Webhook uptime SLA" },
];

function fmt(n: number, dec: number) {
  return dec > 0 ? n.toFixed(dec) : Math.round(n).toLocaleString("en-US");
}

export default function Counters() {
  const ref = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const nums = root.querySelectorAll<HTMLElement>(".stat__num");

    const setFinal = () =>
      nums.forEach((el) => {
        el.textContent = fmt(Number(el.dataset.count), Number(el.dataset.decimals || 0)) + (el.dataset.suffix || "");
      });

    if (reduce) {
      setFinal();
      return;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((en) => {
          if (!en.isIntersecting) return;
          const el = en.target as HTMLElement;
          io.unobserve(el);
          const end = Number(el.dataset.count);
          const dec = Number(el.dataset.decimals || 0);
          const suf = el.dataset.suffix || "";
          const start = performance.now();
          const dur = 1600;
          const tick = (t: number) => {
            const p = Math.min((t - start) / dur, 1);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = fmt(end * eased, dec) + suf;
            if (p < 1) requestAnimationFrame(tick);
            else el.textContent = fmt(end, dec) + suf;
          };
          requestAnimationFrame(tick);
        });
      },
      { threshold: 0.4 },
    );
    nums.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <ul className="stats" ref={ref}>
      {STATS.map((s) => (
        <li key={s.label} className="reveal">
          <span
            className="stat__num"
            data-count={s.count}
            data-decimals={s.decimals ?? 0}
            data-suffix={s.suffix ?? ""}
          >
            0
          </span>
          <span className="stat__label">{s.label}</span>
        </li>
      ))}
    </ul>
  );
}
