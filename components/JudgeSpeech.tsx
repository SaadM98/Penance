"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Judge, type JudgeMood } from "@/components/Judge";

interface JudgeSpeechProps {
  /** What the Judge says. Empty/undefined hides the bubble. */
  message?: string | null;
  mood?: JudgeMood;
  /** True while waiting on the AI: Judge ponders and shows "...". */
  thinking?: boolean;
  /** Increment to slam the gavel. */
  slam?: number;
  size?: number;
}

/** The Judge with a cartoon speech bubble. Shared by every AI feature. */
export function JudgeSpeech({ message, mood = "neutral", thinking = false, slam = 0, size = 150 }: JudgeSpeechProps) {
  const shownMood: JudgeMood = thinking ? "thinking" : message ? mood : "neutral";
  const text = thinking ? "Hmm... the court is deliberating..." : message;

  return (
    <div className="flex items-end gap-3">
      <div className="shrink-0">
        <Judge mood={shownMood} size={size} slam={slam} />
      </div>
      <AnimatePresence mode="wait">
        {text ? (
          <motion.div
            key={text}
            initial={{ scale: 0.7, opacity: 0, rotate: -3 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            exit={{ scale: 0.8, opacity: 0 }}
            transition={{ type: "spring", stiffness: 380, damping: 20 }}
            className="cartoon-card relative mb-8 max-w-md bg-white px-4 py-3 text-base leading-snug"
            role="status"
            aria-live="polite"
          >
            {text}
            <span className="absolute -left-3 bottom-4 h-5 w-5 rotate-45 border-b-4 border-l-4 border-ink bg-white" />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
