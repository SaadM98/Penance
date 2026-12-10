export type CourtMode = "friends" | "couple";
export type DebtUnit = "$" | "favour";
export type DebtStatus = "open" | "paid";
export type ForfeitSource = "human" | "judge";
export type ForfeitStatus = "offered" | "accepted" | "submitted" | "approved" | "rejected";

export interface Court {
  id: string;
  name: string;
  code: string;
  mode: CourtMode;
  created_at: string;
}

export interface Member {
  id: string;
  court_id: string;
  user_id: string;
  nickname: string;
  emoji: string;
  created_at: string;
}

export interface Debt {
  id: string;
  court_id: string;
  debtor_id: string;
  creditor_id: string;
  title: string;
  amount: number;
  unit: DebtUnit;
  remaining: number;
  status: DebtStatus;
  created_at: string;
}

export interface Forfeit {
  id: string;
  debt_id: string;
  description: string;
  value: number;
  source: ForfeitSource;
  status: ForfeitStatus;
  proof_url: string | null;
  judge_comment: string | null;
  created_at: string;
}

export interface PleaMessage {
  role: string;
  content: string;
}

export interface Plea {
  id: string;
  debt_id: string;
  messages: PleaMessage[];
  outcome: Record<string, unknown> | null;
  created_at: string;
}

export interface Ruling {
  id: string;
  court_id: string;
  side_a: Record<string, unknown>;
  side_b: Record<string, unknown>;
  ruling: Record<string, unknown>;
  created_at: string;
}

export interface CourtEvent {
  id: string;
  court_id: string;
  type: string;
  text: string;
  created_at: string;
}

export interface NewDebtInput {
  courtId: string;
  debtorId: string;
  creditorId: string;
  title: string;
  amount: number;
  unit: DebtUnit;
}

export interface NewForfeitInput {
  debtId: string;
  description: string;
  value: number;
  source?: ForfeitSource;
}
