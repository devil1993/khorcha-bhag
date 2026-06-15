/**
 * Deterministic per-member display colors + initials, so a member always shows
 * the same avatar color across the app regardless of render order.
 */
import type { ID } from '@/core/types';

export interface MemberColor {
  /** Tailwind classes for a filled avatar / chip background. */
  bg: string;
  /** Tailwind classes for the text/foreground on that background. */
  text: string;
  /** A soft tint variant for chips / subtle backgrounds. */
  softBg: string;
  softText: string;
}

const PALETTE: MemberColor[] = [
  { bg: 'bg-brand-600', text: 'text-white', softBg: 'bg-brand-50', softText: 'text-brand-800' },
  { bg: 'bg-terracotta-500', text: 'text-white', softBg: 'bg-terracotta-400/15', softText: 'text-terracotta-600' },
  { bg: 'bg-turmeric-500', text: 'text-white', softBg: 'bg-turmeric-100', softText: 'text-turmeric-600' },
  { bg: 'bg-brand-800', text: 'text-white', softBg: 'bg-brand-100', softText: 'text-brand-900' },
  { bg: 'bg-turmeric-600', text: 'text-white', softBg: 'bg-turmeric-50', softText: 'text-turmeric-600' },
  { bg: 'bg-terracotta-600', text: 'text-white', softBg: 'bg-terracotta-400/20', softText: 'text-terracotta-600' },
];

/** Stable, non-cryptographic hash of a string to a 32-bit unsigned int. */
function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Map a member id to a stable color from the palette. */
export function colorForMember(memberId: ID): MemberColor {
  const idx = hashString(memberId) % PALETTE.length;
  return PALETTE[idx]!;
}

/** Up-to-2-character uppercase initials for a member name. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return (parts[0]![0]! + parts[parts.length - 1]![0]!).toUpperCase();
}
