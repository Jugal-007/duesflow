import { Suspense } from 'react';
import { fetchDashboardBundle } from '@/lib/demo-data';
import { BuyersClient } from './BuyersClient';

async function BuyersContent() {
  const bundle = await fetchDashboardBundle();
  return (
    <BuyersClient
      initialBuyers={bundle.buyers}
      initialInvoices={bundle.invoices}
    />
  );
}

export default function BuyersPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 gap-5 py-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="skeleton-shimmer h-56 rounded-2xl bg-white ring-1 ring-slate-200" />
          ))}
        </div>
      }
    >
      <BuyersContent />
    </Suspense>
  );
}
