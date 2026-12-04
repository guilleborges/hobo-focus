// Pro membership ("Sir Reginald's Private Club") and which props can be used.
// Spec: docs/specs/interactive-props.md sections 1, 5, 6.

import { MAX_PLACED_PROPS, findProp } from '../data/props';
import { ANCHORS, AnchorId, PropDef } from '../props/types';
import { isFounderItem } from '../data/founders';
import { ownsFounderItem } from './founder';
import type { ProSource } from './proSource';

/** The few state fields these helpers need (keeps this file free of store imports). */
export interface ProFields {
  entitlements: { pro: boolean; source: ProSource | null };
  placedProps: Partial<Record<AnchorId, string>>;
  active?: { kind: string } | null; // only canPlace looks at this (no moving props while focusing)
  founder?: { member: boolean; claims: string[] }; // founder props: usable once earned on the ledger (no Pro needed)
}

/** Is the user a Pro member right now? (Store purchase via src/billing/, or the dev "Pro (testing)" switch.) */
export function isPro(s: Pick<ProFields, 'entitlements'>): boolean {
  return !!s.entitlements?.pro;
}

/** Does the user own this one-time purchase (Founder Pack, premium buddies...)? Not included in Pro. */
export function ownsPaid(s: { paidItems?: readonly string[] }, id: string): boolean {
  return !!s.paidItems?.includes(id);
}

/** Free props: everyone. Pro props: Pro members only. Founder props: members who earned them (Pro or not). */
export function canUseProp(s: ProFields, prop: PropDef): boolean {
  if (isFounderItem(prop.id)) return ownsFounderItem(s.founder, prop.id);
  return !prop.pro || isPro(s);
}

/**
 * Placed props the scene should show, in anchor order. Pro props hide (not deleted) when Pro ends.
 * Never more than MAX_PLACED_PROPS: free props first, then Pro props in anchor order.
 * The extra ones stay placed but "resting" until a slot opens.
 */
export function visibleProps(s: ProFields): { anchor: AnchorId; prop: PropDef }[] {
  const usable: { anchor: AnchorId; prop: PropDef }[] = [];
  for (const anchor of ANCHORS) {
    const id = s.placedProps[anchor];
    const prop = id ? findProp(id) : undefined;
    if (prop && canUseProp(s, prop)) usable.push({ anchor, prop });
  }
  if (usable.length <= MAX_PLACED_PROPS) return usable;
  const keep = new Set([...usable.filter((x) => !x.prop.pro), ...usable.filter((x) => x.prop.pro)].slice(0, MAX_PLACED_PROPS));
  return usable.filter((x) => keep.has(x));
}

/** Is this prop placed but not shown (ex-Pro, or over the limit)? */
export function isResting(s: ProFields, propId: string): boolean {
  return anchorOf(s, propId) !== null && !visibleProps(s).some((x) => x.prop.id === propId);
}

/** Where a prop is placed (or null). */
export function anchorOf(s: ProFields, propId: string): AnchorId | null {
  return ANCHORS.find((a) => s.placedProps[a] === propId) ?? null;
}

/**
 * First allowed anchor that is free for this prop. Anchors held by hidden (ex-Pro) props count as taken,
 * so a resting prop keeps its spot. Null = no free spot.
 */
export function freeAnchorFor(s: ProFields, prop: PropDef): AnchorId | null {
  return prop.anchors.find((a) => !s.placedProps[a]) ?? null;
}

/**
 * Can this prop be placed right now? Returns the place it would go to, or null if it can't.
 * `replace`: remove the prop at that place first (swap). `anchor`: ask for one exact place.
 * The store's PLACE_PROP and the Shop both use this, so they always agree.
 */
export function canPlace(s: ProFields, prop: PropDef, replace?: AnchorId, anchor?: AnchorId): AnchorId | null {
  if (s.active?.kind === 'focus') return null; // props stay put while focusing
  if (!canUseProp(s, prop)) return null; // Pro prop without Pro
  const placed = { ...s.placedProps };
  if (replace) {
    if (!placed[replace]) return null;
    delete placed[replace];
  }
  if (ANCHORS.some((a) => placed[a] === prop.id)) return null; // each prop at most once
  const target =
    anchor ?? (replace && prop.anchors.includes(replace) ? replace : freeAnchorFor({ ...s, placedProps: placed }, prop));
  if (!target || !prop.anchors.includes(target) || placed[target]) return null; // no room
  placed[target] = prop.id;
  // The limit counts usable props only (an ex-Pro user can still place the free one)
  const usable = ANCHORS.filter((a) => {
    const p = placed[a] ? findProp(placed[a]!) : undefined;
    return p && canUseProp(s, p);
  }).length;
  return usable > MAX_PLACED_PROPS ? null : target;
}
