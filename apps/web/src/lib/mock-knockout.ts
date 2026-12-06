import {
  generateProgressiveKnockoutBracket,
  resolveInitialBoutStatus,
  type Bout,
  type Bracket,
  type Fighter,
} from "@boutforge/shared";
import { MOCK_BRACKET, MOCK_CLUB, MOCK_FIGHTERS_60KG } from "./mock-data";

/**
 * Demo-only knockout brackets of any size, built with the real bracket
 * generator so the layout can be checked without touching a database.
 * Used by /demo/fixtures/preview (any count) and /demo/fixtures/bracket-demo-21.
 */

export const MIN_PREVIEW_FIGHTERS = 2;
export const MAX_PREVIEW_FIGHTERS = 128;

const FIRST_NAMES = [
  "Aarav", "Vihaan", "Ishaan", "Kabir", "Reyansh", "Advik", "Dhruv", "Arnav",
  "Shaurya", "Ayaan", "Krish", "Atharv", "Rudra", "Vivaan", "Parth", "Laksh",
  "Yuvraj", "Harsh", "Om", "Tanish", "Samar", "Nikhil", "Pranav", "Rohit",
];
const LAST_NAMES = [
  "Menon", "Reddy", "Kapoor", "Joshi", "Pillai", "Bose", "Chatterjee", "Kulkarni",
  "Naidu", "Varma", "Hegde", "Saxena", "Banerjee", "Thakur", "Gowda", "Mishra",
  "Shetty", "Pandey", "Chauhan", "Bhat", "Rathore", "Iyer", "Desai", "Nair",
];
const CLUBS = [
  "Warriors Academy",
  "YBBC",
  "Loco Scheme Boxing",
  "NBA Boxing Academy",
  "Golden Boys",
  "Iron Fist Club",
];

export function clampPreviewFighterCount(value: unknown, fallback = 21): number {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_PREVIEW_FIGHTERS, Math.max(MIN_PREVIEW_FIGHTERS, n));
}

function mockFighters(count: number): Fighter[] {
  const template = MOCK_FIGHTERS_60KG[0];
  return Array.from({ length: count }, (_, i) => ({
    ...template,
    id: `fp-${i + 1}`,
    first_name: FIRST_NAMES[i % FIRST_NAMES.length],
    // Walk last names at a different pace so names stay unique up to 576.
    last_name: LAST_NAMES[(i + Math.floor(i / FIRST_NAMES.length)) % LAST_NAMES.length],
    affiliation_name: CLUBS[i % CLUBS.length],
    wins: 0,
    losses: 0,
    draws: 0,
    last_bout_at: null,
  }));
}

export function buildMockKnockout(
  count: number,
  id = `bracket-preview-${count}`
): { bracket: Bracket; bouts: Bout[]; fighters: Fighter[] } {
  const fighters = mockFighters(clampPreviewFighterCount(count));
  const generated = generateProgressiveKnockoutBracket(
    fighters.map((f) => ({
      id: f.id,
      first_name: f.first_name,
      last_name: f.last_name,
      dob: f.dob,
      gender: f.gender,
      weight_kg: f.weight_kg,
      wins: f.wins,
      losses: f.losses,
      draws: f.draws,
      last_bout_at: f.last_bout_at,
    }))
  );

  const bracket: Bracket = {
    ...MOCK_BRACKET,
    id,
    name: `Sample bracket · ${fighters.length} fighters`,
    status: "draft",
    scheduled_date: null,
    bye_fighter_id: generated.byeFighterId,
  };

  const boutId = (order: number) => `${id}-b${order}`;
  const fighterById = new Map(fighters.map((f) => [f.id, f]));

  // Same order → id wiring as insertBracketBoutsFromPreview in @boutforge/api.
  const bouts: Bout[] = generated.bouts.map((preview) => ({
    id: boutId(preview.bout_order),
    bracket_id: bracket.id,
    event_id: bracket.event_id,
    club_id: MOCK_CLUB.id,
    fighter_a_id: preview.fighter_a_id,
    fighter_b_id: preview.fighter_b_id,
    round_number: preview.round_number,
    bout_order: preview.bout_order,
    winner_advances_to_bout_id: preview.winner_advances_to_order
      ? boutId(preview.winner_advances_to_order)
      : null,
    source_bout_a_id: preview.source_bout_a_order ? boutId(preview.source_bout_a_order) : null,
    source_bout_b_id: preview.source_bout_b_order ? boutId(preview.source_bout_b_order) : null,
    slot_a_type: preview.slot_a_type,
    slot_b_type: preview.slot_b_type,
    status: resolveInitialBoutStatus(preview),
    scheduled_at: null,
    created_at: "",
    fighter_a: preview.fighter_a_id ? fighterById.get(preview.fighter_a_id) : undefined,
    fighter_b: preview.fighter_b_id ? fighterById.get(preview.fighter_b_id) : undefined,
  }));

  return { bracket, bouts, fighters };
}

const demo21 = buildMockKnockout(21, "bracket-demo-21");
export const MOCK_BRACKET_21 = demo21.bracket;
export const MOCK_BOUTS_21 = demo21.bouts;
export const MOCK_FIGHTERS_21 = demo21.fighters;
