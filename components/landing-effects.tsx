"use client";
import { useEffect } from "react";

export function LandingEffects() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".landing");
    if (!root) return;
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (reduceMotion) return;

    root.classList.add("landing-motion");
    const revealItems = Array.from(
      root.querySelectorAll<HTMLElement>("[data-reveal]"),
    );
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    const viewport = window.innerHeight || 800;
    for (const item of revealItems) {
      if (item.getBoundingClientRect().top < viewport * 0.92)
        item.classList.add("is-visible");
      else observer.observe(item);
    }

    const bar = root.querySelector<HTMLElement>(".landing-progress span");
    let frame = 0;
    const updateScroll = () => {
      frame = 0;
      const doc = document.documentElement;
      const scrollable = doc.scrollHeight - window.innerHeight;
      const progress =
        scrollable > 0
          ? Math.min(1, Math.max(0, window.scrollY / scrollable))
          : 0;
      if (bar) bar.style.transform = `scaleX(${progress.toFixed(4)})`;
      root.classList.toggle("is-scrolled", window.scrollY > 18);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(updateScroll);
    };
    updateScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    const productSection = root.querySelector<HTMLElement>(".product-section");
    const onPointerMove = (event: PointerEvent) => {
      const rect = productSection!.getBoundingClientRect();
      productSection!.style.setProperty(
        "--spot-x",
        `${event.clientX - rect.left}px`,
      );
      productSection!.style.setProperty(
        "--spot-y",
        `${event.clientY - rect.top}px`,
      );
    };
    productSection?.addEventListener("pointermove", onPointerMove);

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      productSection?.removeEventListener("pointermove", onPointerMove);
      if (frame) cancelAnimationFrame(frame);
      root.classList.remove("landing-motion", "is-scrolled");
    };
  }, []);

  return (
    <div className="landing-progress" aria-hidden="true">
      <span />
    </div>
  );
}
