"use client";

import {
  fighterFullName,
  fighterRecord,
  formatFighterWithClub,
  getFighterClubDisplayName,
  computeBracketTreeLayout,
  type Bout,
  type Bracket,
  type Fighter,
} from "@boutforge/shared";
import { reassignBracketFighter, updateBracket } from "@boutforge/api";
import { Check, ChevronDown, Printer, Trophy } from "lucide-react";
import { Tooltip } from "@/components/ui/Tooltip";
import { useCallback, useEffect, useMemo, useState, type CSSProperties } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { createClient } from "@/lib/supabase/client";
import { LoadingOverlay } from "@/components/LoadingOverlay";
import { usePendingLoads } from "@/hooks/usePendingLoads";

const ResultEntryModal = dynamic(
  () => import("./ResultEntryModal").then((mod) => mod.ResultEntryModal),
  { ssr: false }
);

function resolveSlotFighter(
  bout: Bout,
  slot: "a" | "b",
  fighters: Fighter[]
): Fighter | null {
  const embedded = slot === "a" ? bout.fighter_a : bout.fighter_b;
  if (embedded) return embedded;
  const fighterId = slot === "a" ? bout.fighter_a_id : bout.fighter_b_id;
  if (!fighterId) return null;
  return fighters.find((f) => f.id === fighterId) ?? null;
}

function sourceLabel(bout: Bout, bouts: Bout[], slot: "a" | "b"): string {
  const sourceId = slot === "a" ? bout.source_bout_a_id : bout.source_bout_b_id;
  if (!sourceId) return "TBD";
  const source = bouts.find((b) => b.id === sourceId);
  return source ? `Winner · Game ${source.bout_order}` : "TBD";
}

function isAssignmentSlot(bout: Bout, slot: "a" | "b"): boolean {
  const slotType = slot === "a" ? bout.slot_a_type : bout.slot_b_type;
  if (slotType === "winner_of" || slotType === "tbd") return false;
  return slotType === "fighter" || slotType === "bye";
}

function isEditableSlot(bout: Bout, slot: "a" | "b"): boolean {
  if (bout.status === "completed" || bout.status === "pending_fighters") return false;
  return isAssignmentSlot(bout, slot);
}

function getAssignedFighterIds(
  bouts: Bout[],
  exclude?: { boutId: string; slot: "a" | "b" }
): Set<string> {
  const assigned = new Set<string>();

  for (const bout of bouts) {
    for (const slot of ["a", "b"] as const) {
      if (!isAssignmentSlot(bout, slot)) continue;
      const fighterId = slot === "a" ? bout.fighter_a_id : bout.fighter_b_id;
      if (!fighterId) continue;
      if (exclude?.boutId === bout.id && exclude.slot === slot) continue;
      assigned.add(fighterId);
    }
  }

  return assigned;
}

function getRemainingFighters(
  fighters: Fighter[],
  bouts: Bout[],
  boutId: string,
  slot: "a" | "b"
): Fighter[] {
  const currentId = (() => {
    const bout = bouts.find((b) => b.id === boutId);
    if (!bout) return null;
    return slot === "a" ? bout.fighter_a_id : bout.fighter_b_id;
  })();

  const assigned = getAssignedFighterIds(bouts, { boutId, slot });
  return fighters.filter((f) => !assigned.has(f.id) || f.id === currentId);
}

function clearSlot(bout: Bout, slot: "a" | "b"): Bout {
  if (slot === "a") {
    return {
      ...bout,
      fighter_a_id: null,
      fighter_a: undefined,
      slot_a_type: "tbd",
    };
  }
  return {
    ...bout,
    fighter_b_id: null,
    fighter_b: undefined,
    slot_b_type: "tbd",
  };
}

function setSlot(bout: Bout, slot: "a" | "b", fighterId: string | null, fighter?: Fighter): Bout {
  if (slot === "a") {
    return {
      ...bout,
      fighter_a_id: fighterId,
      fighter_a: fighter,
      slot_a_type: fighterId ? "fighter" : "tbd",
      status:
        fighterId && (bout.fighter_b_id || bout.slot_b_type === "bye") ? "scheduled" : bout.status,
    };
  }
  const slotType = bout.slot_b_type === "bye" ? "bye" : fighterId ? "fighter" : "tbd";
  return {
    ...bout,
    fighter_b_id: fighterId,
    fighter_b: fighter,
    slot_b_type: slotType,
    status: fighterId && bout.fighter_a_id ? "scheduled" : bout.status,
  };
}

function applyFighterAssignment(
  bouts: Bout[],
  fighters: Fighter[],
  targetBoutId: string,
  targetSlot: "a" | "b",
  fighterId: string | null
): Bout[] {
  const fighter = fighterId ? fighters.find((f) => f.id === fighterId) : undefined;

  return bouts.map((bout) => {
    let next = bout;

    if (fighterId) {
      if (bout.id !== targetBoutId && isEditableSlot(bout, "a") && bout.fighter_a_id === fighterId) {
        next = clearSlot(next, "a");
      }
      if (bout.id !== targetBoutId && isEditableSlot(bout, "b") && bout.fighter_b_id === fighterId) {
        next = clearSlot(next, "b");
      }
    }

    if (bout.id === targetBoutId) {
      next = setSlot(next, targetSlot, fighterId, fighter);
    }

    return next;
  });
}

function slotDisplayName(
  bout: Bout,
  slot: "a" | "b",
  bouts: Bout[],
  fighters: Fighter[]
): string {
  const slotType = slot === "a" ? bout.slot_a_type : bout.slot_b_type;
  const fighter = resolveSlotFighter(bout, slot, fighters);
  const opponentType = slot === "a" ? bout.slot_b_type : bout.slot_a_type;

  if (slotType === "bye") {
    return fighter ? `${fighterFullName(fighter)} (BYE)` : "BYE";
  }
  if (slotType === "winner_of" && !fighter) return sourceLabel(bout, bouts, slot);
  if (fighter) {
    if (opponentType === "bye") return `${fighterFullName(fighter)} (BYE)`;
    return fighterFullName(fighter);
  }
  return "TBD";
}

function slotClubName(bout: Bout, slot: "a" | "b", fighters: Fighter[]): string | null {
  const fighter = resolveSlotFighter(bout, slot, fighters);
  return fighter ? getFighterClubDisplayName(fighter) : null;
}

function collectBracketParticipants(
  bouts: Bout[],
  fighters: Fighter[],
  byeFighterId?: string | null
): Fighter[] {
  const byId = new Map<string, Fighter>();

  for (const fighter of fighters) {
    byId.set(fighter.id, fighter);
  }

  for (const bout of bouts) {
    if (bout.fighter_a) byId.set(bout.fighter_a.id, bout.fighter_a);
    if (bout.fighter_b) byId.set(bout.fighter_b.id, bout.fighter_b);
    if (bout.fighter_a_id && !byId.has(bout.fighter_a_id)) {
      const match = fighters.find((f) => f.id === bout.fighter_a_id);
      if (match) byId.set(match.id, match);
    }
    if (bout.fighter_b_id && !byId.has(bout.fighter_b_id)) {
      const match = fighters.find((f) => f.id === bout.fighter_b_id);
      if (match) byId.set(match.id, match);
    }
  }

  if (byeFighterId && !byId.has(byeFighterId)) {
    const byeFighter = fighters.find((f) => f.id === byeFighterId);
    if (byeFighter) byId.set(byeFighter.id, byeFighter);
  }

  return [...byId.values()].sort(
    (a, b) =>
      a.last_name.localeCompare(b.last_name) || a.first_name.localeCompare(b.first_name)
  );
}

function slotScoreMark(bout: Bout, slot: "a" | "b"): string {
  if (bout.status !== "completed" || !bout.result?.winner_id) return "";
  const fighterId = slot === "a" ? bout.fighter_a_id : bout.fighter_b_id;
  if (!fighterId) return "";
  return bout.result.winner_id === fighterId ? "W" : "L";
}

function BracketSlotBox({
  bout,
  slot,
  fighters,
  bouts,
  canEdit,
  onAssign,
  style,
}: {
  bout: Bout;
  slot: "a" | "b";
  fighters: Fighter[];
  bouts: Bout[];
  canEdit: boolean;
  onAssign: (boutId: string, slot: "a" | "b", fighterId: string | null) => Promise<void>;
  style: CSSProperties;
}) {
  const [saving, setSaving] = useState(false);
  const fighterId = slot === "a" ? bout.fighter_a_id : bout.fighter_b_id;
  const isComplete = bout.status === "completed";
  const winnerId = bout.result?.winner_id;
  const isWinner = isComplete && !!fighterId && winnerId === fighterId;
  const isLoser = isComplete && !!fighterId && winnerId !== fighterId;
  const editable = canEdit && isEditableSlot(bout, slot);
  const options = useMemo(
    () => getRemainingFighters(fighters, bouts, bout.id, slot),
    [fighters, bouts, bout.id, slot]
  );

  async function handleChange(nextId: string) {
    const value = nextId === "" ? null : nextId;
    setSaving(true);
    try {
      await onAssign(bout.id, slot, value);
    } finally {
      setSaving(false);
    }
  }

  const displayName = slotDisplayName(bout, slot, bouts, fighters);
  const clubName = slotClubName(bout, slot, fighters);
  const isPlaceholder = !resolveSlotFighter(bout, slot, fighters);
  const title = clubName ? `${displayName} · ${clubName}` : displayName;

  return (
    <div
      className={[
        "bracket-slot",
        editable ? "bracket-slot-editable" : "",
        saving ? "opacity-60" : "",
        isWinner ? "bracket-slot-winner" : "",
        isLoser ? "bracket-slot-loser" : "",
      ]
        .filter(Boolean)
        .join(" ")}
      style={style}
    >
      <div className="bracket-slot-name">
        <span className="bracket-slot-text" title={title}>
          <span
            className={[
              "bracket-slot-fighter",
              isPlaceholder ? "bracket-slot-placeholder" : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {editable && isPlaceholder ? "Select fighter…" : displayName}
          </span>
          {clubName ? <span className="bracket-slot-club">{clubName}</span> : null}
        </span>
        {editable ? (
          <>
            <ChevronDown className="bracket-slot-chevron no-print" aria-hidden />
            {/* Invisible native select over the box keeps the poster look while editable. */}
            <select
              className="bracket-slot-select"
              value={fighterId ?? ""}
              disabled={saving}
              onChange={(e) => handleChange(e.target.value)}
              aria-label={`Fighter for game ${bout.bout_order}, ${slot === "a" ? "first" : "second"} corner`}
              title={title}
            >
              <option value="">Select fighter…</option>
              {options.map((f) => (
                <option key={f.id} value={f.id}>
                  {formatFighterWithClub(f)} ({fighterRecord(f)})
                </option>
              ))}
            </select>
          </>
        ) : null}
      </div>
      <div className="bracket-slot-score">{slotScoreMark(bout, slot)}</div>
    </div>
  );
}

function championName(finalBout: Bout | undefined, fighters: Fighter[]) {
  if (!finalBout || finalBout.status !== "completed" || !finalBout.result?.winner_id) return null;
  const winnerId = finalBout.result.winner_id;
  const slot = finalBout.fighter_a_id === winnerId ? "a" : "b";
  const fighter = resolveSlotFighter(finalBout, slot, fighters);
  return fighter
    ? { name: fighterFullName(fighter), club: getFighterClubDisplayName(fighter) }
    : null;
}

function BracketTree({
  bouts,
  fighters,
  canEdit,
  canRecord,
  onAssign,
  onRecord,
}: {
  bouts: Bout[];
  fighters: Fighter[];
  canEdit: boolean;
  canRecord: boolean;
  onAssign: (boutId: string, slot: "a" | "b", fighterId: string | null) => Promise<void>;
  onRecord: (bout: Bout) => void;
}) {
  const layout = useMemo(() => computeBracketTreeLayout(bouts), [bouts]);
  const { boxWidth, boxHeight } = layout.dims;
  const boutById = useMemo(() => new Map(bouts.map((b) => [b.id, b])), [bouts]);
  // Fit the whole tree on one page when printing, in whichever orientation
  // prints it larger (tall bye-heavy trees fit far better in portrait).
  const w = Math.max(layout.width, 1);
  const h = Math.max(layout.height, 1);
  const landscapeZoom = Math.min(1, 1000 / w, 560 / h);
  const portraitZoom = Math.min(1, 700 / w, 860 / h);
  const printOrientation = portraitZoom > landscapeZoom ? "portrait" : "landscape";
  const printZoom = Math.max(landscapeZoom, portraitZoom);
  const champion = layout.champion
    ? championName(boutById.get(layout.champion.sourceBoutId), fighters)
    : null;

  const boxStyle = (x: number, centerY: number): CSSProperties => ({
    left: x,
    top: centerY - boxHeight / 2,
    width: boxWidth,
    height: boxHeight,
  });

  return (
    <div
      className="bracket-canvas"
      data-print-orientation={printOrientation}
      style={
        {
          width: layout.width,
          height: layout.height,
          "--print-zoom": printZoom,
        } as CSSProperties
      }
    >
      <svg
        className="bracket-lines"
        width={layout.width}
        height={layout.height}
        aria-hidden
      >
        {layout.lines.map((line, i) => (
          <line key={i} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
        ))}
      </svg>

      {layout.columns.map((column) => (
        <div
          key={column.label + column.x}
          className="bracket-column-header"
          style={{ left: column.x, top: 0, width: boxWidth }}
        >
          {column.label}
        </div>
      ))}

      {layout.bouts.map((placed) => {
        const bout = boutById.get(placed.boutId);
        if (!bout) return null;
        const top = Math.min(placed.slotA.centerY, placed.slotB.centerY);
        const bottom = Math.max(placed.slotA.centerY, placed.slotB.centerY);
        const isFinal = layout.champion?.sourceBoutId === bout.id;
        const showFinalWord = isFinal && bottom - top - boxHeight >= 56;
        const canEnterResult = canRecord && bout.status === "scheduled";

        return (
          <div key={bout.id}>
            <p
              className="bracket-game-label"
              style={{ left: placed.slotA.x, top: top - boxHeight / 2 - 20, width: boxWidth }}
            >
              Game {bout.bout_order}
            </p>
            <BracketSlotBox
              bout={bout}
              slot="a"
              fighters={fighters}
              bouts={bouts}
              canEdit={canEdit}
              onAssign={onAssign}
              style={boxStyle(placed.slotA.x, placed.slotA.centerY)}
            />
            <BracketSlotBox
              bout={bout}
              slot="b"
              fighters={fighters}
              bouts={bouts}
              canEdit={canEdit}
              onAssign={onAssign}
              style={boxStyle(placed.slotB.x, placed.slotB.centerY)}
            />
            {showFinalWord && (
              <p
                className="bracket-final-word"
                style={{ left: placed.slotA.x, top: placed.centerY - 18, width: boxWidth }}
              >
                Final
              </p>
            )}
            {canEnterResult && (
              <button
                type="button"
                onClick={() => onRecord(bout)}
                className="bracket-enter-result no-print"
                style={{ left: placed.slotA.x, top: bottom + boxHeight / 2 + 4 }}
              >
                Enter result →
              </button>
            )}
          </div>
        );
      })}

      {layout.champion && (
        <div
          className="bracket-slot bracket-slot-champion"
          style={boxStyle(layout.champion.x, layout.champion.centerY)}
        >
          <div className="bracket-slot-name">
            <span className="bracket-slot-text" title={champion?.name ?? "Winner"}>
              <span
                className={[
                  "bracket-slot-fighter",
                  champion ? "" : "bracket-slot-placeholder",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {champion?.name ?? "TBD"}
              </span>
              {champion?.club ? <span className="bracket-slot-club">{champion.club}</span> : null}
            </span>
          </div>
          <div className="bracket-slot-score">
            <Trophy className="h-4 w-4" aria-hidden />
          </div>
        </div>
      )}
    </div>
  );
}

function BracketParticipantTable({
  participants,
  byeFighterId,
}: {
  participants: Fighter[];
  byeFighterId?: string | null;
}) {
  if (participants.length === 0) return null;

  return (
    <div className="bracket-participant-table-wrap mt-10">
      <h2 className="text-sm font-semibold text-navy mb-3 px-3 pt-3 sm:px-4">Registered Fighters</h2>
      <div className="overflow-x-auto">
        <table className="bracket-participant-table w-full text-sm">
          <thead>
            <tr>
              <th className="text-left">#</th>
              <th className="text-left">Fighter</th>
              <th className="text-left">Club</th>
            </tr>
          </thead>
          <tbody>
            {participants.map((fighter, index) => (
              <tr key={fighter.id}>
                <td>{index + 1}</td>
                <td>
                  {fighterFullName(fighter)}
                  {byeFighterId === fighter.id ? " (BYE)" : ""}
                </td>
                <td>{getFighterClubDisplayName(fighter)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BracketView({
  bracket,
  bouts: initialBouts,
  fighters,
  canRecord,
  canEdit = false,
  isDemo = false,
  displayName,
}: {
  bracket: Bracket;
  bouts: Bout[];
  fighters: Fighter[];
  canRecord: boolean;
  canEdit?: boolean;
  isDemo?: boolean;
  displayName?: string;
}) {
  const router = useRouter();
  const supabase = createClient();
  const [bouts, setBouts] = useState(initialBouts);
  const [selectedBout, setSelectedBout] = useState<Bout | null>(null);
  const resolvedDisplayName = displayName ?? bracket.name;
  const [bracketName, setBracketName] = useState(resolvedDisplayName);
  const [savingName, setSavingName] = useState(false);
  const { isPending, start, end } = usePendingLoads();

  useEffect(() => {
    setBouts(initialBouts);
  }, [initialBouts]);

  useEffect(() => {
    setBracketName(resolvedDisplayName);
  }, [resolvedDisplayName]);

  const handleAssign = useCallback(
    async (boutId: string, slot: "a" | "b", fighterId: string | null) => {
      const nextBouts = applyFighterAssignment(bouts, fighters, boutId, slot, fighterId);
      setBouts(nextBouts);

      if (isDemo) return;

      start();
      try {
        await reassignBracketFighter(supabase, bracket.id, boutId, slot, fighterId);
        router.refresh();
      } catch {
        setBouts(bouts);
      } finally {
        end();
      }
    },
    [bouts, bracket.id, end, fighters, isDemo, router, start, supabase]
  );

  const remainingCount = useMemo(() => {
    const assigned = getAssignedFighterIds(bouts);
    return fighters.filter((f) => !assigned.has(f.id)).length;
  }, [bouts, fighters]);

  const participantCount = useMemo(() => {
    return collectBracketParticipants(bouts, fighters, bracket.bye_fighter_id).length;
  }, [bouts, fighters, bracket.bye_fighter_id]);

  const participants = useMemo(
    () => collectBracketParticipants(bouts, fighters, bracket.bye_fighter_id),
    [bouts, fighters, bracket.bye_fighter_id]
  );

  const tournamentTitle =
    participantCount > 0
      ? `${participantCount} Fighter Single Elimination Tournament`
      : bracketName;

  async function saveBracketName() {
    if (isDemo || !canEdit || bracketName.trim() === resolvedDisplayName) return;
    setSavingName(true);
    start();
    try {
      await updateBracket(supabase, bracket.id, { name: bracketName.trim() });
      router.refresh();
    } finally {
      setSavingName(false);
      end();
    }
  }

  return (
    <LoadingOverlay loading={isPending || savingName} label="Updating bracket…">
    <div className="space-y-4">
      <div className="bracket-actions no-print">
        <div className="text-sm text-gray-500 space-y-2 grow">
          {canEdit && (
            <>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  className="input-field text-sm max-w-md"
                  value={bracketName}
                  onChange={(e) => setBracketName(e.target.value)}
                  aria-label="Bracket name"
                />
                <Tooltip label="Save bracket name">
                  <button
                    type="button"
                    className="btn-secondary icon-btn icon-btn-sm"
                    onClick={saveBracketName}
                    disabled={savingName || bracketName.trim() === resolvedDisplayName}
                    aria-label="Save bracket name"
                  >
                    <Check className="h-4 w-4 shrink-0" aria-hidden />
                  </button>
                </Tooltip>
              </div>
              <span>
                {remainingCount} unassigned · {fighters.length} fighters in pool
              </span>
            </>
          )}
        </div>
        <Tooltip label="Print bracket">
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-secondary icon-btn icon-btn-sm"
            aria-label="Print bracket"
          >
            <Printer className="h-4 w-4 shrink-0" aria-hidden />
          </button>
        </Tooltip>
      </div>

      <div id="bracket-print-area" className="bracket-print-sheet p-4 sm:p-6 md:p-10">
        <div className="bracket-title-block">
          <h1 className="bracket-print-title">{tournamentTitle}</h1>
          {participantCount > 0 && bracketName !== tournamentTitle && (
            <p className="bracket-print-subtitle">{bracketName}</p>
          )}
          <p className="bracket-print-meta">
            {bracket.format.replace(/_/g, " ")} · {bracket.status.replace(/_/g, " ")}
            {bracket.scheduled_date ? ` · ${bracket.scheduled_date}` : ""}
          </p>
        </div>

        {bouts.length === 0 ? (
          <p className="text-center text-gray-500">No matches in this bracket yet.</p>
        ) : (
          <>
            <p className="bracket-scroll-hint">Swipe horizontally to view the full bracket →</p>
            <div className="bracket-scroll overflow-x-auto -mx-2 px-2 sm:mx-0 sm:px-0 touch-pan-x">
              <BracketTree
                bouts={bouts}
                fighters={fighters}
                canEdit={canEdit}
                canRecord={canRecord}
                onAssign={handleAssign}
                onRecord={(bout) => setSelectedBout(bout)}
              />
            </div>
          </>
        )}

        <BracketParticipantTable
          participants={participants}
          byeFighterId={bracket.bye_fighter_id}
        />
      </div>

      {canEdit && (
        <p className="text-sm text-gray-500 no-print">
          Dropdowns show only unassigned fighters. Moving a fighter clears them from the previous
          match automatically.
        </p>
      )}

      {selectedBout && !isDemo && (
        <ResultEntryModal
          bout={selectedBout}
          onClose={() => setSelectedBout(null)}
          onRecorded={() => router.refresh()}
        />
      )}
    </div>
    </LoadingOverlay>
  );
}
