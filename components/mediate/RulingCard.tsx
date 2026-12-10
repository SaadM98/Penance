"use client";

import { motion, useReducedMotion } from "framer-motion";
import { rulingToText, type StoredRuling } from "@/lib/mediate";
import { ShareButton } from "./ShareButton";

interface RulingCardProps {
  ruling: StoredRuling;
  /** Plays the stamp-slam entrance (fresh rulings only). */
  animate?: boolean;
}

/** Stamped parchment ruling: summary plus who-does-what settlement list. */
export function RulingCard({ ruling, animate = false }: RulingCardProps) {
  const reduce = useReducedMotion();
  const slam = animate && !reduce;

  return (
    <motion.article
      initial={slam ? { scale: 0.8, opacity: 0, rotate: -3 } : false}
      animate={{ scale: 1, opacity: 1, rotate: 0 }}
      transition={{ type: "spring", stiffness: 420, damping: 16 }}
      className="cartoon-card relative bg-[#f6e3b4] p-5 pt-8 sm:p-7 sm:pt-9"
      aria-label="The Judge's ruling"
    >
      <motion.div
        initial={slam ? { scale: 2.4, opacity: 0, rotate: -30 } : false}
        animate={{ scale: 1, opacity: 1, rotate: -8 }}
        transition={{ delay: slam ? 0.35 : 0, type: "spring", stiffness: 500, damping: 14 }}
        className="display absolute -top-5 right-3 select-none rounded-md border-4 border-tomato bg-cream/80 px-3 py-1 text-3xl text-tomato"
        style={{ WebkitTextStroke: "0", textShadow: "none" }}
        aria-hidden="true"
      >
        RULING
      </motion.div>

      <p className="text-sm font-bold uppercase tracking-wide text-wood">
        {ruling.sideA.name} &amp; {ruling.sideB.name}
      </p>
      <p className="mt-2 text-lg leading-snug">{ruling.summary}</p>

      <h3 className="display mt-5 text-2xl">The Settlement</h3>
      <ol className="mt-2 space-y-2">
        {ruling.settlement.map((s, i) => (
          <li key={`${s.who}-${i}`} className="flex gap-3 rounded-xl border-2 border-ink bg-cream px-3 py-2">
            <span className="display text-xl text-teal" aria-hidden="true">
              {i + 1}.
            </span>
            <span>
              <strong>{s.who}</strong> {s.task}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-5">
        <ShareButton text={rulingToText(ruling)} />
      </div>
    </motion.article>
  );
}
