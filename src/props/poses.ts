// How each hobo pose looks with the placeholder (drawn-with-shapes) character.
// eyes: open or closed. badge: small emoji shown by his hands ('' = none).
// body: a little motion loop (bob = gentle up/down, sway = rock side to side,
// hop = small jumps, shake = quick jiggle, lean = tilt and hold).
// Adding a pose: add one line here. The HoboPose type (types.ts) picks the name up by itself.

import type { PoseDef } from './types';

export const POSES = {
  sit:        { awake: true,  eyes: 'open',   badge: '',   body: 'none' },
  sleep:      { awake: false, eyes: 'closed', badge: '',   body: 'none' },
  read:       { awake: true,  eyes: 'open',   badge: '📖', body: 'lean' },
  play_music: { awake: true,  eyes: 'closed', badge: '🎵', body: 'sway' },
  eat:        { awake: true,  eyes: 'open',   badge: '🥪', body: 'bob' },
  drink:      { awake: true,  eyes: 'closed', badge: '🥫', body: 'lean' },
  wave:       { awake: true,  eyes: 'open',   badge: '👋', body: 'sway' },
  dance:      { awake: true,  eyes: 'open',   badge: '💃', body: 'hop' },
  stretch:    { awake: true,  eyes: 'closed', badge: '🙆', body: 'bob' },
  pet:        { awake: true,  eyes: 'open',   badge: '🤲', body: 'lean' },
  warm_hands: { awake: true,  eyes: 'closed', badge: '🔥', body: 'shake' },
  point:      { awake: true,  eyes: 'open',   badge: '👉', body: 'lean' },
  celebrate:  { awake: true,  eyes: 'open',   badge: '🎉', body: 'hop' },
  sulk:       { awake: true,  eyes: 'open',   badge: '💢', body: 'shake' },
  cut_ribbon: { awake: true,  eyes: 'open',   badge: '✂️', body: 'bob' },
} satisfies Record<string, PoseDef>;
