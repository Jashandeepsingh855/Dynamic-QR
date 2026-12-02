"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * Provides a single synchronized GSAP + Lenis animation loop across routes.
 * Honors `prefers-reduced-motion: reduce` via `gsap.matchMedia()` and leaves
 * modals/drawers (`[data-lenis-prevent]`, `[role="dialog"]`) on native scroll.
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add(
      {
        reduced: "(prefers-reduced-motion: reduce)",
        standard: "(prefers-reduced-motion: no-preference)",
      },
      (context) => {
        if (context.conditions?.reduced) {
          ScrollTrigger.refresh();
          return;
        }

        const lenis = new Lenis({
          lerp: 0.14,
          smoothWheel: true,
          autoResize: true,
          prevent: (node) =>
            Boolean(node.closest("[data-lenis-prevent], [role='dialog']")),
        });

        const handleScroll = () => ScrollTrigger.update();
        lenis.on("scroll", handleScroll);

        const tick = (time: number) => {
          lenis.raf(time * 1000);
        };

        gsap.ticker.add(tick);
        gsap.ticker.lagSmoothing(0);

        const observer = new ResizeObserver(() => {
          lenis.resize();
          ScrollTrigger.refresh();
        });
        observer.observe(document.body);

        const rafId = requestAnimationFrame(() => {
          ScrollTrigger.refresh();
        });

        return () => {
          cancelAnimationFrame(rafId);
          observer.disconnect();
          lenis.off("scroll", handleScroll);
          gsap.ticker.remove(tick);
          lenis.destroy();
        };
      }
    );

    return () => mm.revert();
  }, [pathname]);

  return <>{children}</>;
}
