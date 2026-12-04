// Founding Members (closed-test program): the build flag, saved status and ledger rules.
// Spec: docs/specs/founding-members.md. Numbers and items: src/data/founders.ts.
// Pure helpers (no React, no store import), so the store, screens and tests all share one rule.

import Constants from 'expo-constants';
import { FOUNDER_ITEM_IDS, FOUNDER_LEDGER, FOUNDER_LEDGER_DAYS, LedgerDay, ledgerDay } from '../data/founders';
import { dayKey } from '../utils/dates';
import { currentStore } from '../billing/store';

/**
 * Is this build part of the closed test? Set ONLY by the eas.json `closedtest` profile
 * (EXPO_PUBLIC_FOUNDER_PROGRAM=1, also copied into app config `extra.founderProgram` by app.config.ts).
 * Production builds leave it off. Read the flag here and nowhere else.
 */
export function founderProgramOn(): boolean {
  if (currentStore() === 'galaxy') return false; // Galaxy Store builds: never (no tester requirement there)
  if (process.env.EXPO_PUBLIC_FOUNDER_PROGRAM === '1') return true;
  return Constants.expoConfig?.extra?.founderProgram === true;
}

/** Where "Send feedback" emails go. Placeholder until the owner sets EXPO_PUBLIC_FEEDBACK_EMAIL in eas.json. */
export const FEEDBACK_EMAIL_PLACEHOLDER = 'feedback@example.com';
export function feedbackEmail(): string {
  return process.env.EXPO_PUBLIC_FEEDBACK_EMAIL || FEEDBACK_EMAIL_PLACEHOLDER;
}

/** mailto: link for "Send feedback" (app version in the subject). Feedback is never rewarded. */
export function feedbackMailto(version: string = Constants.expoConfig?.version ?? '?'): string {
  const subject = encodeURIComponent(`Hobodoro feedback (v${version})`);
  return `mailto:${feedbackEmail()}?subject=${subject}`;
}

export interface FounderState {
  member: boolean; // forever once true
  enrolledAt: number | null;
  claims: string[]; // day keys of each claim, oldest first (max 14)
  welcomeSeen: boolean;
  freeBox: string | null; // mystery box id waiting to be opened (claim 7's crate)
}

export const emptyFounder = (): FounderState => ({ member: false, enrolledAt: null, claims: [], welcomeSeen: false, freeBox: null });

const isObj = (v: unknown): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const KEY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Saved founder data (any version, or garbage) -> valid FounderState. */
export function cleanFounder(v: unknown): FounderState {
  if (!isObj(v)) return emptyFounder();
  const claims = Array.isArray(v.claims) ? v.claims.filter((k: unknown): k is string => typeof k === 'string' && KEY_RE.test(k)) : [];
  return {
    member: v.member === true,
    enrolledAt: typeof v.enrolledAt === 'number' && Number.isFinite(v.enrolledAt) ? v.enrolledAt : null,
    claims: claims.slice(0, FOUNDER_LEDGER_DAYS),
    welcomeSeen: v.welcomeSeen === true,
    freeBox: typeof v.freeBox === 'string' && v.freeBox ? v.freeBox : null,
  };
}

export type ClaimStatus = 'not_member' | 'complete' | 'claimed_today' | 'clock_back' | 'open';

/** Can the ledger be claimed right now? One claim per local calendar day; clock wound back = refused. */
export function claimStatus(f: FounderState, at: number): ClaimStatus {
  if (!f.member) return 'not_member';
  if (f.claims.length >= FOUNDER_LEDGER_DAYS) return 'complete';
  const today = dayKey(at);
  if (f.claims.includes(today)) return 'claimed_today';
  const last = f.claims[f.claims.length - 1];
  if (last && today < last) return 'clock_back';
  return 'open';
}

export const canClaim = (f: FounderState, at: number) => claimStatus(f, at) === 'open';

/** The reward the next claim gives (claim number = claims so far + 1), or undefined when finished. */
export const nextLedgerDay = (f: FounderState): LedgerDay | undefined => ledgerDay(f.claims.length + 1);

export const ledgerComplete = (f: FounderState) => f.claims.length >= FOUNDER_LEDGER_DAYS;

/** Does this member own this founder item (earned it by claim count)? Non-founder ids: false. */
export function ownsFounderItem(f: Pick<FounderState, 'member' | 'claims'> | undefined, id: string): boolean {
  if (!f || !f.member || !FOUNDER_ITEM_IDS.includes(id)) return false;
  return FOUNDER_LEDGER.some((d) => (d.decorId === id || d.propId === id || d.buddyId === id) && d.day <= f.claims.length);
}

/** The "Founding Member" title (and plaque badge) after the grand day 14 claim. */
export const hasFounderTitle = (f: FounderState) => f.member && ledgerComplete(f);

/** Show the Ledger entry points (Settings row, Ledger screen) at all? Members only, forever. */
export const showLedger = (f: FounderState) => f.member;

/** Bench card "The Board has left you something": today's claim is open and nobody is focusing. */
export const showBenchCard = (f: FounderState, at: number, focusing: boolean) => !focusing && canClaim(f, at);

/** One-time welcome letter: members who haven't read it. */
export const welcomePending = (f: FounderState) => f.member && !f.welcomeSeen;
