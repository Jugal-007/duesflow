import { Suspense } from 'react';
import { fetchDashboardBundle } from '@/lib/demo-data';
import { OverviewClient } from './OverviewClient';

async function OverviewContent() {
  const bundle = await fetchDashboardBundle();
  return (
    <OverviewClient
      initialInvoices={bundle.invoices}
      initialExpenses={bundle.expenses}
      isFallback={bundle.isFallback}
    />
  );
}

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-6">
          <div className="h-10 w-64 animate-pulse rounded-xl bg-slate-800/70" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-32 animate-pulse rounded-2xl bg-slate-900/80" />
            ))}
          </div>
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
