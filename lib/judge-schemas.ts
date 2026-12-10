// Hand-written validation for the Judge API (no zod installed).

export const MOODS = [
  "neutral",
  "thinking",
  "talking",
  "smug",
  "shocked",
  "furious",
  "impressed",
  "laughing",
] as const;
export type Mood = (typeof MOODS)[number];
export type Unit = "$" | "favour";
export type ImageMediaType = "image/jpeg" | "image/png" | "image/gif" | "image/webp";

export const IMAGE_MEDIA_TYPES: readonly ImageMediaType[] = [
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
];

/** Max base64 characters accepted for an image (~3.7 MB decoded). */
export const MAX_IMAGE_BASE64_CHARS = 5_000_000;
const MAX_URL_CHARS = 2000;
const MAX_AMOUNT = 1_000_000;
const MAX_HISTORY = 12;

export class ValidationError extends Error {}

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function obj(v: unknown, field: string): Obj {
  if (!isObj(v)) throw new ValidationError(`${field} must be an object`);
  return v;
}

function str(v: unknown, field: string, max: number, opts: { optional?: boolean } = {}): string {
  if (typeof v !== "string") {
    if (opts.optional && v === undefined) return "";
    throw new ValidationError(`${field} must be a string`);
  }
  const t = v.trim();
  if (!t && !opts.optional) throw new ValidationError(`${field} must not be empty`);
  if (t.length > max) throw new ValidationError(`${field} must be at most ${max} characters`);
  return t;
}

function num(v: unknown, field: string, opts: { min?: number; max?: number } = {}): number {
  if (typeof v !== "number" || !Number.isFinite(v)) {
    throw new ValidationError(`${field} must be a number`);
  }
  const min = opts.min ?? 0;
  const max = opts.max ?? MAX_AMOUNT;
  if (v < min || v > max) throw new ValidationError(`${field} must be between ${min} and ${max}`);
  return v;
}

function unit(v: unknown): Unit {
  if (v !== "$" && v !== "favour") throw new ValidationError("unit must be '$' or 'favour'");
  return v;
}

// ---------- Inputs ----------

export interface SentenceInput {
  debtTitle: string;
  amount: number;
  unit: Unit;
  debtorName: string;
  creditorName: string;
}

export function parseSentenceInput(body: unknown): SentenceInput {
  const b = obj(body, "body");
  return {
    debtTitle: str(b.debtTitle, "debtTitle", 200),
    amount: num(b.amount, "amount", { min: 0.01 }),
    unit: unit(b.unit),
    debtorName: str(b.debtorName, "debtorName", 60),
    creditorName: str(b.creditorName, "creditorName", 60),
  };
}

export interface ReviewInput {
  forfeitDescription: string;
  claimedValue: number;
  image:
    | { kind: "base64"; data: string; mediaType: ImageMediaType }
    | { kind: "url"; url: string }
    | null;
}

function sniffMediaType(b64: string): ImageMediaType | null {
  if (b64.startsWith("/9j/")) return "image/jpeg";
  if (b64.startsWith("iVBORw0KGgo")) return "image/png";
  if (b64.startsWith("R0lGOD")) return "image/gif";
  if (b64.startsWith("UklGR")) return "image/webp";
  return null;
}

export function parseReviewInput(body: unknown): ReviewInput {
  const b = obj(body, "body");
  const forfeitDescription = str(b.forfeitDescription, "forfeitDescription", 400);
  const claimedValue = num(b.claimedValue, "claimedValue", { min: 0 });

  let image: ReviewInput["image"] = null;
  if (typeof b.imageBase64 === "string" && b.imageBase64) {
    let data = b.imageBase64.trim();
    let declared: string | undefined;
    const m = /^data:([\w/+.-]+);base64,/.exec(data);
    if (m) {
      declared = m[1];
      data = data.slice(m[0].length);
    }
    if (data.length > MAX_IMAGE_BASE64_CHARS) {
      throw new ValidationError("image is too large (max ~3.5 MB)");
    }
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(data)) {
      throw new ValidationError("imageBase64 is not valid base64");
    }
    const explicit = typeof b.mediaType === "string" ? b.mediaType : declared;
    const mediaType =
      (IMAGE_MEDIA_TYPES as readonly string[]).includes(explicit ?? "")
        ? (explicit as ImageMediaType)
        : sniffMediaType(data);
    if (!mediaType) {
      throw new ValidationError("mediaType must be image/jpeg, image/png, image/gif or image/webp");
    }
    image = { kind: "base64", data, mediaType };
  } else if (typeof b.imageUrl === "string" && b.imageUrl) {
    const url = b.imageUrl.trim();
    if (url.length > MAX_URL_CHARS) throw new ValidationError("imageUrl is too long");
    let parsed: URL;
    try {
      parsed = new URL(url);
    } catch {
      throw new ValidationError("imageUrl must be a valid URL");
    }
    if (parsed.protocol !== "https:") throw new ValidationError("imageUrl must be https");
    image = { kind: "url", url };
  }
  return { forfeitDescription, claimedValue, image };
}

export interface PleaInput {
  debtTitle: string;
  amount: number;
  remaining: number;
  unit: Unit;
  plea: string;
  history: { role: "debtor" | "judge"; text: string }[];
}

export function parsePleaInput(body: unknown): PleaInput {
  const b = obj(body, "body");
  const rawHistory = b.history === undefined ? [] : b.history;
  if (!Array.isArray(rawHistory)) throw new ValidationError("history must be an array");
  const history = rawHistory.slice(-MAX_HISTORY).map((h, i): PleaInput["history"][number] => {
    const e = obj(h, `history[${i}]`);
    const role = e.role;
    if (role !== "debtor" && role !== "judge") {
      throw new ValidationError(`history[${i}].role must be 'debtor' or 'judge'`);
    }
    return { role, text: str(e.text, `history[${i}].text`, 600) };
  });
  return {
    debtTitle: str(b.debtTitle, "debtTitle", 200),
    amount: num(b.amount, "amount", { min: 0.01 }),
    remaining: num(b.remaining, "remaining", { min: 0 }),
    unit: unit(b.unit),
    plea: str(b.plea, "plea", 800),
    history,
  };
}

export interface MediateInput {
  sideA: { name: string; story: string };
  sideB: { name: string; story: string };
}

function side(v: unknown, field: string) {
  const s = obj(v, field);
  return { name: str(s.name, `${field}.name`, 60), story: str(s.story, `${field}.story`, 1500) };
}

export function parseMediateInput(body: unknown): MediateInput {
  const b = obj(body, "body");
  return { sideA: side(b.sideA, "sideA"), sideB: side(b.sideB, "sideB") };
}

// ---------- Model outputs ----------

export class ModelOutputError extends Error {}

function outStr(v: unknown, field: string, max: number): string {
  if (typeof v !== "string" || !v.trim()) throw new ModelOutputError(`${field} missing`);
  return v.trim().slice(0, max);
}

function outMood(v: unknown): Mood {
  return (MOODS as readonly string[]).includes(v as string) ? (v as Mood) : "talking";
}

function outNum(v: unknown, field: string): number {
  if (typeof v !== "number" || !Number.isFinite(v)) throw new ModelOutputError(`${field} not a number`);
  return v;
}

function outObj(v: unknown, field: string): Obj {
  if (!isObj(v)) throw new ModelOutputError(`${field} not an object`);
  return v;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface SentenceOutput {
  mood: Mood;
  message: string;
  forfeits: { description: string; value: number }[];
}

export function parseSentenceOutput(raw: unknown, input: SentenceInput): SentenceOutput {
  const r = outObj(raw, "response");
  if (!Array.isArray(r.forfeits) || r.forfeits.length < 3) {
    throw new ModelOutputError("expected 3 forfeits");
  }
  const forfeits = r.forfeits.slice(0, 3).map((f, i) => {
    const e = outObj(f, `forfeits[${i}]`);
    const value = outNum(e.value, `forfeits[${i}].value`);
    if (value <= 0) throw new ModelOutputError("forfeit value must be positive");
    return {
      description: outStr(e.description, `forfeits[${i}].description`, 300),
      value: input.unit === "favour" ? Math.max(1, Math.round(value)) : round2(value),
    };
  });
  return { mood: outMood(r.mood), message: outStr(r.message, "message", 500), forfeits };
}

export interface ReviewOutput {
  mood: Mood;
  message: string;
  verdict: "approved" | "partial" | "rejected";
  awardedValue: number;
}

export function parseReviewOutput(raw: unknown, input: ReviewInput): ReviewOutput {
  const r = outObj(raw, "response");
  if (r.verdict !== "approved" && r.verdict !== "partial" && r.verdict !== "rejected") {
    throw new ModelOutputError("bad verdict");
  }
  const claimed = input.claimedValue;
  let awarded = Math.min(Math.max(outNum(r.awardedValue, "awardedValue"), 0), claimed);
  if (r.verdict === "rejected") awarded = 0;
  if (r.verdict === "approved") awarded = claimed;
  return {
    mood: outMood(r.mood),
    message: outStr(r.message, "message", 500),
    verdict: r.verdict,
    awardedValue: round2(awarded),
  };
}

export interface PleaOutput {
  mood: Mood;
  message: string;
  outcome: { type: "granted" | "denied" | "counter"; adjustment: number; counterOffer?: string };
}

export const PLEA_CAP = 0.4;

export function parsePleaOutput(raw: unknown, input: PleaInput): PleaOutput {
  const r = outObj(raw, "response");
  const o = outObj(r.outcome, "outcome");
  if (o.type !== "granted" && o.type !== "denied" && o.type !== "counter") {
    throw new ModelOutputError("bad outcome type");
  }
  const cap = round2(input.remaining * PLEA_CAP);
  const adjustment =
    o.type === "denied" ? 0 : round2(Math.min(Math.max(outNum(o.adjustment, "adjustment"), 0), cap));
  const outcome: PleaOutput["outcome"] = { type: o.type, adjustment };
  if (o.type === "counter") outcome.counterOffer = outStr(o.counterOffer, "counterOffer", 300);
  return { mood: outMood(r.mood), message: outStr(r.message, "message", 600), outcome };
}

export interface MediateOutput {
  mood: Mood;
  message: string;
  ruling: { summary: string; settlement: { who: string; task: string }[] };
}

export function parseMediateOutput(raw: unknown): MediateOutput {
  const r = outObj(raw, "response");
  const ruling = outObj(r.ruling, "ruling");
  if (!Array.isArray(ruling.settlement) || ruling.settlement.length === 0) {
    throw new ModelOutputError("settlement missing");
  }
  const settlement = ruling.settlement.slice(0, 8).map((s, i) => {
    const e = outObj(s, `settlement[${i}]`);
    return { who: outStr(e.who, "who", 60), task: outStr(e.task, "task", 300) };
  });
  return {
    mood: outMood(r.mood),
    message: outStr(r.message, "message", 600),
    ruling: { summary: outStr(ruling.summary, "summary", 800), settlement },
  };
}
