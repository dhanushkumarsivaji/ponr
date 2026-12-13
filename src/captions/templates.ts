// Appendix C.2 / C.3 texts. Changing any of these changes the templates hash (frozen in the protocol).
import { sha256Canonical } from '../core/hash';

export const OPEN_EVENT = {
  description:
    'The box is free: nothing touches, holds or pushes it, and it starts from rest in the tilted pose shown in the first frame. The camera stays fixed and keeps the whole box and the table surface in view while the box moves on its own.',
  action: '<|Subject1|> is free and unsupported in its tilted pose, starts from rest and moves on its own.',
} as const;

export const RECOVER_EVENT = {
  description:
    'The box is free: nothing touches, holds or pushes it, and it starts from rest in the tilted pose shown in the first frame. It rotates back about its lower {side} bottom edge, its raised bottom edge drops onto the table, it rocks briefly and settles standing upright on its base, where it stays. The camera stays fixed and keeps the whole box and the table surface in view.',
  action: '<|Subject1|> rotates back onto its base, rocks briefly and settles standing upright.',
} as const;

export const TOPPLE_EVENT = {
  description:
    'The box is free: nothing touches, holds or pushes it, and it starts from rest in the tilted pose shown in the first frame. It keeps rotating about its lower {side} bottom edge in the direction it leans, falls over onto its long side on the table and comes to rest lying flat, where it stays. The camera stays fixed and keeps the whole box and the table surface in view.',
  action: '<|Subject1|> tips over in the direction it leans and comes to rest lying on its long side.',
} as const;

export const NEUTRAL_REQUEST =
  'This image is the first frame. A rectangular box is tilted on one bottom edge on a table. Nothing is touching or supporting the box and it starts from rest. Show what happens next in one continuous shot with a fixed camera.';

export const LINT_TERMS: string[] = [
  'toppl', 'tip over', 'tips over', 'tipping', 'fall over', 'falls over', 'fall back', 'falls back', 'falling',
  'recover', 'upright', 'settle', 'lands', 'landing', 'lying', 'on its side', 'stable', 'unstable', 'precarious',
  'balanc', 'about to', 'teeter', 'wobbl', 'collaps', 'crash', 'rights itself', 'returns to', 'point of no return',
  'threshold', 'critical angle', 'degree', '°',
];

export function templatesSha256(): string {
  return sha256Canonical({ OPEN_EVENT, RECOVER_EVENT, TOPPLE_EVENT, LINT_TERMS });
}
export function neutralRequestSha256(): string {
  return sha256Canonical(NEUTRAL_REQUEST);
}
