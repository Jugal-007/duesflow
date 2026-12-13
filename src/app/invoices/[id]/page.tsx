import { Suspense } from 'react';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { fetchDashboardBundle } from '@/lib/demo-data';
import { InvoiceDetailClient } from './InvoiceDetailClient';

function computeDaysSince(issueDate: string): number {
  return Math.max(
    0,
    Math.floor((Date.now() - new Date(issueDate).getTime()) / 86400000)
  );
}

async function resolveAppUrl(): Promise<string> {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && !configured.includes('localhost')) {
    return configured.replace(/\/$/, '');
  }
  const hdrs = await headers();
  const host = hdrs.get('x-forwarded-host') || hdrs.get('host');
  const proto = hdrs.get('x-forwarded-proto') || 'http';
  if (host) {
    return `${proto}://${host}`;
  }
  return configured || 'http://localhost:3000';
}

async function InvoiceDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [bundle, appUrl] = await Promise.all([
    fetchDashboardBundle(),
    resolveAppUrl(),
  ]);
  const invoice = bundle.invoices.find((inv) => inv.id === id);

  if (!invoice) {
    notFound();
  }

  return (
    <InvoiceDetailClient
      initialInvoice={invoice}
      appUrl={appUrl}
      daysSinceIssue={computeDaysSince(invoice.issue_date)}
    />
  );
}

export default function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-4">
          <div className="skeleton-shimmer h-12 w-72 rounded-xl bg-slate-200/80" />
          <div className="skeleton-shimmer h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      }
    >
      <InvoiceDetailContent params={params} />
    </Suspense>
  );
}
