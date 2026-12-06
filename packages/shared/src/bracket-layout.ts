export const BRACKET_MATCH_HEIGHT = 52;

export type BracketRoundBout = {
  id: string;
  round_number: number;
  bout_order: number;
  source_bout_a_id?: string | null;
  source_bout_b_id?: string | null;
};

export type BracketRoundColumn<T extends BracketRoundBout = BracketRoundBout> = {
  roundNumber: number;
  label: string;
  bouts: T[];
};

export function getRoundShortLabel(
  roundNumber: number,
  maxRound: number,
  boutsInRound: number
): string {
  if (roundNumber === maxRound) return "F";
  if (maxRound >= 3 && roundNumber === maxRound - 1) return "SF";
  if (maxRound >= 4 && roundNumber === maxRound - 2) return "QF";
  if (boutsInRound >= 16) return "R32";
  if (boutsInRound >= 8) return "R16";
  if (boutsInRound >= 4) return "R8";
  return `R${roundNumber}`;
}

export function getMatchGameLabel(roundLabel: string, boutOrder: number): string {
  return `${roundLabel} · Game ${boutOrder}`;
}

export function getBracketMatchMarginTop(
  roundNumber: number,
  indexInRound: number
): number {
  const unit = BRACKET_MATCH_HEIGHT / 2;
  return ((2 * indexInRound + 1) * Math.pow(2, roundNumber - 1) - 1) * unit;
}

export function getBracketTreeHeight(firstRoundCount: number, maxRound: number): number {
  if (firstRoundCount === 0 || maxRound === 0) return BRACKET_MATCH_HEIGHT;
  return firstRoundCount * BRACKET_MATCH_HEIGHT * Math.pow(2, maxRound - 1);
}

export function organizeBoutsByRound<T extends BracketRoundBout>(
  bouts: T[]
): { maxRound: number; rounds: BracketRoundColumn<T>[]; treeHeight: number } {
  if (bouts.length === 0) {
    return { maxRound: 0, rounds: [], treeHeight: BRACKET_MATCH_HEIGHT };
  }

  const maxRound = Math.max(...bouts.map((b) => b.round_number));
  const byRound = new Map<number, T[]>();

  for (const bout of bouts) {
    const list = byRound.get(bout.round_number) ?? [];
    list.push(bout);
    byRound.set(bout.round_number, list);
  }

  const rounds: BracketRoundColumn<T>[] = [];
  for (let roundNumber = 1; roundNumber <= maxRound; roundNumber++) {
    const roundBouts = (byRound.get(roundNumber) ?? []).sort(
      (a, b) => a.bout_order - b.bout_order
    );
    rounds.push({
      roundNumber,
      label: getRoundShortLabel(roundNumber, maxRound, roundBouts.length),
      bouts: roundBouts,
    });
  }

  const firstRoundCount = byRound.get(1)?.length ?? 1;
  const treeHeight = getBracketTreeHeight(firstRoundCount, maxRound);

  return { maxRound, rounds, treeHeight };
}

export type BracketListItem = {
  id: string;
  name: string;
  format: string;
  status: string;
  scheduled_date: string | null;
  created_at: string;
  gender: string | null;
  event_id: string;
  age_category_id: string | null;
  weight_class_id: string | null;
  age_category?: {
    name: string;
    birth_year_from?: number | null;
    birth_year_to?: number | null;
  } | null;
  weight_class?: { name: string; gender?: string | null } | null;
  event?: {
    id: string;
    name: string;
    date: string;
    venue?: string | null;
    status: string;
  } | null;
};

export function formatFixtureBracketName(parts: {
  categoryName: string;
  gender: string;
  weightClassName: string;
  birthYearFrom?: number | null;
  birthYearTo?: number | null;
}): string {
  const base = `${parts.categoryName} ${parts.gender} ${parts.weightClassName}`.trim();
  const from = parts.birthYearFrom;
  const to = parts.birthYearTo;
  if (from != null && to != null) {
    const minYear = Math.min(from, to);
    const maxYear = Math.max(from, to);
    return `${base} (${minYear}/${maxYear})`;
  }
  return base;
}

export function getBracketDisplayName(bracket: BracketListItem): string {
  const categoryName = bracket.age_category?.name;
  const weightName = bracket.weight_class?.name;
  const gender = bracket.gender ?? bracket.weight_class?.gender;

  if (categoryName && weightName && gender) {
    return formatFixtureBracketName({
      categoryName,
      gender,
      weightClassName: weightName,
      birthYearFrom: bracket.age_category?.birth_year_from,
      birthYearTo: bracket.age_category?.birth_year_to,
    });
  }

  return bracket.name;
}

function formatBirthYearRange(
  birthYearFrom?: number | null,
  birthYearTo?: number | null
): string | null {
  if (birthYearFrom == null || birthYearTo == null) return null;
  const minYear = Math.min(birthYearFrom, birthYearTo);
  const maxYear = Math.max(birthYearFrom, birthYearTo);
  return `${minYear}/${maxYear}`;
}

export type BracketDisplayGroup = {
  key: string;
  title: string;
  subtitle: string;
  brackets: BracketListItem[];
};

export type EventBracketGroup = {
  key: string;
  eventId: string;
  title: string;
  subtitle: string;
  eventStatus: string;
  sections: BracketDisplayGroup[];
};

export function groupBracketsForDisplay(brackets: BracketListItem[]): BracketDisplayGroup[] {
  const groups = new Map<string, BracketDisplayGroup>();

  for (const bracket of brackets) {
    const categoryName = bracket.age_category?.name ?? "General";
    const weightName = bracket.weight_class?.name ?? "Open weight";
    const gender = bracket.gender ?? bracket.weight_class?.gender ?? "";
    const birthYears = formatBirthYearRange(
      bracket.age_category?.birth_year_from,
      bracket.age_category?.birth_year_to
    );
    const key = `${categoryName}::${gender}::${weightName}::${birthYears ?? ""}`;

    if (!groups.has(key)) {
      const subtitleParts = [gender, weightName, birthYears ? `(${birthYears})` : null].filter(
        Boolean
      );
      groups.set(key, {
        key,
        title: categoryName,
        subtitle: subtitleParts.join(" · "),
        brackets: [],
      });
    }
    groups.get(key)!.brackets.push(bracket);
  }

  return Array.from(groups.values()).sort((a, b) =>
    `${a.title}${a.subtitle}`.localeCompare(`${b.title}${b.subtitle}`)
  );
}

export function groupBracketsByEvent(brackets: BracketListItem[]): EventBracketGroup[] {
  const byEvent = new Map<string, BracketListItem[]>();

  for (const bracket of brackets) {
    const eventId = bracket.event_id ?? bracket.event?.id ?? "unknown";
    const list = byEvent.get(eventId) ?? [];
    list.push(bracket);
    byEvent.set(eventId, list);
  }

  const eventGroups: EventBracketGroup[] = [];

  for (const [eventId, eventBrackets] of byEvent) {
    const sample = eventBrackets[0];
    const event = sample.event;
    const title = event?.name ?? "Unlinked event";
    const subtitleParts = [
      event?.date,
      event?.venue ?? undefined,
      event?.status ? event.status.replace(/_/g, " ") : undefined,
    ].filter(Boolean);

    eventGroups.push({
      key: eventId,
      eventId,
      title,
      subtitle: subtitleParts.join(" · "),
      eventStatus: event?.status ?? "draft",
      sections: groupBracketsForDisplay(eventBrackets),
    });
  }

  return eventGroups.sort((a, b) => {
    const dateA = a.sections[0]?.brackets[0]?.event?.date ?? "";
    const dateB = b.sections[0]?.brackets[0]?.event?.date ?? "";
    if (dateA !== dateB) return dateB.localeCompare(dateA);
    return a.title.localeCompare(b.title);
  });
}

// ---------------------------------------------------------------------------
// Tournament tree layout (poster-style bracket: one box per fighter slot,
// pairs joined by a bracket line that feeds the next round's slot).
// ---------------------------------------------------------------------------

/** Column name by distance from the final, e.g. 5 rounds → Round of 32, 16, QF, SF, Final. */
export function getRoundFullLabel(roundNumber: number, maxRound: number): string {
  const fromFinal = maxRound - roundNumber;
  if (fromFinal <= 0) return "Final";
  if (fromFinal === 1) return "Semi-final";
  if (fromFinal === 2) return "Quarter-final";
  return `Round of ${2 ** (fromFinal + 1)}`;
}

export type BracketTreeDims = {
  boxWidth: number;
  boxHeight: number;
  columnGap: number;
  /** Vertical gap between the two slot boxes of one first-appearance bout. */
  pairGap: number;
  /** Vertical gap between bouts (room for the game label / actions). */
  groupGap: number;
  /** Space reserved at the top for the round header bars. */
  headerHeight: number;
};

export const DEFAULT_BRACKET_TREE_DIMS: BracketTreeDims = {
  boxWidth: 184,
  boxHeight: 48,
  columnGap: 40,
  pairGap: 14,
  groupGap: 52,
  headerHeight: 44,
};

export type BracketTreeColumn = {
  /** Round number, or null for the trailing winner column. */
  roundNumber: number | null;
  label: string;
  x: number;
};

export type BracketTreeSlot = {
  boutId: string;
  slot: "a" | "b";
  x: number;
  /** Vertical centre of the slot box. */
  centerY: number;
};

export type BracketTreeBoutLayout = {
  boutId: string;
  roundNumber: number;
  column: number;
  centerY: number;
  slotA: BracketTreeSlot;
  slotB: BracketTreeSlot;
};

export type BracketTreeLine = { x1: number; y1: number; x2: number; y2: number };

export type BracketTreeLayout = {
  columns: BracketTreeColumn[];
  bouts: BracketTreeBoutLayout[];
  /** Winner box fed by the final, when the tree has a single final. */
  champion: { x: number; centerY: number; sourceBoutId: string } | null;
  lines: BracketTreeLine[];
  width: number;
  height: number;
  dims: BracketTreeDims;
};

/**
 * Lays out a knockout tree. Every slot box sits in its bout's round column; a
 * slot fed by an earlier bout is vertically centred on that bout's pair, so the
 * connector runs straight across. Slots with no source (first-round fighters,
 * byes entering later) get their own row, so nothing overlaps.
 */
export function computeBracketTreeLayout<T extends BracketRoundBout>(
  bouts: T[],
  options: { showChampion?: boolean; dims?: Partial<BracketTreeDims> } = {}
): BracketTreeLayout {
  const dims = { ...DEFAULT_BRACKET_TREE_DIMS, ...options.dims };
  const { boxWidth, boxHeight, columnGap, pairGap, groupGap, headerHeight } = dims;

  if (bouts.length === 0) {
    return { columns: [], bouts: [], champion: null, lines: [], width: 0, height: 0, dims };
  }

  const byId = new Map(bouts.map((b) => [b.id, b]));
  const sourceOf = (bout: T, slot: "a" | "b") => {
    const id = slot === "a" ? bout.source_bout_a_id : bout.source_bout_b_id;
    return id && byId.has(id) ? id : null;
  };

  const consumers = new Map<string, string>();
  for (const bout of bouts) {
    for (const slot of ["a", "b"] as const) {
      const src = sourceOf(bout, slot);
      if (src) consumers.set(src, bout.id);
    }
  }

  const maxRound = Math.max(...bouts.map((b) => b.round_number));

  const roots = bouts
    .filter((b) => !consumers.has(b.id))
    .sort((a, b) => b.round_number - a.round_number || a.bout_order - b.bout_order);

  const showChampion =
    (options.showChampion ?? true) && roots.length === 1 && roots[0].round_number === maxRound;

  const columnX = (index: number) => index * (boxWidth + columnGap);

  let cursor = headerHeight;
  let lastLeafBoutId: string | null = null;
  const allocLeaf = (boutId: string) => {
    const gap = lastLeafBoutId === boutId ? pairGap : groupGap;
    const center = cursor + gap + boxHeight / 2;
    cursor = center + boxHeight / 2;
    lastLeafBoutId = boutId;
    return center;
  };

  const placed = new Map<string, BracketTreeBoutLayout>();
  const visiting = new Set<string>();

  const place = (bout: T): number => {
    const done = placed.get(bout.id);
    if (done) return done.centerY;
    visiting.add(bout.id);
    const column = bout.round_number - 1;
    const slotY = (slot: "a" | "b") => {
      const src = sourceOf(bout, slot);
      if (src && !visiting.has(src)) return place(byId.get(src)!);
      return allocLeaf(bout.id);
    };
    const ya = slotY("a");
    const yb = slotY("b");
    const centerY = (ya + yb) / 2;
    placed.set(bout.id, {
      boutId: bout.id,
      roundNumber: bout.round_number,
      column,
      centerY,
      slotA: { boutId: bout.id, slot: "a", x: columnX(column), centerY: ya },
      slotB: { boutId: bout.id, slot: "b", x: columnX(column), centerY: yb },
    });
    visiting.delete(bout.id);
    return centerY;
  };

  for (const root of roots) place(root);
  // Anything unreachable (malformed data / cycles) still gets drawn.
  for (const bout of [...bouts].sort((a, b) => a.round_number - b.round_number || a.bout_order - b.bout_order)) {
    place(bout);
  }

  const columns: BracketTreeColumn[] = [];
  for (let round = 1; round <= maxRound; round++) {
    columns.push({ roundNumber: round, label: getRoundFullLabel(round, maxRound), x: columnX(round - 1) });
  }

  const finalBout = showChampion ? placed.get(roots[0].id)! : null;
  const champion = finalBout
    ? { x: columnX(maxRound), centerY: finalBout.centerY, sourceBoutId: finalBout.boutId }
    : null;
  if (champion) columns.push({ roundNumber: null, label: "Winner", x: champion.x });

  const lines: BracketTreeLine[] = [];
  for (const layout of placed.values()) {
    const consumerId = consumers.get(layout.boutId);
    let targetX: number | null = null;
    if (consumerId) targetX = placed.get(consumerId)!.slotA.x;
    else if (champion && champion.sourceBoutId === layout.boutId) targetX = champion.x;
    if (targetX === null) continue;

    const right = layout.slotA.x + boxWidth;
    const mid = right + columnGap / 2;
    const ya = layout.slotA.centerY;
    const yb = layout.slotB.centerY;
    lines.push({ x1: right, y1: ya, x2: mid, y2: ya });
    lines.push({ x1: right, y1: yb, x2: mid, y2: yb });
    lines.push({ x1: mid, y1: Math.min(ya, yb), x2: mid, y2: Math.max(ya, yb) });
    lines.push({ x1: mid, y1: layout.centerY, x2: targetX, y2: layout.centerY });
  }

  const columnCount = columns.length;
  return {
    columns,
    bouts: [...placed.values()],
    champion,
    lines,
    width: columnCount * boxWidth + Math.max(0, columnCount - 1) * columnGap,
    height: cursor + groupGap / 2,
    dims,
  };
}
