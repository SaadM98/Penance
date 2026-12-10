"use client";

import { useEffect, useState } from "react";
import { subscribeEvents } from "@/lib/courts";
import type { CourtEvent } from "@/lib/types";
import { errorMessage } from "./emojis";
import { fetchRecentEvents } from "./events";

const MAX_EVENTS = 50;

interface EventFeedProps {
  courtId: string;
  /** Called whenever a live event arrives (used to refresh members). */
  onEvent?: (event: CourtEvent) => void;
}

export function EventFeed({ courtId, onEvent }: EventFeedProps) {
  const [events, setEvents] = useState<CourtEvent[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeEvents(courtId, (event) => {
      if (!active) return;
      setEvents((prev) => (prev.some((p) => p.id === event.id) ? prev : [event, ...prev].slice(0, MAX_EVENTS)));
      onEvent?.(event);
    });
    fetchRecentEvents(courtId)
      .then((initial) => {
        if (!active) return;
        setEvents((prev) => {
          const seen = new Set(prev.map((p) => p.id));
          return [...prev, ...initial.filter((i) => !seen.has(i.id))]
            .sort((a, b) => b.created_at.localeCompare(a.created_at))
            .slice(0, MAX_EVENTS);
        });
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(`The court clerk lost the docket. ${errorMessage(err)}`);
        setLoaded(true);
      });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [courtId, onEvent]);

  return (
    <section aria-labelledby="docket-heading" className="cartoon-card p-5">
      <h2 id="docket-heading" className="display text-3xl">
        The Docket
      </h2>
      {error ? (
        <p role="alert" className="mt-3 rounded-xl border-4 border-ink bg-tomato/15 px-4 py-3">
          {error}
        </p>
      ) : null}
      {loaded && events.length === 0 && !error ? (
        <p className="mt-3">Nothing on the docket yet. Suspiciously well-behaved bunch!</p>
      ) : null}
      <ol className="mt-3 flex flex-col gap-2" aria-live="polite">
        {events.map((e) => (
          <li key={e.id} className="rounded-xl border-4 border-ink bg-white px-4 py-2">
            <span>{e.text}</span>
            <time dateTime={e.created_at} className="ml-2 text-xs opacity-60">
              {new Date(e.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
            </time>
          </li>
        ))}
      </ol>
    </section>
  );
}
