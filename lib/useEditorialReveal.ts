"use client";

import { useEffect, type RefObject } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(ScrollTrigger, useGSAP);

/**
 * Applies GPU-composited GSAP hero/section entrances, desktop subtle scroll
 * depth on `[data-spotlight-panel]`, and automatic cleanup via `useGSAP`.
 * Strictly scales via `gsap.matchMedia()` and honors `prefers-reduced-motion`.
 * Starting opacities remain readable (>= 0.8) so no UI element ever stalls hidden.
 */
export function useEditorialReveal(
  containerRef: RefObject<HTMLElement | null>,
  refreshKey?: string | number | boolean
) {
  useGSAP(
    () => {
      const root = containerRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();

      mm.add(
        {
          reduced: "(prefers-reduced-motion: reduce)",
          desktop: "(min-width: 1024px) and (prefers-reduced-motion: no-preference)",
          mobile: "(max-width: 1023px) and (prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const heroItems = root.querySelectorAll<HTMLElement>("[data-reveal-hero]");
          const scrollSections =
            root.querySelectorAll<HTMLElement>("[data-reveal-section]");
          const spotlightPanels =
            root.querySelectorAll<HTMLElement>("[data-spotlight-panel]");

          if (context.conditions?.reduced) {
            gsap.set([...heroItems, ...scrollSections, ...spotlightPanels], {
              clearProps: "all",
              opacity: 1,
              y: 0,
            });
            return;
          }

          const isDesktop = Boolean(context.conditions?.desktop);

          if (heroItems.length > 0) {
            gsap.fromTo(
              heroItems,
              { y: isDesktop ? 12 : 8, opacity: 0.82 },
              {
                y: 0,
                opacity: 1,
                duration: isDesktop ? 0.42 : 0.32,
                stagger: 0.045,
                ease: "power2.out",
                clearProps: "transform,opacity",
              }
            );
          }

          scrollSections.forEach((el) => {
            gsap.fromTo(
              el,
              { y: isDesktop ? 14 : 8, opacity: 0.86 },
              {
                y: 0,
                opacity: 1,
                duration: isDesktop ? 0.42 : 0.32,
                ease: "power2.out",
                clearProps: "transform,opacity",
                scrollTrigger: {
                  trigger: el,
                  start: "top 95%",
                  once: true,
                },
              }
            );
          });

          if (isDesktop && spotlightPanels.length > 0) {
            spotlightPanels.forEach((panel) => {
              gsap.fromTo(
                panel,
                { y: 0 },
                {
                  y: -10,
                  ease: "none",
                  scrollTrigger: {
                    trigger: panel,
                    start: "top 80%",
                    end: "bottom top",
                    scrub: 0.65,
                  },
                }
              );
            });
          }
        }
      );

      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [] }
  );

  useEffect(() => {
    if (refreshKey === undefined) return;
    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });
    return () => cancelAnimationFrame(rafId);
  }, [refreshKey]);
}
