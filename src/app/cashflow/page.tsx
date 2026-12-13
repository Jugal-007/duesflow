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
        <div className="space-y-4 py-6">
          <div className="h-10 w-72 animate-pulse rounded-xl bg-slate-800/70" />
          <div className="h-80 animate-pulse rounded-2xl bg-slate-900/80" />
        </div>
      }
    >
      <CashFlowContent />
    </Suspense>
  );
}
