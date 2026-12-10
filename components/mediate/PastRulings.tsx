"use client";

import type { StoredRuling } from "@/lib/mediate";
import { RulingCard } from "./RulingCard";

/** Collapsible list of earlier rulings for this court. */
export function PastRulings({ rulings }: { rulings: StoredRuling[] }) {
  if (rulings.length === 0) {
    return <p className="mt-3 text-base">No past rulings yet. The gavel is shiny and unused!</p>;
  }
  return (
    <div className="mt-3 space-y-3">
      {rulings.map((r) => (
        <details key={r.id} className="cartoon-card group bg-cream p-4">
          <summary className="cursor-pointer list-none font-bold">
            <span className="display text-xl">
              {r.sideA.name} &amp; {r.sideB.name}
            </span>
            <span className="ml-2 text-sm text-wood">{new Date(r.createdAt).toLocaleDateString()}</span>
            <span className="ml-2 text-sm group-open:hidden" aria-hidden="true">
              (tap to open)
            </span>
          </summary>
          <div className="mt-4">
            <RulingCard ruling={r} />
          </div>
        </details>
      ))}
    </div>
  );
}
