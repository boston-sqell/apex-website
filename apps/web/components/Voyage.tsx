"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Lenis from "lenis";
import { VOYAGE_STATIONS } from "@/lib/voyage";
import Nav from "./Nav";
import VoyageStage from "./VoyageStage";
import VoyageRail from "./VoyageRail";

type SceneState = {
  activeScene: number;
  opacities: [number, number, number];
  progresses: [number, number, number];
};

const INITIAL_SCENE: SceneState = {
  activeScene: 0,
  opacities: [1, 0, 0],
  progresses: [0, 0, 0],
};

const clamp = (value: number) => Math.min(1, Math.max(0, value));

function smoothstep(start: number, end: number, value: number) {
  const x = clamp((value - start) / Math.max(1, end - start));
  return x * x * (3 - 2 * x);
}

/**
 * Client orchestrator for the scroll voyage. One measured timeline now drives
 * navigation, scene blending, and camera progress so every layer changes at
 * the same narrative boundary.
 */
export default function Voyage({ children }: { children: ReactNode }) {
  const [active, setActive] = useState(0);
  const [scene, setScene] = useState<SceneState>(INITIAL_SCENE);
  const [progress, setProgress] = useState(0);
  const [solid, setSolid] = useState(false);
  const [reducedMotion, setReducedMotion] = useState<boolean | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const desktopPointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
    const syncPreference = () => {
      // The desktop experience is intentionally always cinematic. Reduced motion
      // remains available for touch/coarse-pointer devices where scrubbed video is
      // also the most likely to strain the decoder.
      setReducedMotion(reducedMotionQuery.matches && !desktopPointerQuery.matches);
    };
    syncPreference();
    reducedMotionQuery.addEventListener("change", syncPreference);
    desktopPointerQuery.addEventListener("change", syncPreference);
    return () => {
      reducedMotionQuery.removeEventListener("change", syncPreference);
      desktopPointerQuery.removeEventListener("change", syncPreference);
    };
  }, []);

  useEffect(() => {
    if (reducedMotion === null) return;

    document.documentElement.classList.toggle("motion-full", !reducedMotion);
    document.documentElement.classList.toggle("motion-reduced", reducedMotion);

    if (!reducedMotion) {
      const lenis = new Lenis({ lerp: 0.09 });
      lenisRef.current = lenis;
      document.documentElement.classList.add("lenis");
    }

    const sections = VOYAGE_STATIONS.map(({ id }) => document.getElementById(id));
    const coarsePointer = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    let laidOutWidth = window.innerWidth;
    let laidOutHeight = window.innerHeight;

    const onScroll = () => {
      const y = window.scrollY;
      const vh = laidOutHeight;
      const docH = document.documentElement.scrollHeight - vh;
      setProgress(docH > 0 ? y / docH : 0);
      setSolid(y > 40);

      const mid = y + vh * 0.5;
      let idx = 0;
      sections.forEach((section, index) => {
        if (section && section.offsetTop <= mid) idx = index;
      });
      setActive(idx);

      const aboutBoundary = (sections[1]?.offsetTop ?? vh * 2.4) - vh * 0.5;
      const contactBoundary = (sections[3]?.offsetTop ?? vh * 6.2) - vh * 0.5;
      const arrivalEnd = sections[4]?.offsetTop ?? document.documentElement.scrollHeight - vh;
      const fadeWidth = Math.max(120, vh * 0.22);
      const toOcean = smoothstep(aboutBoundary - fadeWidth, aboutBoundary + fadeWidth, y);
      const toArrival = smoothstep(contactBoundary - fadeWidth, contactBoundary + fadeWidth, y);

      let opacities: [number, number, number] = [1 - toOcean, toOcean * (1 - toArrival), toArrival];
      if (reducedMotion) {
        const staticScene = y >= contactBoundary ? 2 : y >= aboutBoundary ? 1 : 0;
        opacities = [
          staticScene === 0 ? 1 : 0,
          staticScene === 1 ? 1 : 0,
          staticScene === 2 ? 1 : 0,
        ];
      }

      const progresses: [number, number, number] = [
        clamp(y / Math.max(1, aboutBoundary)),
        clamp((y - aboutBoundary) / Math.max(1, contactBoundary - aboutBoundary)),
        clamp((y - contactBoundary) / Math.max(1, arrivalEnd - contactBoundary)),
      ];
      const activeScene = opacities.indexOf(Math.max(...opacities));
      setScene({ activeScene, opacities, progresses });
    };

    let scrollRaf = 0;
    const scheduleScroll = () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        onScroll();
      });
    };

    let lenisRaf = 0;
    const runLenis = (time: number) => {
      lenisRaf = 0;
      const lenis = lenisRef.current;
      if (!lenis || document.hidden) return;
      lenis.raf(time);
      if (lenis.isScrolling) lenisRaf = requestAnimationFrame(runLenis);
    };
    const startLenis = () => {
      if (!lenisRaf && !document.hidden) lenisRaf = requestAnimationFrame(runLenis);
    };

    const detachLenisScroll = lenisRef.current?.on("scroll", scheduleScroll);
    const detachVirtualScroll = lenisRef.current?.on("virtual-scroll", startLenis);
    const onResize = () => {
      const nextWidth = window.innerWidth;
      if (coarsePointer && nextWidth === laidOutWidth) return;
      laidOutWidth = nextWidth;
      laidOutHeight = window.innerHeight;
      lenisRef.current?.resize();
      scheduleScroll();
    };
    const onOrientationChange = () => {
      laidOutWidth = window.innerWidth;
      laidOutHeight = window.innerHeight;
      lenisRef.current?.resize();
      scheduleScroll();
    };
    const onVisibilityChange = () => {
      if (document.hidden) {
        cancelAnimationFrame(lenisRaf);
        lenisRaf = 0;
      } else if (lenisRef.current?.isScrolling) {
        startLenis();
      }
    };

    window.addEventListener("scroll", scheduleScroll, { passive: true });
    window.addEventListener("resize", onResize);
    window.addEventListener("orientationchange", onOrientationChange);
    document.addEventListener("visibilitychange", onVisibilityChange);
    onScroll();

    let revealObserver: IntersectionObserver | null = null;
    if (reducedMotion) {
      document.querySelectorAll<HTMLElement>(".reveal").forEach((element) => element.classList.add("is-in"));
    } else {
      revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            entry.target.querySelectorAll<HTMLElement>(".reveal").forEach((element, order) => {
              element.style.setProperty("--reveal-order", String(Math.min(order, 6)));
              element.classList.add("is-in");
            });
            revealObserver?.unobserve(entry.target);
          });
        },
        { threshold: 0.08, rootMargin: "0px 0px -14% 0px" },
      );
      sections.forEach((section) => section && revealObserver?.observe(section));
    }

    const resizeObserver = new ResizeObserver(scheduleScroll);
    sections.forEach((section) => section && resizeObserver.observe(section));

    const handleAnchor = (event: MouseEvent) => {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      const hash = link?.hash;
      if (!hash || hash === "#") return;
      const target = document.querySelector<HTMLElement>(hash);
      if (!target) return;

      event.preventDefault();
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, { duration: 1.25 });
        startLenis();
      } else {
        target.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth" });
      }
      history.replaceState(null, "", hash);

      if (event.detail === 0) {
        const focusTarget = target.matches("[tabindex]")
          ? target
          : target.querySelector<HTMLElement>("h1, h2, [tabindex]");
        window.setTimeout(() => focusTarget?.focus({ preventScroll: true }), reducedMotion ? 0 : 700);
      }
    };
    document.addEventListener("click", handleAnchor);

    return () => {
      window.removeEventListener("scroll", scheduleScroll);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onOrientationChange);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      document.removeEventListener("click", handleAnchor);
      cancelAnimationFrame(scrollRaf);
      cancelAnimationFrame(lenisRaf);
      detachLenisScroll?.();
      detachVirtualScroll?.();
      revealObserver?.disconnect();
      resizeObserver.disconnect();
      lenisRef.current?.destroy();
      lenisRef.current = null;
      document.documentElement.classList.remove("lenis", "motion-full", "motion-reduced");
    };
  }, [reducedMotion]);

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <VoyageRail active={active} progress={progress} />
      <VoyageStage {...scene} reducedMotion={reducedMotion !== false} />
      <Nav active={active} solid={solid} />
      <main className="stations" id="main-content" tabIndex={-1}>
        {children}
      </main>
      <footer className="foot">
        <div className="wrap foot__inner">
          <span>© {new Date().getFullYear()} Apex Logistics</span>
          <span className="foot__tag">
            WE MOVE. <b>YOU GROW.</b>
          </span>
        </div>
      </footer>
    </>
  );
}
