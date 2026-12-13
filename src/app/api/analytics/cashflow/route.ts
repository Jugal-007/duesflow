import { fetchDashboardBundle } from '@/lib/demo-data';
import { calculateCashFlowForecast } from '@/lib/finance';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const bundle = await fetchDashboardBundle();
    const forecast = calculateCashFlowForecast({
      currentCashBalance: bundle.workspace.current_cash_balance,
      invoices: bundle.invoices,
      expenses: bundle.expenses,
    });

    return NextResponse.json({
      workspace: bundle.workspace,
      invoices: bundle.invoices,
      expenses: bundle.expenses,
      forecast,
      isFallback: bundle.isFallback,
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Failed to compute cash-flow analytics.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
