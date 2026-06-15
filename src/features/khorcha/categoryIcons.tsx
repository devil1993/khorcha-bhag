/**
 * Curated lucide-react icon registry for spend categories.
 *
 * Categories store an icon as a plain string (see {@link Category.icon}) so the
 * data layer stays serialisable. This module maps those strings back to the
 * concrete React components and offers the choices used by the category editor.
 */
import {
  Utensils,
  ShoppingBasket,
  Bus,
  House,
  ShoppingBag,
  HeartPulse,
  Clapperboard,
  CircleDollarSign,
  Coffee,
  Plane,
  Car,
  Fuel,
  Gift,
  GraduationCap,
  Dumbbell,
  PawPrint,
  Baby,
  Shirt,
  Smartphone,
  Plug,
  Wifi,
  PiggyBank,
  Wine,
  Pizza,
  Tag,
  type LucideIcon,
} from 'lucide-react';

/**
 * Icon-name → component map. Names mirror lucide's kebab-case ids so they read
 * naturally in data and match {@link starterCategories}.
 */
const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils,
  'shopping-basket': ShoppingBasket,
  bus: Bus,
  house: House,
  'shopping-bag': ShoppingBag,
  'heart-pulse': HeartPulse,
  clapperboard: Clapperboard,
  'circle-dollar-sign': CircleDollarSign,
  coffee: Coffee,
  plane: Plane,
  car: Car,
  fuel: Fuel,
  gift: Gift,
  'graduation-cap': GraduationCap,
  dumbbell: Dumbbell,
  'paw-print': PawPrint,
  baby: Baby,
  shirt: Shirt,
  smartphone: Smartphone,
  plug: Plug,
  wifi: Wifi,
  'piggy-bank': PiggyBank,
  wine: Wine,
  pizza: Pizza,
  tag: Tag,
};

/** Used when a stored icon name is unknown (e.g. data from an older version). */
const FALLBACK_ICON: LucideIcon = Tag;

/** Names offered in the category editor's icon picker, ordered for browsing. */
export const ICON_CHOICES: string[] = Object.keys(ICONS);

/**
 * Swatch palette for the category editor. Pulls from the brand-adjacent
 * "alpona" colours plus a few complementary hues for variety.
 */
export const COLOR_CHOICES: string[] = [
  '#ef5a48', // terracotta
  '#dc4332', // terracotta-deep
  '#f59e0b', // turmeric
  '#d97706', // turmeric-deep
  '#0d9488', // brand teal
  '#0f766e', // brand teal-deep
  '#14b8a6', // brand teal-bright
  '#6366f1', // indigo
  '#8b5cf6', // violet
  '#ec4899', // pink
  '#64748b', // slate
  '#0ea5e9', // sky
];

/** Resolve an icon name to its component, falling back gracefully. */
export function iconFor(name: string): LucideIcon {
  return ICONS[name] ?? FALLBACK_ICON;
}

/**
 * Renders a category's icon at the given size and colour. Colour defaults to
 * `currentColor` so the icon inherits surrounding text styling when omitted.
 */
export function CategoryIcon({
  name,
  color = 'currentColor',
  size = 20,
  className,
}: {
  name: string;
  color?: string;
  size?: number;
  className?: string;
}) {
  const Icon = iconFor(name);
  return <Icon size={size} color={color} className={className} aria-hidden />;
}
