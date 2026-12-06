import { BracketPreviewPanel } from "@/components/BracketPreviewPanel";

export default async function BracketPreviewPage({
  searchParams,
}: {
  searchParams: Promise<{ players?: string }>;
}) {
  const { players } = await searchParams;
  return <BracketPreviewPanel players={players} backHref="/fixtures" />;
}
