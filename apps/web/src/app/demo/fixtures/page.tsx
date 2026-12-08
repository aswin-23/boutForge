import Link from "next/link";
import { MOCK_BRACKETS } from "@/lib/mock-data";

export default function DemoFixturesPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-navy">Fixtures</h1>
        <div className="flex gap-2">
          <Link href="/demo/fixtures/preview" className="btn-secondary whitespace-nowrap">Bracket preview</Link>
          <Link href="/demo/fixtures/new" className="btn-primary whitespace-nowrap">+ Create Fixture</Link>
        </div>
      </div>

      <div className="grid gap-4">
        {MOCK_BRACKETS.map((bracket) => (
          <Link
            key={bracket.id}
            href={`/demo/fixtures/${bracket.id}`}
            className="card hover:border-boxing transition-colors"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-semibold text-navy">{bracket.name}</h3>
                <p className="text-sm text-gray-500 mt-1">
                  {bracket.format.replace("_", " ")} · {bracket.status}
                  {bracket.scheduled_date && ` · ${bracket.scheduled_date}`}
                </p>
              </div>
              <span className="badge shrink-0 bg-blue-100 text-blue-800">{bracket.status}</span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
