import { BracketPreviewPanel } from "@/components/BracketPreviewPanel";

export default async function DemoBracketPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ players?: string }>;
}) {
  const { players } = await searchParams;
  return <BracketPreviewPanel players={players} backHref="/demo/fixtures" />;
}
