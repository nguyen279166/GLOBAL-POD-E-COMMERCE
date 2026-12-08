"use client";

import { useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(useGSAP);

export function HomeMotion({ children }: { children: ReactNode }) {
  const scope = useRef<HTMLDivElement>(null);

  useGSAP(() => {
    gsap.registerPlugin(ScrollTrigger);
    const motion = gsap.matchMedia();

    motion.add("(prefers-reduced-motion: no-preference)", () => {
      const heroItems = scope.current?.querySelectorAll<HTMLElement>("[data-hero-reveal]") ?? [];
      if (heroItems.length > 0) {
        gsap.from(heroItems, {
          y: 18,
          opacity: 0,
          duration: 0.65,
          stagger: 0.09,
          ease: "power3.out",
          clearProps: "transform,opacity",
        });
      }

      const frames = scope.current?.querySelectorAll<HTMLElement>("[data-collection-image]") ?? [];
      for (const [index, frame] of Array.from(frames).entries()) {
        gsap.from(frame, {
          y: 26,
          opacity: 0.25,
          duration: 0.65,
          delay: (index % 3) * 0.08,
          ease: "power2.out",
          immediateRender: false,
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: frame.parentElement, start: "top 92%", once: true },
        });
      }

      const pillars = scope.current?.querySelectorAll<HTMLElement>("[data-pillar-reveal]") ?? [];
      if (pillars.length > 0) {
        gsap.from(pillars, {
          y: 20,
          opacity: 0.2,
          duration: 0.55,
          stagger: 0.1,
          ease: "power2.out",
          immediateRender: false,
          clearProps: "transform,opacity",
          scrollTrigger: { trigger: pillars[0].parentElement, start: "top 90%", once: true },
        });
      }
    }, scope);

    return () => motion.revert();
  }, { scope });

  return <div ref={scope}>{children}</div>;
}
