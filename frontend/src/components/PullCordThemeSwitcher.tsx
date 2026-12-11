import { useCallback, useEffect, useRef, useState } from "react";
import { useTheme } from "../context/ThemeContext";

const MAX_PULL_PX = 140;
const TRIGGER_RATIO = 0.35;

export function PullCordThemeSwitcher() {
  const { theme, toggleTheme } = useTheme();
  const [pullRatio, setPullRatio] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [completing, setCompleting] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [activeSweep, setActiveSweep] = useState<{ bg: string; accent: string; border: string } | null>(null);

  const dragStartYRef = useRef(0);
  const ratioRef = useRef(0);
  const movedRef = useRef(false);

  const nextTheme = theme === "cream" ? "bright" : "cream";
  const previewBg = nextTheme === "bright" ? "#FFF6D6" : "#F3F0E7";
  const previewAccent = nextTheme === "bright" ? "#F5C742" : "#064C3B";
  const previewBorder = nextTheme === "bright" ? "#A8352C" : "#064C3B";

  const sweepColors = activeSweep ?? { bg: previewBg, accent: previewAccent, border: previewBorder };

  const commitSwitch = useCallback(() => {
    const locked = {
      bg: nextTheme === "bright" ? "#FFF6D6" : "#F3F0E7",
      accent: nextTheme === "bright" ? "#F5C742" : "#064C3B",
      border: nextTheme === "bright" ? "#A8352C" : "#064C3B",
    };
    setActiveSweep(locked);
    setCompleting(true);
    setFadingOut(false);
    setPullRatio(1);
    ratioRef.current = 1;
    window.setTimeout(() => {
      toggleTheme();
      setFadingOut(true);
      window.setTimeout(() => {
        setPullRatio(0);
        ratioRef.current = 0;
        setCompleting(false);
        setFadingOut(false);
        setActiveSweep(null);
      }, 220);
    }, 280);
  }, [nextTheme, toggleTheme]);

  useEffect(() => {
    if (!dragging) return;

    const handlePointerMove = (e: PointerEvent) => {
      const deltaY = Math.max(0, e.clientY - dragStartYRef.current);
      if (deltaY > 4) movedRef.current = true;
      const ratio = Math.min(1, deltaY / MAX_PULL_PX);
      ratioRef.current = ratio;
      setPullRatio(ratio);
    };

    const handlePointerUp = () => {
      setDragging(false);
      const r = ratioRef.current;
      // Allow both full pull >= 35% OR crisp single tap on the tassel to toggle theme seamlessly
      if (r >= TRIGGER_RATIO || !movedRef.current) {
        commitSwitch();
      } else {
        setPullRatio(0);
        ratioRef.current = 0;
      }
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [dragging, commitSwitch]);

  const onPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (completing) return;
    e.preventDefault();
    dragStartYRef.current = e.clientY;
    movedRef.current = false;
    ratioRef.current = 0;
    setDragging(true);
  };

  // Curved dividing edge reveals progressive sweep from top-right cord anchor across entire viewport
  const revealPct = Math.min(100, pullRatio * 100);
  const edgeY = -8 + revealPct * 1.24; // -8% to +116%
  const bowDip = Math.sin(Math.min(1, pullRatio) * Math.PI) * 28 + pullRatio * 14;
  const cordLength = 74 + Math.round(pullRatio * 115);

  const showVeil = dragging || completing || pullRatio > 0.01;

  return (
    <>
      {/* Progressive curved dividing reveal overlay synced to live cord pull */}
      {showVeil && (
        <div
          aria-hidden="true"
          data-testid="theme-reveal-veil"
          style={{
            opacity: fadingOut ? 0 : 1,
            transition: dragging ? "none" : "opacity 200ms ease",
          }}
          className="pointer-events-none fixed inset-0 z-40 overflow-hidden print:hidden"
        >
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="h-full w-full"
            style={{
              filter: "drop-shadow(0 16px 32px rgba(17, 17, 15, 0.32))",
            }}
          >
            <defs>
              <linearGradient id="gc-cord-reveal-grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor={sweepColors.bg} />
                <stop offset="82%" stopColor={sweepColors.bg} />
                <stop offset="100%" stopColor={sweepColors.accent} />
              </linearGradient>
            </defs>
            <path
              d={`M 0 0 L 100 0 L 100 ${Math.max(0, edgeY + 4).toFixed(2)} Q 68 ${(edgeY + bowDip).toFixed(2)} 0 ${Math.max(0, edgeY - 12).toFixed(2)} Z`}
              fill="url(#gc-cord-reveal-grad)"
              style={{
                transition: dragging ? "none" : "all 260ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />
            <path
              d={`M 100 ${Math.max(0, edgeY + 4).toFixed(2)} Q 68 ${(edgeY + bowDip).toFixed(2)} 0 ${Math.max(0, edgeY - 12).toFixed(2)}`}
              fill="none"
              stroke={sweepColors.border}
              strokeWidth="0.6"
              strokeOpacity="0.9"
              style={{
                transition: dragging ? "none" : "all 260ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />
          </svg>
        </div>
      )}

      {/* Physical side vertical pull-cord anchored in right outer margin */}
      <div
        data-testid="pull-cord-widget"
        className="fixed right-2 xl:right-3 top-16 z-50 flex flex-col items-center select-none print:hidden"
      >
        {/* Minimal brass ceiling eyelet */}
        <div
          className="h-2.5 w-2.5 rounded-full border shadow-sm"
          style={{
            backgroundColor: "var(--gc-mustard)",
            borderColor: "var(--gc-ink)",
          }}
        />

        {/* Flexible vertical cord string */}
        <div
          style={{
            height: `${cordLength}px`,
            width: "2px",
            background: `linear-gradient(180deg, var(--gc-mustard), var(--gc-ink))`,
            transition: dragging ? "none" : "height 380ms cubic-bezier(0.34, 1.56, 0.64, 1)",
          }}
          className="shadow-sm"
        />

        {/* Tactile brass & cream tassel pull handle (supports mouse drag, touch drag, & keyboard/tap) */}
        <button
          type="button"
          onPointerDown={onPointerDown}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              commitSwitch();
            }
          }}
          data-testid="pull-cord-handle"
          aria-label={`Pull cord to switch palette variation (current: ${theme === "cream" ? "Warm Cream" : "Bright Sunlit Editorial"})`}
          title={`Pull or tap for ${nextTheme === "bright" ? "Bright Sunlit & Burgundy" : "Warm Cream & Forest"} variation`}
          style={{
            touchAction: "none",
            backgroundColor: dragging ? "var(--gc-mustard)" : "var(--gc-surface)",
            borderColor: "var(--gc-primary)",
            color: "var(--gc-ink)",
            transform: dragging ? "scale(1.08)" : "scale(1)",
            transition: dragging ? "transform 100ms ease" : "all 250ms ease",
          }}
          className="group relative flex flex-col items-center rounded-full border-2 px-1.5 py-2 shadow-lg cursor-grab active:cursor-grabbing focus:outline-none focus:ring-2 focus:ring-[#C59A42]"
        >
          <span
            className="h-2.5 w-2.5 rounded-full mb-1"
            style={{ backgroundColor: previewAccent, border: `1px solid ${previewBorder}` }}
          />
          <span
            className="block h-3.5 w-1.5 rounded-full"
            style={{ backgroundColor: "var(--gc-primary)" }}
          />
          <span
            style={{
              backgroundColor: "#11110F",
              color: "#FFFDF7",
            }}
            className="hidden sm:block pointer-events-none absolute right-8 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-lg px-2.5 py-1 text-[10px] font-semibold tracking-wide opacity-0 shadow-md transition-opacity group-hover:opacity-100"
          >
            {dragging
              ? pullRatio >= TRIGGER_RATIO
                ? `Release for ${nextTheme === "bright" ? "Bright Sunlit Palette" : "Warm Cream Palette"}`
                : "Keep pulling down..."
              : `Pull for ${nextTheme === "bright" ? "Bright Sunlit" : "Warm Cream"}`}
          </span>
        </button>
      </div>
    </>
  );
}
