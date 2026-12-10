"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DebtBoard } from "@/components/debts/DebtBoard";
import { ensureAnonSession, getCourt, listMembers } from "@/lib/courts";
import type { Court, Member } from "@/lib/types";
import { errorMessage } from "./emojis";
import { EventFeed } from "./EventFeed";
import { JoinForm } from "./JoinForm";
import { MemberList } from "./MemberList";
import { ShareCard } from "./ShareCard";

type State =
  | { phase: "loading" }
  | { phase: "error"; message: string }
  | { phase: "needs-join" }
  | { phase: "ready"; court: Court; members: Member[]; me: Member };

async function load(code: string): Promise<State> {
  const userId = await ensureAnonSession();
  const court = await getCourt(code);
  if (!court) return { phase: "needs-join" };
  const members = await listMembers(court.id);
  const me = members.find((m) => m.user_id === userId);
  return me ? { phase: "ready", court, members, me } : { phase: "needs-join" };
}

export function CourtView({ code }: { code: string }) {
  const [state, setState] = useState<State>({ phase: "loading" });

  const fail = useCallback((err: unknown) => {
    setState({
      phase: "error",
      message: `The gavel jammed! ${errorMessage(err)}`,
    });
  }, []);

  useEffect(() => {
    let active = true;
    load(code)
      .then((s) => active && setState(s))
      .catch((err: unknown) => active && fail(err));
    return () => {
      active = false;
    };
  }, [code, fail]);

  const readyCourtId = state.phase === "ready" ? state.court.id : null;
  const refreshMembers = useCallback(() => {
    if (!readyCourtId) return;
    listMembers(readyCourtId)
      .then((members) =>
        setState((cur) =>
          cur.phase === "ready" ? { ...cur, members, me: members.find((m) => m.id === cur.me.id) ?? cur.me } : cur,
        ),
      )
      .catch(fail);
  }, [readyCourtId, fail]);

  if (state.phase === "loading") {
    return (
      <p role="status" className="display py-20 text-center text-4xl">
        The bailiff is fetching the courtroom...
      </p>
    );
  }

  if (state.phase === "error") {
    return (
      <div role="alert" className="cartoon-card mx-auto max-w-md p-6 text-center">
        <p>{state.message}</p>
        <button type="button" className="cartoon-btn mt-4" onClick={() => location.reload()}>
          Try again
        </button>
      </div>
    );
  }

  if (state.phase === "needs-join") {
    return (
      <div className="mx-auto max-w-md">
        <h1 className="display text-4xl text-tomato">Court {code}</h1>
        <p className="mb-4 mt-2">You are not on the guest list yet. Pick a nickname and walk right in!</p>
        <JoinForm initialCode={code} lockCode onJoined={() => void load(code).then(setState).catch(fail)} />
      </div>
    );
  }

  const { court, members, me } = state;
  return (
    <div className="flex flex-col gap-6">
      <header className="cartoon-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <span className="inline-block -rotate-2 rounded-full border-4 border-ink bg-teal px-3 py-0.5 text-sm uppercase tracking-widest">
            {court.mode === "couple" ? "Couple court" : "Friends court"}
          </span>
          <h1 className="display mt-2 text-4xl text-tomato sm:text-5xl">{court.name}</h1>
        </div>
        <div className="rotate-2 rounded-xl border-4 border-ink bg-mustard px-4 py-2 text-center shadow-[4px_4px_0_var(--ink)]">
          <p className="text-xs uppercase tracking-widest">Join code</p>
          <p className="display text-4xl tracking-[0.2em]" aria-label={`Join code ${court.code.split("").join(" ")}`}>
            {court.code}
          </p>
        </div>
      </header>

      {court.mode === "couple" ? (
        <Link href={`/court/${court.code}/mediate`} className="cartoon-btn alt block text-center">
          Ask the Mediator
        </Link>
      ) : null}

      <div className="grid gap-6 md:grid-cols-[1fr_auto]">
        <MemberList members={members} meId={me.id} />
        <ShareCard code={court.code} />
      </div>

      <DebtBoard court={court} members={members} me={me} />

      <EventFeed courtId={court.id} onEvent={refreshMembers} />
    </div>
  );
}
