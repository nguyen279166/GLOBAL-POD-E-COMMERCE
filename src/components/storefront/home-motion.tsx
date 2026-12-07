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
      const frames = scope.current?.querySelectorAll<HTMLElement>("[data-collection-image]") ?? [];
      for (const [index, frame] of Array.from(frames).entries()) {
        gsap.from(frame, {
          y: 22, opacity: 0.45, duration: 0.62, delay: (index % 3) * 0.075, ease: "power2.out",
          immediateRender: false, clearProps: "transform,opacity",
          scrollTrigger: { trigger: frame.parentElement, start: "top 91%", once: true },
        });
      }
    }, scope);

    return () => motion.revert();
  }, { scope });

  return <div ref={scope}>{children}</div>;
}
