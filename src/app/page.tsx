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
        <div className="space-y-4 py-4">
          <div className="skeleton-shimmer h-10 w-64 rounded-xl bg-slate-200/80" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="skeleton-shimmer h-32 rounded-2xl bg-white ring-1 ring-slate-200" />
            ))}
          </div>
        </div>
      }
    >
      <OverviewContent />
    </Suspense>
  );
}
