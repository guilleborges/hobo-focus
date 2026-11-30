// Pro membership ("Sir Reginald's Private Club") and which props can be used.
// Spec: docs/specs/interactive-props.md sections 1, 5, 6.

import { findProp } from '../data/props';
import { ANCHORS, AnchorId, PropDef } from '../props/types';

/** The few state fields these helpers need (keeps this file free of store imports). */
export interface ProFields {
  entitlements: { pro: boolean; source: 'dev' | null };
  placedProps: Partial<Record<AnchorId, string>>;
}

/** Is the user a Pro member right now? (Phase 4 adds real store purchases.) */
export function isPro(s: ProFields): boolean {
  return !!s.entitlements?.pro;
}

/** Free props: everyone. Pro props: Pro members only. */
export function canUseProp(s: ProFields, prop: PropDef): boolean {
  return !prop.pro || isPro(s);
}

/** Placed props the scene should show (Pro props hidden, not deleted, when Pro ends). In anchor order. */
export function visibleProps(s: ProFields): { anchor: AnchorId; prop: PropDef }[] {
  const out: { anchor: AnchorId; prop: PropDef }[] = [];
  for (const anchor of ANCHORS) {
    const id = s.placedProps[anchor];
    const prop = id ? findProp(id) : undefined;
    if (prop && canUseProp(s, prop)) out.push({ anchor, prop });
  }
  return out;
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
