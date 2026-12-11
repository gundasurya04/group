import { useEffect, useRef, useState } from "react";

interface GlassShatterIntroProps {
  onComplete: () => void;
}

interface Vec2 {
  x: number;
  y: number;
}

interface FractureSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  startNorm: number;
  endNorm: number;
  width: number;
  isPrimary: boolean;
}

interface Shard {
  id: number;
  pts: Vec2[]; // local coordinates relative to shard centroid (cx, cy)
  originX: number;
  originY: number;
  bbox: { minX: number; minY: number; maxX: number; maxY: number }; // screen coords in original source buffer
  blastDelayMs: number;
  vx: number;
  vy: number;
  vz: number;
  vrx: number;
  vry: number;
  vrz: number;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  tintAlpha: number;
  hasEdgeGlint: boolean;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp(t, 0, 1);
  return 1 - k * k * k;
}

// Deterministic fast PRNG so fracture geometry looks crystal-sharp and reproducible across frames
function createRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates an organic concentric + radial tempered glass fracture mesh around (cx, cy),
 * returning both fracture stroke segments (growing outward smoothly) and individual 3D shards.
 */
function buildShatterMesh(width: number, height: number, isMobile: boolean) {
  const rand = createRng(20261209);
  const cx = width * 0.5;
  const cy = height * 0.5;
  const maxR = Math.hypot(cx, cy) * 1.15;

  const sectorCount = isMobile ? 14 : 22;
  const ringRatios = isMobile
    ? [0.055, 0.14, 0.28, 0.48, 0.78, 1.14]
    : [0.045, 0.11, 0.21, 0.34, 0.52, 0.76, 1.12];

  // Organic angular sector divisions around the center impact point
  const baseAngles: number[] = [];
  let acc = 0;
  const rawWeights: number[] = [];
  for (let i = 0; i < sectorCount; i++) {
    const w = 0.62 + rand() * 0.78;
    rawWeights.push(w);
    acc += w;
  }
  let running = -Math.PI * 0.35;
  for (let i = 0; i < sectorCount; i++) {
    baseAngles.push(running);
    running += (rawWeights[i] / acc) * Math.PI * 2;
  }

  // Vertices per ring × sector (adding gentle angular wobble per ring so cracks fork naturally)
  const grid: Vec2[][] = [];
  for (let rIdx = 0; rIdx < ringRatios.length; rIdx++) {
    const ringPts: Vec2[] = [];
    const baseRadius = ringRatios[rIdx] * maxR;
    const isOuterEdge = rIdx === ringRatios.length - 1;
    for (let sIdx = 0; sIdx < sectorCount; sIdx++) {
      const angJitter = isOuterEdge ? 0 : (rand() - 0.5) * 0.16;
      const radJitter = isOuterEdge ? 1.0 : 0.84 + rand() * 0.32;
      const theta = baseAngles[sIdx] + angJitter;
      const r = baseRadius * radJitter;
      ringPts.push({
        x: cx + Math.cos(theta) * r,
        y: cy + Math.sin(theta) * r,
      });
    }
    grid.push(ringPts);
  }

  const fractures: FractureSegment[] = [];
  const shards: Shard[] = [];
  let shardId = 0;

  // Inner impact core triangles (ring 0)
  for (let sIdx = 0; sIdx < sectorCount; sIdx++) {
    const nextS = (sIdx + 1) % sectorCount;
    const p1 = grid[0][sIdx];
    const p2 = grid[0][nextS];

    fractures.push({
      x1: cx,
      y1: cy,
      x2: p1.x,
      y2: p1.y,
      startNorm: 0,
      endNorm: ringRatios[0] * 1.15,
      width: 2.2,
      isPrimary: true,
    });
    fractures.push({
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      startNorm: ringRatios[0],
      endNorm: ringRatios[0] * 1.35,
      width: 1.5,
      isPrimary: false,
    });

    shards.push(makeShard(shardId++, [{ x: cx, y: cy }, p1, p2], cx, cy, maxR, width, height, rand));
  }

  // Concentric fractured quads (subdivided asymmetrically into angular splinters on alternate cells)
  for (let rIdx = 0; rIdx < ringRatios.length - 1; rIdx++) {
    const sStartNorm = clamp(ringRatios[rIdx] * 0.9, 0, 1);
    const sEndNorm = clamp(ringRatios[rIdx + 1] * 0.95, 0, 1);

    for (let sIdx = 0; sIdx < sectorCount; sIdx++) {
      const nextS = (sIdx + 1) % sectorCount;
      const a = grid[rIdx][sIdx];
      const b = grid[rIdx][nextS];
      const c = grid[rIdx + 1][nextS];
      const d = grid[rIdx + 1][sIdx];

      fractures.push({
        x1: a.x,
        y1: a.y,
        x2: d.x,
        y2: d.y,
        startNorm: sStartNorm,
        endNorm: sEndNorm,
        width: rIdx < 3 ? 2.1 : 1.4,
        isPrimary: true,
      });

      fractures.push({
        x1: d.x,
        y1: d.y,
        x2: c.x,
        y2: c.y,
        startNorm: sEndNorm * 0.94,
        endNorm: Math.min(1, sEndNorm * 1.08),
        width: rIdx < 2 ? 1.5 : 1.1,
        isPrimary: false,
      });

      // Subdivide ~55% of rings asymmetrically along random diagonals to create natural sharp glass splinters
      if (rand() < 0.58) {
        if (rand() < 0.5) {
          fractures.push({
            x1: a.x,
            y1: a.y,
            x2: c.x,
            y2: c.y,
            startNorm: sStartNorm * 1.05,
            endNorm: sEndNorm,
            width: 1.0,
            isPrimary: false,
          });
          shards.push(makeShard(shardId++, [a, b, c], cx, cy, maxR, width, height, rand));
          shards.push(makeShard(shardId++, [a, c, d], cx, cy, maxR, width, height, rand));
        } else {
          fractures.push({
            x1: b.x,
            y1: b.y,
            x2: d.x,
            y2: d.y,
            startNorm: sStartNorm * 1.05,
            endNorm: sEndNorm,
            width: 1.0,
            isPrimary: false,
          });
          shards.push(makeShard(shardId++, [a, b, d], cx, cy, maxR, width, height, rand));
          shards.push(makeShard(shardId++, [b, c, d], cx, cy, maxR, width, height, rand));
        }
      } else {
        shards.push(makeShard(shardId++, [a, b, c, d], cx, cy, maxR, width, height, rand));
      }
    }
  }

  return { fractures, shards, cx, cy, maxR };
}

function makeShard(
  id: number,
  worldPts: Vec2[],
  cx: number,
  cy: number,
  maxR: number,
  screenW: number,
  screenH: number,
  rand: () => number
): Shard {
  let ox = 0;
  let oy = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const p of worldPts) {
    ox += p.x;
    oy += p.y;
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  ox /= worldPts.length;
  oy /= worldPts.length;

  const pts = worldPts.map((p) => ({ x: p.x - ox, y: p.y - oy }));

  const dx = ox - cx;
  const dy = oy - cy;
  const dist = Math.hypot(dx, dy);
  const distRatio = clamp(dist / (maxR * 0.72), 0, 1);
  const angle = Math.atan2(dy, dx) + (rand() - 0.5) * 0.28;

  // Radial force stronger near impact center so core explodes outward cleanly and reveals website
  const radialSpeed = (1 - distRatio * 0.45) * (540 + rand() * 520) + (screenW < 640 ? 0 : 120);
  const zBurst = (rand() < 0.62 ? -1 : 1) * (180 + rand() * 380);

  return {
    id,
    pts,
    originX: ox,
    originY: oy,
    bbox: {
      minX: clamp(Math.floor(minX) - 1, 0, screenW),
      minY: clamp(Math.floor(minY) - 1, 0, screenH),
      maxX: clamp(Math.ceil(maxX) + 1, 0, screenW),
      maxY: clamp(Math.ceil(maxY) + 1, 0, screenH),
    },
    blastDelayMs: distRatio * 135 + rand() * 35,
    vx: Math.cos(angle) * radialSpeed,
    vy: Math.sin(angle) * radialSpeed - (65 + rand() * 140),
    vz: zBurst,
    vrx: (rand() - 0.5) * 7.2,
    vry: (rand() - 0.5) * 7.2,
    vrz: (rand() - 0.5) * 4.8,
    x: ox,
    y: oy,
    z: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    tintAlpha: 0.92,
    hasEdgeGlint: rand() > 0.3,
  };
}

/**
 * Draws the centered dark smoked glass pane + crisp modern GROUP CART title onto a source buffer
 * so every shattering polygon cleanly carries its physical glass fragment & letter sliver.
 */
function paintIntactGlassBuffer(
  buffer: HTMLCanvasElement,
  w: number,
  h: number,
  dpr: number
) {
  buffer.width = Math.max(1, Math.round(w * dpr));
  buffer.height = Math.max(1, Math.round(h * dpr));
  const bctx = buffer.getContext("2d");
  if (!bctx) return;

  bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bctx.clearRect(0, 0, w, h);

  // Elegant translucent smoked obsidian glass surface letting site tones whisper behind
  const glassGrad = bctx.createRadialGradient(w * 0.5, h * 0.46, 20, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.65);
  glassGrad.addColorStop(0, "rgba(22, 26, 24, 0.72)");
  glassGrad.addColorStop(0.55, "rgba(15, 17, 16, 0.80)");
  glassGrad.addColorStop(1, "rgba(10, 12, 11, 0.86)");
  bctx.fillStyle = glassGrad;
  bctx.fillRect(0, 0, w, h);

  // Subtle architectural glass surface sheen diagonal
  const sheen = bctx.createLinearGradient(0, 0, w * 0.85, h * 0.85);
  sheen.addColorStop(0, "rgba(243, 240, 231, 0.08)");
  sheen.addColorStop(0.35, "rgba(243, 240, 231, 0.02)");
  sheen.addColorStop(0.5, "rgba(255, 255, 255, 0.07)");
  sheen.addColorStop(0.7, "rgba(243, 240, 231, 0.01)");
  sheen.addColorStop(1, "rgba(6, 76, 59, 0.12)");
  bctx.fillStyle = sheen;
  bctx.fillRect(0, 0, w, h);

  // Crisp architectural modern uppercase "GROUP CART" in exact center
  const fontSize = Math.round(clamp(w * 0.068, 30, 74));
  const tracking = Math.round(fontSize * 0.24);
  const letters = "GROUP CART".split("");

  bctx.save();
  bctx.font = `700 ${fontSize}px "Inter", system-ui, -apple-system, sans-serif`;
  bctx.textBaseline = "middle";
  bctx.textAlign = "left";

  let totalTextWidth = 0;
  const widths = letters.map((ch) => bctx.measureText(ch).width);
  for (let i = 0; i < widths.length; i++) {
    totalTextWidth += widths[i] + (i < widths.length - 1 ? tracking : 0);
  }

  let cursorX = w * 0.5 - totalTextWidth * 0.5;
  const centerY = h * 0.5;

  // Soft depth glow beneath etched glass typography
  bctx.shadowColor = "rgba(0, 0, 0, 0.65)";
  bctx.shadowBlur = 18;
  bctx.shadowOffsetY = 4;

  const textGrad = bctx.createLinearGradient(cursorX, centerY - fontSize * 0.5, cursorX, centerY + fontSize * 0.5);
  textGrad.addColorStop(0, "#FAF8F3");
  textGrad.addColorStop(0.55, "#F3F0E7");
  textGrad.addColorStop(1, "#DCD5C3");
  bctx.fillStyle = textGrad;

  for (let i = 0; i < letters.length; i++) {
    bctx.fillText(letters[i], cursorX, centerY);
    cursorX += widths[i] + tracking;
  }

  // Fine bright top bevel rim over the letters for etched-glass realism
  bctx.shadowColor = "transparent";
  bctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
  bctx.lineWidth = 0.8;
  cursorX = w * 0.5 - totalTextWidth * 0.5;
  for (let i = 0; i < letters.length; i++) {
    bctx.strokeText(letters[i], cursorX, centerY);
    cursorX += widths[i] + tracking;
  }
  bctx.restore();
}

export function GlassShatterIntro({ onComplete }: GlassShatterIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(false);
  const [interactive, setInteractive] = useState(false);

  const finishSafely = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete();
  };

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const canvas = canvasRef.current;
    if (!canvas) {
      finishSafely();
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      finishSafely();
      return;
    }

    let rafId = 0;
    let active = true;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const isMobile = w < 640;
    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);

    canvas.width = Math.max(1, Math.round(w * dpr));
    canvas.height = Math.max(1, Math.round(h * dpr));
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;

    const sourceBuffer = document.createElement("canvas");
    const setupAndRun = async () => {
      try {
        if (document.fonts?.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => window.setTimeout(resolve, 250)),
          ]);
        }
      } catch {
        // Proceed smoothly with loaded sans-serif metrics
      }
      if (!active) return;

      paintIntactGlassBuffer(sourceBuffer, w, h, dpr);

      if (prefersReducedMotion) {
        const start = performance.now();
        const stepReduced = (now: number) => {
          if (!active) return;
          const elapsed = now - start;
          const alpha = 1 - smoothstep(450, 880, elapsed);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);
          ctx.globalAlpha = alpha;
          ctx.drawImage(sourceBuffer, 0, 0, w, h);
          if (overlayRef.current) {
            overlayRef.current.style.backdropFilter = `blur(${(alpha * 6).toFixed(1)}px)`;
          }
          if (elapsed >= 900) {
            finishSafely();
            return;
          }
          rafId = requestAnimationFrame(stepReduced);
        };
        rafId = requestAnimationFrame(stepReduced);
        return;
      }

      const mesh = buildShatterMesh(w, h, isMobile);
      const { fractures, shards, cx, cy } = mesh;

      // Timeline milestones (ms)
      const T_HOLD_END = 820;
      const T_CRACK_END = 1140;
      const T_INTERACTIVE = 1920;
      const T_END = 2620;

      const start = performance.now();
      let lastTime = start;
      let interactiveEnabled = false;
      const focal = 720;

      const frame = (now: number) => {
        if (!active) return;

        const elapsed = now - start;
        const dt = Math.min(0.036, Math.max(0.004, (now - lastTime) / 1000));
        lastTime = now;

        if (!interactiveEnabled && elapsed >= T_INTERACTIVE) {
          interactiveEnabled = true;
          setInteractive(true);
        }

        // Update CSS backdrop blur so crisp homepage gradually reveals underneath dark glass
        if (overlayRef.current) {
          const revealFrac = smoothstep(T_CRACK_END, T_CRACK_END + 760, elapsed);
          const blurPx = (1 - revealFrac) * (isMobile ? 4 : 8);
          overlayRef.current.style.backdropFilter = blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : "none";
          (overlayRef.current.style as unknown as Record<string, string>).webkitBackdropFilter =
            blurPx > 0.2 ? `blur(${blurPx.toFixed(1)}px)` : "none";
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);

        if (elapsed < T_CRACK_END) {
          // Subtle camera impact micro-tremor during crack impact
          let shakeX = 0;
          let shakeY = 0;
          if (elapsed > T_HOLD_END) {
            const impactTime = elapsed - T_HOLD_END;
            const decay = Math.exp(-impactTime / 85);
            shakeX = Math.sin(impactTime * 0.28) * 3.5 * decay;
            shakeY = Math.cos(impactTime * 0.33) * 3.0 * decay;
          }

          ctx.save();
          ctx.translate(shakeX, shakeY);
          ctx.drawImage(sourceBuffer, 0, 0, w, h);

          // Traveling glass reflection sweep during hold phase (200ms -> 820ms)
          if (elapsed > 150 && elapsed < T_HOLD_END + 100) {
            const sweepPos = ((elapsed - 150) / 720) * (w * 1.6) - w * 0.3;
            const sweepGrad = ctx.createLinearGradient(sweepPos, 0, sweepPos + 220, h * 0.65);
            sweepGrad.addColorStop(0, "rgba(255,255,255,0)");
            sweepGrad.addColorStop(0.5, "rgba(255,255,255,0.12)");
            sweepGrad.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = sweepGrad;
            ctx.fillRect(0, 0, w, h);
          }

          // Fracture crack spread outward from exact center
          if (elapsed >= T_HOLD_END) {
            const crackProgress = easeOutCubic((elapsed - T_HOLD_END) / (T_CRACK_END - T_HOLD_END));

            // Center impact spider flash
            const flashAlpha = (1 - crackProgress) * 0.52;
            if (flashAlpha > 0.01) {
              const impactGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 140 * (0.4 + crackProgress));
              impactGlow.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha.toFixed(3)})`);
              impactGlow.addColorStop(0.35, `rgba(243, 240, 231, ${(flashAlpha * 0.45).toFixed(3)})`);
              impactGlow.addColorStop(1, "rgba(243, 240, 231, 0)");
              ctx.fillStyle = impactGlow;
              ctx.fillRect(0, 0, w, h);
            }

            ctx.lineCap = "round";
            for (const f of fractures) {
              if (crackProgress < f.startNorm) continue;
              const segProg = clamp((crackProgress - f.startNorm) / Math.max(0.05, f.endNorm - f.startNorm), 0, 1);
              const ex = f.x1 + (f.x2 - f.x1) * segProg;
              const ey = f.y1 + (f.y2 - f.y1) * segProg;

              // Shadow chasm inside crack
              ctx.strokeStyle = f.isPrimary ? "rgba(0, 0, 0, 0.72)" : "rgba(0, 0, 0, 0.5)";
              ctx.lineWidth = f.width;
              ctx.beginPath();
              ctx.moveTo(f.x1, f.y1);
              ctx.lineTo(ex, ey);
              ctx.stroke();

              // Bright glass refractive rim highlight
              ctx.strokeStyle = f.isPrimary ? "rgba(255, 255, 255, 0.90)" : "rgba(243, 240, 231, 0.65)";
              ctx.lineWidth = Math.max(0.65, f.width * 0.5);
              ctx.beginPath();
              ctx.moveTo(f.x1 + 0.9, f.y1 + 0.7);
              ctx.lineTo(ex + 0.9, ey + 0.7);
              ctx.stroke();
            }
          }

          ctx.restore();
        } else {
          // STAGE 3: Real-time 3D shattering glass shards flying outward & disappearing cleanly
          const shatterElapsed = elapsed - T_CRACK_END;
          const totalShatterDur = T_END - T_CRACK_END;

          // Subtle receding radial shockwave ring on blast release
          if (shatterElapsed < 480) {
            const waveP = easeOutCubic(shatterElapsed / 480);
            ctx.save();
            ctx.strokeStyle = `rgba(243, 240, 231, ${((1 - waveP) * 0.28).toFixed(3)})`;
            ctx.lineWidth = 2.5 * (1 - waveP) + 0.5;
            ctx.beginPath();
            ctx.arc(cx, cy, waveP * Math.hypot(cx, cy) * 0.9, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          for (const s of shards) {
            const localMs = shatterElapsed - s.blastDelayMs;
            const globalLife = shatterElapsed / totalShatterDur;
            const fadeOut = 1 - smoothstep(0.55, 0.96, globalLife);
            if (fadeOut <= 0.01) continue;

            if (localMs > 0) {
              s.vy += 1180 * dt; // Gravity
              // Slight aerodynamic drag so shards feel weighty and suspended nicely in air
              const drag = Math.pow(0.985, dt * 60);
              s.vx *= drag;
              s.vz *= drag;

              s.x += s.vx * dt;
              s.y += s.vy * dt;
              s.z += s.vz * dt;
              s.rx += s.vrx * dt;
              s.ry += s.vry * dt;
              s.rz += s.vrz * dt;
            }

            // Perspective scale factor from 3D Z coordinate
            const perspectiveDenom = focal + s.z;
            if (perspectiveDenom < 140) continue; // passed behind camera
            const scaleZ = clamp(focal / perspectiveDenom, 0.25, 1.55);

            // Foreshortening cos(rx) / cos(ry) kept gently non-zero so shards flash reflections edge-on smoothly
            const scaleX = Math.cos(s.ry);
            const scaleY = Math.cos(s.rx);
            const projX = cx + (s.x - cx) * scaleZ;
            const projY = cy + (s.y - cy) * scaleZ;

            // Off-viewport quick cull
            if (projX < -220 || projX > w + 220 || projY > h + 260 || projY < -260) continue;

            const bbW = s.bbox.maxX - s.bbox.minX;
            const bbH = s.bbox.maxY - s.bbox.minY;
            if (bbW <= 0 || bbH <= 0) continue;

            const speed = Math.hypot(s.vx, s.vy);
            const renderPasses = !isMobile && speed > 420 && localMs > 0 ? 2 : 1;

            for (let pass = renderPasses - 1; pass >= 0; pass--) {
              const ghostFrac = pass === 1 ? 0.16 : 1;
              const offsetX = pass === 1 ? -s.vx * 0.016 : 0;
              const offsetY = pass === 1 ? -s.vy * 0.016 : 0;

              ctx.save();
              ctx.globalAlpha = clamp(fadeOut * s.tintAlpha * ghostFrac, 0, 1);

              // Subtle real-time cast shadow beneath foreground bursting shards
              if (pass === 0 && scaleZ > 0.72) {
                ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
                ctx.shadowBlur = Math.round(8 * scaleZ);
                ctx.shadowOffsetX = 4 * scaleZ;
                ctx.shadowOffsetY = 6 * scaleZ;
              }

              ctx.translate(projX + offsetX, projY + offsetY);
              ctx.rotate(s.rz);
              ctx.scale(scaleZ * scaleX, scaleZ * scaleY);

              // Trace slightly expanded shard polygon (+0.5px) in local space so resting shards never show AA hairline gaps
              ctx.beginPath();
              for (let k = 0; k < s.pts.length; k++) {
                const px = s.pts[k].x;
                const py = s.pts[k].y;
                const plen = Math.hypot(px, py) || 1;
                const ex = px + (px / plen) * 0.55;
                const ey = py + (py / plen) * 0.55;
                if (k === 0) ctx.moveTo(ex, ey);
                else ctx.lineTo(ex, ey);
              }
              ctx.closePath();

              ctx.save();
              ctx.clip();

              // Draw exact portion of pre-baked smoked glass + GROUP CART lettering inside shard bounds
              ctx.drawImage(
                sourceBuffer,
                s.bbox.minX * dpr,
                s.bbox.minY * dpr,
                bbW * dpr,
                bbH * dpr,
                s.bbox.minX - s.originX,
                s.bbox.minY - s.originY,
                bbW,
                bbH
              );

              // Specular reflection glint reacting directly to 3D facet angle against overhead light
              if (pass === 0) {
                const specular = Math.pow(
                  Math.max(0, Math.sin(s.rx + 0.55) * Math.cos(s.ry - 0.35)),
                  3
                );
                if (specular > 0.04) {
                  ctx.fillStyle = `rgba(255, 255, 255, ${(specular * 0.38).toFixed(3)})`;
                  ctx.fillRect(s.bbox.minX - s.originX, s.bbox.minY - s.originY, bbW, bbH);
                }
              }

              ctx.restore();

              // Physical cut-glass beveled border highlight
              if (pass === 0) {
                ctx.shadowColor = "transparent";
                ctx.lineWidth = s.hasEdgeGlint ? 1.15 : 0.75;
                ctx.strokeStyle =
                  scaleX * scaleY < 0 ? "rgba(232, 228, 217, 0.42)" : "rgba(255, 255, 255, 0.52)";
                ctx.stroke();
              }

              ctx.restore();
            }
          }
        }

        if (elapsed >= T_END) {
          finishSafely();
          return;
        }
        rafId = requestAnimationFrame(frame);
      };

      rafId = requestAnimationFrame(frame);
    };

    void setupAndRun();

    return () => {
      active = false;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={overlayRef}
      data-testid="glass-shatter-intro"
      aria-label="Group Cart opening glass shatter animation"
      className={`fixed inset-0 z-[100] select-none overflow-hidden print:hidden ${
        interactive ? "pointer-events-none" : "pointer-events-auto"
      }`}
      style={{
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />

      {!interactive && (
        <button
          type="button"
          onClick={finishSafely}
          data-testid="skip-intro-btn"
          className="fixed bottom-5 right-5 z-[101] rounded-full border border-[#F3F0E7]/25 bg-[#11110F]/65 px-3.5 py-1.5 font-sans text-xs font-semibold text-[#F3F0E7]/90 backdrop-blur-sm hover:bg-[#11110F] transition"
        >
          Skip Intro
        </button>
      )}
    </div>
  );
}
