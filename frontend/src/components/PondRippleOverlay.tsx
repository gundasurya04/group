import { useEffect, useRef } from "react";

type RippleKind = "click" | "move" | "raindrop";

interface Ripple {
  x: number;
  y: number;
  startTime: number;
  durationMs: number;
  startRadius: number;
  maxRadius: number;
  maxAlpha: number;
  rings: number;
  lineWidth: number;
  kind: RippleKind;
}

const MAX_ACTIVE_RIPPLES = 48;
const MOVE_COOLDOWN_MS = 50;
const MOVE_MIN_DISTANCE_PX = 20;
const RAINDROP_MIN_DELAY_MS = 1800;
const RAINDROP_MAX_DELAY_MS = 3600;

function easeOutQuart(t: number): number {
  const k = 1 - Math.max(0, Math.min(1, t));
  return 1 - k * k * k * k;
}

export function PondRippleOverlay() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let active = true;
    let rafId = 0;
    let rainTimer = 0;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let lastMoveTime = 0;
    let lastMoveX = -999;
    let lastMoveY = -999;

    const ripples: Ripple[] = [];

    const readPalette = () => {
      const theme = document.documentElement.dataset.theme;
      if (theme === "bright") {
        return {
          outerStroke: "11, 112, 87", // Vivid Forest Green (#0B7057)
          innerStroke: "142, 103, 71", // Warm Chestnut Brown (#8E6747)
          causticFill: "168, 53, 44", // Subtle Burgundy caustic rim tint (#A8352C)
          glintStroke: "255, 253, 247", // Crisp Cream specular glint
        };
      }
      return {
        outerStroke: "6, 76, 59", // Deep Forest Green (#064C3B)
        innerStroke: "123, 99, 78", // Muted Brown (#7B634E)
        causticFill: "197, 154, 66", // Subtle Mustard/Amber water reflection (#C59A42)
        glintStroke: "255, 255, 255", // Bright white surface highlight
      };
    };

    const syncCanvasSize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.max(1, Math.round(viewW * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));
      canvas.style.width = `${viewW}px`;
      canvas.style.height = `${viewH}px`;
    };

    const drawFrame = (now: number) => {
      if (!active) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      const palette = readPalette();

      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        const age = now - r.startTime;
        const progress = age / r.durationMs;

        if (progress >= 1) {
          ripples.splice(i, 1);
          continue;
        }
        if (age < 0) continue;

        const fadeEnvelope = Math.pow(1 - progress, 1.35) * Math.min(1, progress * 9);

        // Soft center water droplet shimmer on click or raindrop impact
        if ((r.kind === "click" || r.kind === "raindrop") && progress < 0.34) {
          const dropP = progress / 0.34;
          const dropAlpha = (1 - dropP) * r.maxAlpha * 0.72;
          const dropRadius = 3 + easeOutQuart(dropP) * 12;
          ctx.beginPath();
          ctx.arc(r.x, r.y, dropRadius, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${palette.outerStroke}, ${(dropAlpha * 0.34).toFixed(3)})`;
          ctx.fill();
        }

        // Subtle refractive pond wash band following outer leading wave crest
        if (fadeEnvelope > 0.04) {
          const crestRadius = r.startRadius + (r.maxRadius - r.startRadius) * easeOutQuart(progress);
          if (crestRadius > 14) {
            const band = ctx.createRadialGradient(
              r.x,
              r.y,
              Math.max(1, crestRadius - 18),
              r.x,
              r.y,
              crestRadius + 4
            );
            band.addColorStop(0, `rgba(${palette.outerStroke}, 0)`);
            band.addColorStop(0.55, `rgba(${palette.causticFill}, ${(fadeEnvelope * 0.06).toFixed(3)})`);
            band.addColorStop(0.88, `rgba(${palette.outerStroke}, ${(fadeEnvelope * 0.09).toFixed(3)})`);
            band.addColorStop(1, `rgba(${palette.outerStroke}, 0)`);
            ctx.beginPath();
            ctx.arc(r.x, r.y, crestRadius + 4, 0, Math.PI * 2);
            ctx.fillStyle = band;
            ctx.fill();
          }
        }

        // Draw clear, calm concentric water rings
        for (let ringIdx = 0; ringIdx < r.rings; ringIdx++) {
          const lag = ringIdx * 0.13;
          const localP = (progress - lag) / (1 - lag);
          if (localP <= 0 || localP >= 1) continue;

          const localEase = easeOutQuart(localP);
          const ringScale = 1 - ringIdx * 0.21;
          const radius = r.startRadius + (r.maxRadius * ringScale - r.startRadius) * localEase;
          const ringAlpha =
            r.maxAlpha *
            Math.pow(1 - localP, 1.3) *
            Math.min(1, localP * 9) *
            Math.pow(0.78, ringIdx);

          if (ringAlpha <= 0.004 || radius <= 0.5) continue;

          // Primary calm water ripple outline
          ctx.beginPath();
          ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
          ctx.strokeStyle =
            ringIdx % 2 === 0
              ? `rgba(${palette.outerStroke}, ${ringAlpha.toFixed(3)})`
              : `rgba(${palette.innerStroke}, ${(ringAlpha * 0.94).toFixed(3)})`;
          ctx.lineWidth = Math.max(0.85, r.lineWidth * (1 - localP * 0.35));
          ctx.stroke();

          // Crisp light meniscus specular highlight inside outer rings
          if (ringIdx <= 1 && radius > 8 && fadeEnvelope > 0.05) {
            ctx.beginPath();
            ctx.arc(r.x, r.y, radius - 1.5, -Math.PI * 0.88, Math.PI * 0.12);
            ctx.strokeStyle = `rgba(${palette.glintStroke}, ${(ringAlpha * 0.72).toFixed(3)})`;
            ctx.lineWidth = 1.15;
            ctx.stroke();
          }
        }
      }

      if (ripples.length > 0 && !document.hidden) {
        rafId = requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const ensureAnimating = () => {
      if (!active || document.hidden || rafId !== 0) return;
      rafId = requestAnimationFrame(drawFrame);
    };

    const spawnRipple = (x: number, y: number, kind: RippleKind) => {
      if (!active || document.hidden) return;
      if (prefersReducedMotion && kind !== "click") return;

      const isMobile = viewW < 640;
      const now = performance.now();

      if (ripples.length >= MAX_ACTIVE_RIPPLES) {
        ripples.shift();
      }

      if (kind === "click") {
        ripples.push({
          x,
          y,
          startTime: now,
          durationMs: prefersReducedMotion ? 750 : 1950,
          startRadius: 4,
          maxRadius: isMobile ? 112 : 158,
          maxAlpha: prefersReducedMotion ? 0.26 : 0.54,
          rings: prefersReducedMotion ? 1 : 4,
          lineWidth: 2.35,
          kind,
        });
      } else if (kind === "raindrop") {
        ripples.push({
          x,
          y,
          startTime: now,
          durationMs: 2150,
          startRadius: 3,
          maxRadius: isMobile ? 102 : 142,
          maxAlpha: 0.48,
          rings: 4,
          lineWidth: 2.15,
          kind,
        });
      } else {
        ripples.push({
          x,
          y,
          startTime: now,
          durationMs: 1350,
          startRadius: 3,
          maxRadius: isMobile ? 64 : 88,
          maxAlpha: 0.36,
          rings: 3,
          lineWidth: 1.75,
          kind,
        });
      }

      ensureAnimating();
    };

    const clearRainTimer = () => {
      if (rainTimer) {
        window.clearTimeout(rainTimer);
        rainTimer = 0;
      }
    };

    const scheduleNextRaindrop = () => {
      clearRainTimer();
      if (!active || document.hidden || prefersReducedMotion) return;

      const delay =
        RAINDROP_MIN_DELAY_MS +
        Math.random() * (RAINDROP_MAX_DELAY_MS - RAINDROP_MIN_DELAY_MS);

      rainTimer = window.setTimeout(() => {
        rainTimer = 0;
        if (!active || document.hidden) return;

        const rx = viewW * (0.08 + Math.random() * 0.84);
        const ry = viewH * (0.12 + Math.random() * 0.78);
        spawnRipple(rx, ry, "raindrop");
        canvas.dataset.raindrops = String(Number(canvas.dataset.raindrops || "0") + 1);
        scheduleNextRaindrop();
      }, delay);
    };

    const handlePointerDown = (e: PointerEvent) => {
      spawnRipple(e.clientX, e.clientY, "click");
    };

    const handlePointerMove = (e: PointerEvent) => {
      const now = performance.now();
      const cooldown = e.pointerType === "touch" ? 95 : MOVE_COOLDOWN_MS;
      if (now - lastMoveTime < cooldown) return;
      const dist = Math.hypot(e.clientX - lastMoveX, e.clientY - lastMoveY);
      if (dist < MOVE_MIN_DISTANCE_PX) return;
      lastMoveTime = now;
      lastMoveX = e.clientX;
      lastMoveY = e.clientY;
      spawnRipple(e.clientX, e.clientY, "move");
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        // Pause raindrops and clear frame loop cleanly while tab is hidden
        clearRainTimer();
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        canvas.dataset.paused = "true";
      } else {
        canvas.dataset.paused = "false";
        // Drop elapsed hidden frames cleanly so no burst snaps on return
        const cutoff = performance.now();
        for (let i = ripples.length - 1; i >= 0; i--) {
          if (cutoff - ripples[i].startTime >= ripples[i].durationMs) {
            ripples.splice(i, 1);
          }
        }
        if (ripples.length > 0) ensureAnimating();
        scheduleNextRaindrop();
      }
    };

    syncCanvasSize();
    canvas.dataset.paused = document.hidden ? "true" : "false";
    canvas.dataset.raindrops = "0";

    window.addEventListener("resize", syncCanvasSize);
    window.addEventListener("pointerdown", handlePointerDown, { passive: true });
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.addEventListener("visibilitychange", handleVisibilityChange);

    if (!document.hidden) {
      scheduleNextRaindrop();
    }

    return () => {
      active = false;
      clearRainTimer();
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncCanvasSize);
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("pointermove", handlePointerMove);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="pond-ripple-overlay"
      style={{ pointerEvents: "none" }}
      className="fixed inset-0 z-[35] block h-full w-full print:hidden"
    />
  );
}
