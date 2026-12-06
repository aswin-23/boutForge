import Link from "next/link";
import { planFirstRound } from "@boutforge/shared";
import { BracketView } from "@/components/BracketView";
import {
  MAX_PREVIEW_FIGHTERS,
  MIN_PREVIEW_FIGHTERS,
  buildMockKnockout,
  clampPreviewFighterCount,
} from "@/lib/mock-knockout";

/**
 * Enter a fighter count, see the knockout bracket the generator would make.
 * Sample fighters only; nothing is saved. Used by /fixtures/preview and the demo.
 */
export function BracketPreviewPanel({
  players,
  backHref,
}: {
  players: string | undefined;
  backHref: string;
}) {
  const count = clampPreviewFighterCount(players);
  const { bracket, bouts, fighters } = buildMockKnockout(count);
  const plan = planFirstRound(count);
  const rounds = Math.max(...bouts.map((b) => b.round_number));

  return (
    <div className="space-y-4">
      <Link href={backHref} className="no-print text-boxing text-sm hover:underline">
        ← Back to fixtures
      </Link>

      <div className="card no-print space-y-3">
        <div>
          <h1 className="text-xl font-bold text-navy">Bracket preview</h1>
          <p className="text-sm text-gray-500 mt-1">
            Enter a number of fighters to see the knockout bracket that would be generated. Uses
            sample fighter names; nothing is saved.
          </p>
        </div>
        {/* Plain GET form: works without client JS and keeps the count in the URL. */}
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-sm font-medium text-navy">
            Number of fighters
            <input
              type="number"
              name="players"
              min={MIN_PREVIEW_FIGHTERS}
              max={MAX_PREVIEW_FIGHTERS}
              defaultValue={count}
              className="input-field w-32"
              required
            />
          </label>
          <button type="submit" className="btn-primary">
            Show bracket
          </button>
        </form>
        <p className="text-xs text-gray-500">
          {count} fighters · bracket size {plan.bracketSize} · {plan.byeSlots} byes ·{" "}
          {bouts.length} games over {rounds} rounds
        </p>
      </div>

      <BracketView
        key={count}
        bracket={bracket}
        bouts={bouts}
        fighters={fighters}
        canRecord={false}
        canEdit={false}
        isDemo={true}
      />
    </div>
  );
}
