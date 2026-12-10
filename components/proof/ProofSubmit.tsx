"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { JudgeSpeech } from "@/components/JudgeSpeech";
import type { JudgeMood } from "@/components/Judge";
import { downscaleImage } from "@/lib/image";
import { applyJudgedAward, getProofUrl, uploadProof, type Verdict } from "@/lib/proof";
import type { Debt, Forfeit } from "@/lib/types";

export interface ProofSubmitProps {
  forfeit: Forfeit;
  debt: Debt;
  /** Court id, used as the storage folder: proof/<courtId>/<file>. */
  courtId: string;
  /** Called after the Judge's verdict has been applied to the debt, so the parent refetches. */
  onDone: () => void;
}

interface Review {
  mood: JudgeMood;
  message: string;
  verdict: Verdict;
  awardedValue: number;
}

const STAMP: Record<Verdict, { label: string; color: string }> = {
  approved: { label: "APPROVED", color: "text-teal border-teal" },
  partial: { label: "PARTIAL", color: "text-mustard border-mustard" },
  rejected: { label: "REJECTED", color: "text-tomato border-tomato" },
};

const FRIENDLY_ERROR = "The Judge dropped the gavel on their toe. Please try again!";

async function askJudge(forfeit: Forfeit, base64: string, mediaType: string): Promise<Review> {
  const res = await fetch("/api/judge/review", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      forfeitDescription: forfeit.description,
      claimedValue: forfeit.value,
      imageBase64: base64,
      mediaType,
    }),
  });
  const body = (await res.json().catch(() => null)) as (Partial<Review> & { message?: string }) | null;
  if (!res.ok || !body || !body.verdict) throw new Error(body?.message ?? FRIENDLY_ERROR);
  return body as Review;
}

export function ProofSubmit({ forfeit, debt, courtId, onDone }: ProofSubmitProps) {
  const reduce = useReducedMotion();
  const inputRef = useRef<HTMLInputElement>(null);
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const file = picked?.file ?? null;
  const preview = picked?.url ?? null;
  const [earlier, setEarlier] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [slam, setSlam] = useState(0);

  useEffect(() => {
    const url = picked?.url;
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [picked]);

  useEffect(() => {
    let live = true;
    if (forfeit.proof_url) void getProofUrl(forfeit.proof_url).then((u) => live && setEarlier(u));
    return () => {
      live = false;
    };
  }, [forfeit.proof_url]);

  function pick(e: React.ChangeEvent<HTMLInputElement>) {
    const next = e.target.files?.[0] ?? null;
    e.target.value = "";
    if (!next) return;
    if (!next.type.startsWith("image/")) {
      setError("The Judge only reads photos. Snap a picture instead!");
      return;
    }
    setError(null);
    setPicked({ file: next, url: URL.createObjectURL(next) });
  }

  async function submit() {
    if (!file || busy) return;
    setBusy(true);
    setError(null);
    try {
      const img = await downscaleImage(file);
      const path = await uploadProof(courtId, forfeit.id, img.blob);
      const result = await askJudge(forfeit, img.base64, img.mediaType);
      await applyJudgedAward(forfeit, debt, result.awardedValue, result.verdict, result.message, path);
      setReview(result);
      setSlam((n) => n + 1);
      if (result.verdict !== "rejected" && !reduce) {
        const confetti = (await import("canvas-confetti")).default;
        confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
      }
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : FRIENDLY_ERROR);
    } finally {
      setBusy(false);
    }
  }

  function tryAgain() {
    setReview(null);
    setPicked(null);
    setError(null);
  }

  const stamp = review ? STAMP[review.verdict] : null;

  return (
    <section className="cartoon-card space-y-4 bg-cream p-4" aria-label={`Proof for ${forfeit.description}`}>
      <h3 className="display text-xl">Show the Judge your proof</h3>
      <p className="text-sm">{forfeit.description}</p>

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={pick}
        className="sr-only"
        aria-label="Take or choose a proof photo"
        tabIndex={-1}
      />

      {(preview ?? earlier) && (
        <div className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={preview ?? earlier ?? ""}
            alt={preview ? "Your proof photo" : "Earlier proof photo"}
            className="max-h-72 w-full rounded-xl border-4 border-ink object-contain bg-white"
          />
          {stamp && (
            <motion.div
              initial={reduce ? false : { scale: 3, opacity: 0, rotate: -25 }}
              animate={{ scale: 1, opacity: 1, rotate: -12 }}
              transition={{ type: "spring", stiffness: 500, damping: 14 }}
              className={`display pointer-events-none absolute inset-0 m-auto flex h-fit w-fit items-center border-8 bg-white/80 px-4 py-1 text-4xl ${stamp.color}`}
              aria-hidden="true"
            >
              {stamp.label}
            </motion.div>
          )}
        </div>
      )}

      {(busy || review) && (
        <JudgeSpeech thinking={busy} message={review?.message} mood={review?.mood} slam={slam} size={120} />
      )}
      {review && <p className="sr-only">Verdict: {STAMP[review.verdict].label}</p>}

      {error && (
        <p role="alert" className="font-semibold text-tomato">
          {error}
        </p>
      )}

      {review ? (
        review.verdict === "rejected" ? (
          <div className="flex flex-wrap gap-3">
            <button type="button" className="cartoon-btn" onClick={tryAgain}>
              Try again, with feeling
            </button>
            <button type="button" className="cartoon-btn alt" onClick={onDone}>
              Walk away with dignity
            </button>
          </div>
        ) : (
          <button type="button" className="cartoon-btn" onClick={onDone}>
            Court adjourned!
          </button>
        )
      ) : (
        <div className="flex flex-wrap gap-3">
          <button type="button" className="cartoon-btn alt" disabled={busy} onClick={() => inputRef.current?.click()}>
            {file ? "Retake photo" : "Snap your proof"}
          </button>
          {file && (
            <button type="button" className="cartoon-btn" disabled={busy} onClick={submit}>
              {busy ? "The Judge is squinting..." : "Present to the Judge"}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
