"use client";

import { useEffect, useRef } from "react";
import { prefersReducedMotion } from "@/lib/motion/principles";

interface LiquidDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  maxRadius: number;
  life: number;
  decay: number;
  tone: "gold" | "seal" | "pearl" | "jade";
  shimmerPhase: number;
}

interface LiquidRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

const INTERACTIVE_SELECTOR =
  "a, button, input, select, textarea, label, [role='button'], .plate-row, .motion-card, .word-kinetic, .flip-3d-card";

export function LiquidCursorField() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lensRef = useRef<HTMLDivElement | null>(null);
  const dotRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion()) return;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

    const canvas = canvasRef.current;
    const lens = lensRef.current;
    const dot = dotRef.current;
    if (!canvas || !lens || !dot) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    let mouseX = -200;
    let mouseY = -200;
    let lastX = -200;
    let lastY = -200;
    let lensX = -200;
    let lensY = -200;
    let lensVx = 0;
    let lensVy = 0;
    let speedSmooth = 0;
    let active = false;
    let visible = false;
    let rafId = 0;

    const droplets: LiquidDroplet[] = [];
    const ripples: LiquidRipple[] = [];

    const spawnWake = (x: number, y: number, dx: number, dy: number, speed: number) => {
      const count = Math.min(4, Math.max(1, Math.floor(speed / 9)));
      for (let i = 0; i < count; i += 1) {
        if (droplets.length >= 90) droplets.shift();
        const angle = Math.atan2(dy, dx) + (Math.random() - 0.5) * 1.4;
        const spread = 8 + Math.random() * 18;
        const toneRoll = Math.random();
        const tone: LiquidDroplet["tone"] = toneRoll > 0.88 ? "jade" : toneRoll > 0.66 ? "seal" : toneRoll > 0.32 ? "gold" : "pearl";

        droplets.push({
          x: x - Math.cos(angle) * (Math.random() * 10) + (Math.random() - 0.5) * spread,
          y: y - Math.sin(angle) * (Math.random() * 10) + (Math.random() - 0.5) * spread,
          vx: dx * 0.045 + (Math.random() - 0.5) * 0.7,
          vy: dy * 0.045 + (Math.random() - 0.5) * 0.7 - 0.15,
          radius: 1.4 + Math.random() * 2.2,
          maxRadius: 5.5 + Math.random() * 9.5,
          life: 1,
          decay: 0.017 + Math.random() * 0.015,
          tone,
          shimmerPhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const onMove = (event: PointerEvent) => {
      mouseX = event.clientX;
      mouseY = event.clientY;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0)`;

      if (!visible) {
        visible = true;
        lensX = mouseX;
        lensY = mouseY;
        lastX = mouseX;
        lastY = mouseY;
        lens.classList.add("is-visible");
        dot.classList.add("is-visible");
      }

      const dx = mouseX - lastX;
      const dy = mouseY - lastY;
      const dist = Math.hypot(dx, dy);
      if (dist > 3.5) {
        spawnWake(mouseX, mouseY, dx, dy, dist);
        lastX = mouseX;
        lastY = mouseY;
      }

      const target =
        event.target instanceof Element ? event.target.closest(INTERACTIVE_SELECTOR) : null;
      const isNowActive = Boolean(target);
      if (isNowActive !== active) {
        active = isNowActive;
        lens.classList.toggle("is-active", active);
      }
    };

    const onDown = (event: PointerEvent) => {
      lens.classList.add("is-pressed");
      ripples.push({
        x: event.clientX,
        y: event.clientY,
        radius: 10,
        maxRadius: 118,
        alpha: 0.58,
      });
      // Soft radial shimmer splash around the click
      for (let i = 0; i < 10; i += 1) {
        const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.25;
        const v = 1.4 + Math.random() * 2.2;
        droplets.push({
          x: event.clientX,
          y: event.clientY,
          vx: Math.cos(a) * v,
          vy: Math.sin(a) * v,
          radius: 1.8 + Math.random() * 2,
          maxRadius: 8 + Math.random() * 7,
          life: 1,
          decay: 0.022 + Math.random() * 0.012,
          tone: i % 3 === 0 ? "jade" : i % 2 === 0 ? "seal" : "gold",
          shimmerPhase: Math.random() * Math.PI * 2,
        });
      }
    };

    const onUp = () => {
      lens.classList.remove("is-pressed");
    };

    const onLeave = () => {
      visible = false;
      lens.classList.remove("is-visible");
      dot.classList.remove("is-visible");
    };

    const draw = (now: number) => {
      rafId = window.requestAnimationFrame(draw);
      if (document.hidden) return;

      ctx.clearRect(0, 0, width, height);

      // Spring-physics liquid lens tracking (squash & stretch along travel velocity)
      const stiffness = 0.14;
      const damping = 0.72;
      lensVx = (lensVx + (mouseX - lensX) * stiffness) * damping;
      lensVy = (lensVy + (mouseY - lensY) * stiffness) * damping;
      lensX += lensVx;
      lensY += lensVy;

      const vel = Math.hypot(lensVx, lensVy);
      speedSmooth += (vel - speedSmooth) * 0.16;

      if (visible) {
        const stretch = Math.min(0.28, speedSmooth * 0.012);
        const angleRad = Math.atan2(lensVy, lensVx);
        const scaleX = 1 + stretch;
        const scaleY = 1 - stretch * 0.55;
        lens.style.transform = `translate3d(${lensX}px, ${lensY}px, 0) rotate(${angleRad}rad) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;

        // Soft liquid expansion color bloom right underneath cursor
        const bloomRadius = (active ? 112 : 84) + Math.min(46, speedSmooth * 2.4);
        const bloom = ctx.createRadialGradient(
          lensX,
          lensY,
          4,
          lensX,
          lensY,
          bloomRadius
        );
        bloom.addColorStop(0, "rgba(255, 250, 238, 0.34)");
        bloom.addColorStop(0.38, "rgba(154, 106, 62, 0.14)");
        bloom.addColorStop(0.72, "rgba(157, 56, 44, 0.055)");
        bloom.addColorStop(1, "rgba(157, 56, 44, 0)");

        ctx.fillStyle = bloom;
        ctx.beginPath();
        ctx.arc(lensX, lensY, bloomRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw organic liquid droplets & subtle warm specular motes
      for (let i = droplets.length - 1; i >= 0; i -= 1) {
        const p = droplets[i]!;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.94;
        p.vy *= 0.94;
        p.life -= p.decay;

        if (p.life <= 0) {
          droplets.splice(i, 1);
          continue;
        }

        const expand = 1 - p.life;
        const currentR = p.radius + (p.maxRadius - p.radius) * Math.pow(expand, 0.65);
        const twinkle = 0.62 + 0.38 * Math.sin(now * 0.012 + p.shimmerPhase);
        const alpha = p.life * 0.36 * twinkle;

        // Soft liquid halo
        const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, currentR * 1.9);
        if (p.tone === "seal") {
          grad.addColorStop(0, `rgba(157, 56, 44, ${(alpha * 0.9).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(154, 106, 62, ${(alpha * 0.38).toFixed(3)})`);
          grad.addColorStop(1, "rgba(157, 56, 44, 0)");
        } else if (p.tone === "jade") {
          grad.addColorStop(0, `rgba(47, 163, 143, ${(alpha * 0.95).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(29, 107, 94, ${(alpha * 0.34).toFixed(3)})`);
          grad.addColorStop(1, "rgba(29, 107, 94, 0)");
        } else {
          grad.addColorStop(0, `rgba(255, 252, 244, ${(alpha * 1.15).toFixed(3)})`);
          grad.addColorStop(0.55, `rgba(218, 198, 168, ${(alpha * 0.4).toFixed(3)})`);
          grad.addColorStop(1, "rgba(255, 252, 244, 0)");
        }

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(p.x, p.y, currentR * 1.9, 0, Math.PI * 2);
        ctx.fill();

        // Tiny warm specular glint core (restrained luxury shimmer)
        if (p.life > 0.35) {
          ctx.fillStyle = `rgba(255, 249, 236, ${(p.life * 0.58 * twinkle).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, Math.max(0.8, p.radius * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Draw expanding liquid click waves
      for (let i = ripples.length - 1; i >= 0; i -= 1) {
        const r = ripples[i]!;
        r.radius += (r.maxRadius - r.radius) * 0.14;
        r.alpha *= 0.9;

        if (r.alpha < 0.015) {
          ripples.splice(i, 1);
          continue;
        }

        ctx.strokeStyle = `rgba(157, 56, 44, ${r.alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(47, 163, 143, ${(r.alpha * 0.62).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.radius * 0.68, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      document.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} className="liquid-canvas" aria-hidden="true" />
      <div ref={lensRef} className="liquid-cursor-lens" aria-hidden="true" />
      <div ref={dotRef} className="liquid-cursor-dot" aria-hidden="true" />
    </>
  );
}