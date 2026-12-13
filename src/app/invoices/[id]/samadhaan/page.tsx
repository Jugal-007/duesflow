import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { fetchDashboardBundle } from '@/lib/demo-data';
import { SamadhaanClient } from './SamadhaanClient';

function computeDaysSince(issueDate: string): number {
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(issueDate).getTime()) / 86400000)
  );
}

async function SamadhaanContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const bundle = await fetchDashboardBundle();
  const invoice = bundle.invoices.find((inv) => inv.id === id);

  if (!invoice) {
    notFound();
  }

  return (
    <SamadhaanClient
      invoice={invoice}
      daysSinceIssue={computeDaysSince(invoice.issue_date)}
    />
  );
}

export default function SamadhaanPacketPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl py-4">
          <div className="skeleton-shimmer h-96 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      }
    >
      <SamadhaanContent params={params} />
    </Suspense>
  );
}
