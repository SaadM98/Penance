"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Judge } from "@/components/Judge";
import { TAGLINES } from "@/lib/taglines";

const CYCLE_MS = 2800;

export function Hero() {
  const [index, setIndex] = useState(0);
  const [slam, setSlam] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % TAGLINES.length);
      setSlam((s) => s + 1);
    }, CYCLE_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <section
      aria-labelledby="hero-heading"
      className="mx-auto flex w-full max-w-5xl flex-col items-center gap-8 px-5 pb-16 pt-10 md:flex-row md:gap-12 md:pt-20"
    >
      <div className="flex-1 text-center md:text-left">
        <span className="cartoon-card inline-block -rotate-2 bg-mustard px-4 py-1 text-sm uppercase tracking-widest">
          Court is now in session
        </span>

        <h1 id="hero-heading" className="display mt-5 text-5xl leading-[1.05] text-tomato sm:text-6xl md:text-7xl">
          Pay your debts.
          <span className="relative mt-2 block min-h-[2.2em] text-mustard sm:min-h-[1.2em]">
            <AnimatePresence mode="wait">
              <motion.span
                key={index}
                className="block"
                initial={{ y: 40, opacity: 0, rotate: -3 }}
                animate={{ y: 0, opacity: 1, rotate: 0 }}
                exit={{ y: -40, opacity: 0, rotate: 3 }}
                transition={{ type: "spring", stiffness: 320, damping: 22 }}
              >
                {TAGLINES[index]}
              </motion.span>
            </AnimatePresence>
          </span>
        </h1>

        <p className="mt-6 max-w-md text-lg md:max-w-lg">
          Friends, couples and roommates: file the debt, pick the forfeit, and let an
          unhinged AI Judge sentence, roast and settle it. Nobody is ever really in trouble.
        </p>

        <div className="mt-8 flex flex-wrap justify-center gap-4 md:justify-start">
          <Link href="/court/new" className="cartoon-btn">
            Open a Court
          </Link>
          <Link href="/join" className="cartoon-btn alt">
            Join with a code
          </Link>
        </div>
      </div>

      <div className="relative">
        <motion.div
          className="cartoon-card absolute -top-6 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap bg-white px-4 py-2 text-sm"
          animate={{ rotate: [-2, 2, -2] }}
          transition={{ repeat: Infinity, duration: 3 }}
        >
          &ldquo;Order! Order in the court!&rdquo;
        </motion.div>
        <Judge mood={slam % 3 === 0 ? "smug" : "talking"} size={300} slam={slam} />
      </div>
    </section>
  );
}
