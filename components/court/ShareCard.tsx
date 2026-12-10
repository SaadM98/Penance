"use client";

import { useState, useSyncExternalStore } from "react";
import { QRCodeSVG } from "qrcode.react";

export function ShareCard({ code }: { code: string }) {
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
  const link = origin ? `${origin}/join?code=${code}` : "";
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setStatus("copied");
    } catch {
      setStatus("failed");
    }
    setTimeout(() => setStatus("idle"), 2500);
  }

  return (
    <section aria-labelledby="share-heading" className="cartoon-card flex flex-col items-center gap-4 p-5 text-center">
      <h2 id="share-heading" className="display text-3xl">
        Summon more defendants
      </h2>
      <div className="rotate-2 rounded-xl border-4 border-ink bg-white p-3">
        {link ? (
          <QRCodeSVG value={link} size={150} title={`QR code to join court ${code}`} />
        ) : (
          <div className="h-[150px] w-[150px]" aria-hidden="true" />
        )}
      </div>
      <button type="button" onClick={copy} disabled={!link} className="cartoon-btn alt !text-xl">
        Copy invite link
      </button>
      <p role="status" aria-live="polite" className="min-h-6 text-sm">
        {status === "copied" ? "Link copied! Go forth and subpoena." : null}
        {status === "failed" ? `Copy failed. Share this instead: ${link}` : null}
      </p>
    </section>
  );
}
