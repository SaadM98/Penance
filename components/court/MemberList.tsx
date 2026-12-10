import type { Member } from "@/lib/types";

const TILTS = ["-rotate-3", "rotate-2", "-rotate-1", "rotate-3"];
const COLORS = ["bg-mustard", "bg-teal", "bg-white", "bg-tomato/30"];

export function MemberList({ members, meId }: { members: Member[]; meId: string }) {
  return (
    <section aria-labelledby="members-heading" className="cartoon-card p-5">
      <h2 id="members-heading" className="display text-3xl">
        The Accused ({members.length})
      </h2>
      <ul className="mt-4 flex flex-wrap gap-3">
        {members.map((m, i) => (
          <li
            key={m.id}
            className={`flex items-center gap-2 rounded-full border-4 border-ink px-4 py-2 shadow-[3px_3px_0_var(--ink)] ${TILTS[i % TILTS.length]} ${COLORS[i % COLORS.length]}`}
          >
            <span className="text-2xl" aria-hidden="true">
              {m.emoji}
            </span>
            <span>
              {m.nickname}
              {m.id === meId ? " (you)" : ""}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
