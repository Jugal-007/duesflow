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
        <div className="space-y-4 py-6">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-800/70" />
          <div className="h-72 animate-pulse rounded-2xl bg-slate-900/80" />
        </div>
      }
    >
      <InvoicesContent />
    </Suspense>
  );
}
