import { Suspense } from 'react';
import { fetchDashboardBundle } from '@/lib/demo-data';
import { InvoicesClient } from './InvoicesClient';

async function InvoicesContent() {
  const bundle = await fetchDashboardBundle();
  return (
    <InvoicesClient
      initialInvoices={bundle.invoices}
      initialBuyers={bundle.buyers}
    />
  );
}

export default function InvoicesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-4">
          <div className="skeleton-shimmer h-10 w-64 rounded-xl bg-slate-200/80" />
          <div className="skeleton-shimmer h-72 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      }
    >
      <InvoicesContent />
    </Suspense>
  );
}
