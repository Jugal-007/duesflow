import { Suspense } from 'react';
import { fetchDashboardBundle } from '@/lib/demo-data';
import { CashFlowClient } from './CashFlowClient';

async function CashFlowContent() {
  const bundle = await fetchDashboardBundle();
  return (
    <CashFlowClient
      initialInvoices={bundle.invoices}
      initialExpenses={bundle.expenses}
    />
  );
}

export default function CashFlowPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4 py-4">
          <div className="skeleton-shimmer h-10 w-72 rounded-xl bg-slate-200/80" />
          <div className="skeleton-shimmer h-80 rounded-2xl bg-white ring-1 ring-slate-200" />
        </div>
      }
    >
      <CashFlowContent />
    </Suspense>
  );
}
