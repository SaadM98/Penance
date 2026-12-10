"use client";

import { motion } from "framer-motion";

export type JudgeMood =
  | "neutral"
  | "thinking"
  | "talking"
  | "smug"
  | "shocked"
  | "furious"
  | "impressed"
  | "laughing";

interface JudgeProps {
  mood?: JudgeMood;
  size?: number;
  /** Increment to trigger a gavel slam. */
  slam?: number;
}

const INK = "#1b1209";

/** Mouth shape per mood. */
function Mouth({ mood }: { mood: JudgeMood }) {
  switch (mood) {
    case "talking":
      return (
        <g style={{ transformOrigin: "100px 138px", animation: "mouth-flap 0.32s infinite" }}>
          <ellipse cx="100" cy="138" rx="16" ry="11" fill="#7a1f12" stroke={INK} strokeWidth="4" />
          <ellipse cx="100" cy="144" rx="8" ry="4" fill="#ee4b2b" />
        </g>
      );
    case "shocked":
      return <ellipse cx="100" cy="140" rx="11" ry="15" fill="#7a1f12" stroke={INK} strokeWidth="4" />;
    case "furious":
      return <path d="M82 148 Q100 128 118 148" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />;
    case "laughing":
      return <path d="M78 130 Q100 168 122 130 Z" fill="#7a1f12" stroke={INK} strokeWidth="4" strokeLinejoin="round" />;
    case "smug":
    case "impressed":
      return <path d="M84 138 Q104 150 120 134" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />;
    default:
      return <path d="M86 142 Q100 148 114 142" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />;
  }
}

/** Eyebrow tilt (degrees) per mood: [left, right]. */
const BROWS: Record<JudgeMood, [number, number]> = {
  neutral: [0, 0],
  thinking: [-8, 14],
  talking: [-4, 4],
  smug: [-10, 4],
  shocked: [-14, 14],
  furious: [20, -20],
  impressed: [-12, 6],
  laughing: [-8, 8],
};

export function Judge({ mood = "neutral", size = 260, slam = 0 }: JudgeProps) {
  const [browL, browR] = BROWS[mood];
  const browLift = mood === "shocked" || mood === "impressed" ? -8 : 0;
  const squint = mood === "laughing" || mood === "smug";
  const thinking = mood === "thinking";

  return (
    <div
      style={{ width: size, height: size * 1.1, animation: "judge-breathe 3s ease-in-out infinite" }}
      role="img"
      aria-label={`The Judge looking ${mood}`}
    >
      <svg viewBox="0 0 200 220" width="100%" height="100%" overflow="visible">
        {/* Robe */}
        <path d="M25 220 Q30 170 70 160 L130 160 Q170 170 175 220 Z" fill="#2b2140" stroke={INK} strokeWidth="5" strokeLinejoin="round" />
        {/* Jabot collar */}
        <path d="M82 160 L100 196 L118 160 Z" fill="#fffaf0" stroke={INK} strokeWidth="4" strokeLinejoin="round" />
        <path d="M90 166 L100 188 L110 166" fill="none" stroke={INK} strokeWidth="2.5" />

        {/* Wig back curls */}
        <g fill="#f4efe6" stroke={INK} strokeWidth="5">
          <circle cx="34" cy="92" r="26" />
          <circle cx="30" cy="130" r="24" />
          <circle cx="166" cy="92" r="26" />
          <circle cx="170" cy="130" r="24" />
          <circle cx="44" cy="58" r="26" />
          <circle cx="156" cy="58" r="26" />
        </g>

        {/* Face + jowls */}
        <ellipse cx="100" cy="102" rx="58" ry="62" fill="#ffd9b0" stroke={INK} strokeWidth="5" />
        <ellipse cx="62" cy="128" rx="14" ry="12" fill="#ffd9b0" stroke={INK} strokeWidth="4" />
        <ellipse cx="138" cy="128" rx="14" ry="12" fill="#ffd9b0" stroke={INK} strokeWidth="4" />
        <ellipse cx="62" cy="128" rx="9" ry="7" fill="#ff9d8a" opacity="0.55" />
        <ellipse cx="138" cy="128" rx="9" ry="7" fill="#ff9d8a" opacity="0.55" />

        {/* Wig top */}
        <g fill="#f4efe6" stroke={INK} strokeWidth="5">
          <circle cx="72" cy="30" r="24" />
          <circle cx="100" cy="22" r="26" />
          <circle cx="128" cy="30" r="24" />
          <circle cx="60" cy="52" r="20" />
          <circle cx="140" cy="52" r="20" />
        </g>
        <path d="M58 62 Q100 38 142 62 Q124 56 100 54 Q76 56 58 62 Z" fill="#ffd9b0" />

        {/* Eyes */}
        <g style={{ transformOrigin: "100px 96px", animation: squint ? undefined : "judge-blink 4s infinite" }}>
          {squint ? (
            <>
              <path d="M66 98 Q78 86 90 98" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
              <path d="M110 98 Q122 86 134 98" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
            </>
          ) : (
            <>
              <ellipse cx="78" cy="96" rx="12" ry={mood === "shocked" ? 16 : 13} fill="#fff" stroke={INK} strokeWidth="4" />
              <ellipse cx="122" cy="96" rx="12" ry={mood === "shocked" ? 16 : 13} fill="#fff" stroke={INK} strokeWidth="4" />
              <motion.circle
                r="5.5"
                fill={INK}
                animate={thinking ? { cx: [78, 84, 78], cy: [98, 92, 98] } : { cx: 78, cy: 98 }}
                transition={{ repeat: thinking ? Infinity : 0, duration: 2 }}
              />
              <motion.circle
                r="5.5"
                fill={INK}
                animate={thinking ? { cx: [122, 128, 122], cy: [98, 92, 98] } : { cx: 122, cy: 98 }}
                transition={{ repeat: thinking ? Infinity : 0, duration: 2 }}
              />
            </>
          )}
        </g>

        {/* Bushy eyebrows */}
        <motion.g animate={{ rotate: browL, y: browLift }} style={{ transformOrigin: "78px 78px" }}>
          <path d="M58 80 Q76 62 98 76 Q80 74 58 80 Z" fill="#cfc8b8" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        </motion.g>
        <motion.g animate={{ rotate: browR, y: browLift }} style={{ transformOrigin: "122px 78px" }}>
          <path d="M142 80 Q124 62 102 76 Q120 74 142 80 Z" fill="#cfc8b8" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        </motion.g>

        {/* Nose, mustache, mouth */}
        <ellipse cx="100" cy="116" rx="12" ry="9" fill="#ffb98c" stroke={INK} strokeWidth="4" />
        <path d="M60 128 Q80 112 100 126 Q120 112 140 128 Q122 140 100 130 Q78 140 60 128 Z" fill="#cfc8b8" stroke={INK} strokeWidth="4.5" strokeLinejoin="round" />
        <Mouth mood={mood} />

        {/* Gavel arm: re-keyed on `slam` so it replays the swing */}
        <motion.g
          key={slam}
          style={{ transformOrigin: "160px 190px" }}
          initial={{ rotate: slam > 0 ? -50 : 0 }}
          animate={{ rotate: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 12 }}
        >
          <rect x="154" y="140" width="12" height="52" rx="5" fill="#8a5a2b" stroke={INK} strokeWidth="4" />
          <rect x="134" y="124" width="52" height="24" rx="8" fill="#a8742f" stroke={INK} strokeWidth="4.5" />
          <circle cx="160" cy="196" r="11" fill="#ffd9b0" stroke={INK} strokeWidth="4" />
        </motion.g>

        {/* Mood extras */}
        {thinking && (
          <g fill="#fff" stroke={INK} strokeWidth="3">
            <circle cx="172" cy="40" r="5" />
            <circle cx="184" cy="26" r="8" />
          </g>
        )}
        {mood === "shocked" && (
          <path d="M150 70 Q158 84 150 92 Q142 84 150 70 Z" fill="#7fd3ff" stroke={INK} strokeWidth="3" />
        )}
      </svg>
    </div>
  );
}
