import { getBrackets } from "@boutforge/api";
import { canDeleteBracket, canEditPairings } from "@boutforge/shared";
import { FixturesGroupedList } from "@/components/FixturesGroupedList";
import { getAppContext } from "@/lib/app-context";
import { IconAction } from "@/components/ui/IconAction";

export default async function FixturesPage() {
  const { supabase, clubId, membership, isPlatformAdmin } = await getAppContext();
  if (!clubId) return <p>No club</p>;

  const brackets = await getBrackets(supabase, clubId);
  const canEdit = membership ? canEditPairings(membership.role) : false;
  const canDelete = membership ? canDeleteBracket(membership.role, isPlatformAdmin) : false;

  return (
    <div className="space-y-6">
      <div className="page-header">
        <h1 className="page-title">Fixtures</h1>
        <div className="flex shrink-0 items-center gap-2">
          <IconAction
            href="/fixtures/preview"
            label="Preview bracket by fighter count"
            icon="network"
            mode="icon"
          />
          <IconAction
            href="/fixtures/new"
            label="Create fixture"
            icon="plus"
            variant="primary"
            shortLabel="New"
            mode="label"
          />
        </div>
      </div>

      <p className="text-sm text-gray-500 -mt-2">
        Grouped by event, then age category and weight class.
      </p>

      <FixturesGroupedList brackets={brackets} canEdit={canEdit} canDelete={canDelete} />
    </div>
  );
}
