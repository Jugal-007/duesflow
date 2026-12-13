import type { Buyer, Expense, Invoice } from '@/types/database';

export type DynamicPricingMode =
  | 'EARLY_DISCOUNT'
  | 'STANDARD'
  | 'OVERDUE_STATUTORY'
  | 'OVERDUE_STANDARD';

export interface DynamicPriceInput {
  amount: number;
  paidAmount?: number;
  daysSinceIssue: number;
  creditDays: number;
  earlyDiscountPct?: number;
  earlyDiscountDays?: number;
  udyamRegistered: boolean;
  rbiBankRate?: number;
}

export interface DynamicPriceResult {
  principal: number;
  discount: number;
  statutoryInterest: number;
  payable: number;
  overdueDays: number;
  annualStatutoryRatePct: number;
  mode: DynamicPricingMode;
}

export function calculateDynamicPrice(input: DynamicPriceInput): DynamicPriceResult {
  const {
    amount,
    paidAmount = 0,
    daysSinceIssue,
    creditDays,
    earlyDiscountPct = 2,
    earlyDiscountDays = 10,
    udyamRegistered,
    rbiBankRate = 6.25,
  } = input;

  const principal = Math.max(0, amount - paidAmount);
  const annualStatutoryRatePct = udyamRegistered ? 3 * rbiBankRate : 0;

  if (principal === 0) {
    return {
      principal: 0,
      discount: 0,
      statutoryInterest: 0,
      payable: 0,
      overdueDays: 0,
      annualStatutoryRatePct,
      mode: 'STANDARD',
    };
  }

  if (daysSinceIssue <= earlyDiscountDays) {
    const discount = Math.round(principal * (earlyDiscountPct / 100));
    return {
      principal,
      discount,
      statutoryInterest: 0,
      payable: Math.max(0, principal - discount),
      overdueDays: 0,
      annualStatutoryRatePct,
      mode: 'EARLY_DISCOUNT',
    };
  }

  if (daysSinceIssue <= creditDays) {
    return {
      principal,
      discount: 0,
      statutoryInterest: 0,
      payable: principal,
      overdueDays: 0,
      annualStatutoryRatePct,
      mode: 'STANDARD',
    };
  }

  const overdueDays = daysSinceIssue - creditDays;

  if (udyamRegistered) {
    const monthlyRate = (3 * rbiBankRate) / 100 / 12;
    const totalPayable = principal * Math.pow(1 + monthlyRate, overdueDays / 30);
    const statutoryInterest = Math.round(totalPayable - principal);

    return {
      principal,
      discount: 0,
      statutoryInterest,
      payable: Math.round(totalPayable),
      overdueDays,
      annualStatutoryRatePct,
      mode: 'OVERDUE_STATUTORY',
    };
  }

  return {
    principal,
    discount: 0,
    statutoryInterest: 0,
    payable: principal,
    overdueDays,
    annualStatutoryRatePct: 0,
    mode: 'OVERDUE_STANDARD',
  };
}

export interface TaxImpactResult {
  eligible: boolean;
  disallowedExpense: number;
  estimatedBuyerTaxHit: number;
  statutoryInterestNonDeductible: boolean;
  summary: string;
}

export function calculate37_2_gImpact(params: {
  amount: number;
  paidAmount?: number;
  udyamRegistered: boolean;
}): TaxImpactResult {
  const { amount, paidAmount = 0, udyamRegistered } = params;

  if (!udyamRegistered) {
    return {
      eligible: false,
      disallowedExpense: 0,
      estimatedBuyerTaxHit: 0,
      statutoryInterestNonDeductible: false,
      summary:
        'Udyam registration is required to enforce Section 37(2)(g) tax disallowance and 3x RBI statutory interest.',
    };
  }

  const disallowedExpense = Math.max(0, amount - paidAmount);
  const estimatedBuyerTaxHit = Math.round(disallowedExpense * 0.3);

  return {
    eligible: true,
    disallowedExpense,
    estimatedBuyerTaxHit,
    statutoryInterestNonDeductible: true,
    summary:
      'Unpaid MSME dues past 45 days are disallowed as a tax deduction for the buyer under Section 37(2)(g) (formerly Section 43B(h)), and MSMED statutory interest is strictly non-deductible.',
  };
}

export type BuyerRiskTier = 'green' | 'amber' | 'red';

export interface BuyerScoreResult {
  score: number;
  tier: BuyerRiskTier;
  label: string;
  recommendation: string;
}

export function calculateBuyerScore(params: {
  avgDelayDays: number;
  disputeCount: number;
}): BuyerScoreResult {
  const { avgDelayDays, disputeCount } = params;
  const score = Math.max(
    0,
    Math.min(100, Math.round(100 - avgDelayDays * 2.5 - disputeCount * 15))
  );

  if (score >= 80) {
    return {
      score,
      tier: 'green',
      label: 'Reliable',
      recommendation: 'Safe for standard credit terms',
    };
  }

  if (score >= 50) {
    return {
      score,
      tier: 'amber',
      label: 'Slow Payer',
      recommendation: 'Require Delivery Handshake',
    };
  }

  return {
    score,
    tier: 'red',
    label: 'High Risk',
    recommendation: 'Demand Early-Pay or AutoPay Mandate',
  };
}

export interface CashFlowEvent {
  type: 'inflow' | 'outflow';
  title: string;
  amount: number;
  buyerName?: string;
}

export interface CashFlowDayPoint {
  day: number;
  date: string;
  label: string;
  inflow: number;
  outflow: number;
  balance: number;
  isCrunch: boolean;
  events: CashFlowEvent[];
}

export interface CashCrunchAlert {
  day: number;
  date: string;
  label: string;
  shortfallAmount: number;
  projectedBalance: number;
  triggerExpense: string | null;
  culpritInvoice: {
    invoiceNo: string;
    buyerName: string;
    amount: number;
    dueDate: string;
    expectedArrivalDate: string;
    avgDelayDays: number;
  } | null;
}

export interface CashFlowForecastResult {
  series: CashFlowDayPoint[];
  crunchAlert: CashCrunchAlert | null;
  startingBalance: number;
  endingBalance: number;
}

function toISODateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateOnly(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function addDaysLocal(base: Date, days: number): Date {
  const copy = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

function formatShortDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

export function calculateCashFlowForecast(params: {
  currentCashBalance: number;
  invoices: Array<Invoice & { buyer?: Buyer | null }>;
  expenses: Expense[];
  startDate?: Date;
}): CashFlowForecastResult {
  const { currentCashBalance, invoices, expenses, startDate = new Date() } = params;
  const baseDate = new Date(
    startDate.getFullYear(),
    startDate.getMonth(),
    startDate.getDate()
  );

  const scheduledInflows = invoices
    .filter((inv) => inv.status !== 'paid' && inv.amount - inv.paid_amount > 0)
    .map((inv) => {
      const avgDelay = Math.max(0, inv.buyer?.avg_delay_days ?? 0);
      const dueDateObj = parseDateOnly(inv.due_date);
      const expectedArrivalObj = addDaysLocal(dueDateObj, avgDelay);
      return {
        invoice: inv,
        buyerName: inv.buyer?.name ?? 'Buyer',
        avgDelayDays: avgDelay,
        unpaidAmount: Math.max(0, inv.amount - inv.paid_amount),
        dueDateStr: toISODateOnly(dueDateObj),
        expectedArrivalStr: toISODateOnly(expectedArrivalObj),
      };
    });

  const normalizedExpenses = expenses.map((exp) => ({
    ...exp,
    dueDateStr: toISODateOnly(parseDateOnly(exp.due_date)),
  }));

  let runningBalance = currentCashBalance;
  const series: CashFlowDayPoint[] = [];
  let crunchAlert: CashCrunchAlert | null = null;

  for (let day = 0; day < 30; day++) {
    const currentDate = addDaysLocal(baseDate, day);
    const dateKey = toISODateOnly(currentDate);
    const label = formatShortDate(currentDate);
    const events: CashFlowEvent[] = [];

    let dayInflow = 0;
    for (const item of scheduledInflows) {
      if (item.expectedArrivalStr === dateKey) {
        dayInflow += item.unpaidAmount;
        events.push({
          type: 'inflow',
          title: `${item.invoice.invoice_no} (${item.buyerName})`,
          amount: item.unpaidAmount,
          buyerName: item.buyerName,
        });
      }
    }

    let dayOutflow = 0;
    let largestOutflowTitle: string | null = null;
    let largestOutflowAmount = 0;
    for (const exp of normalizedExpenses) {
      if (exp.dueDateStr === dateKey) {
        dayOutflow += exp.amount;
        events.push({
          type: 'outflow',
          title: exp.title,
          amount: exp.amount,
        });
        if (exp.amount > largestOutflowAmount) {
          largestOutflowAmount = exp.amount;
          largestOutflowTitle = exp.title;
        }
      }
    }

    runningBalance += dayInflow - dayOutflow;
    const isCrunch = runningBalance < 0;

    if (isCrunch && !crunchAlert) {
      const delayedCulprit =
        scheduledInflows.find(
          (item) => item.dueDateStr <= dateKey && item.expectedArrivalStr > dateKey
        ) ??
        scheduledInflows.find((item) => item.expectedArrivalStr > dateKey) ??
        null;

      crunchAlert = {
        day,
        date: dateKey,
        label,
        shortfallAmount: Math.abs(Math.round(runningBalance)),
        projectedBalance: Math.round(runningBalance),
        triggerExpense: largestOutflowTitle,
        culpritInvoice: delayedCulprit
          ? {
              invoiceNo: delayedCulprit.invoice.invoice_no,
              buyerName: delayedCulprit.buyerName,
              amount: delayedCulprit.unpaidAmount,
              dueDate: delayedCulprit.dueDateStr,
              expectedArrivalDate: delayedCulprit.expectedArrivalStr,
              avgDelayDays: delayedCulprit.avgDelayDays,
            }
          : null,
      };
    }

    series.push({
      day,
      date: dateKey,
      label,
      inflow: Math.round(dayInflow),
      outflow: Math.round(dayOutflow),
      balance: Math.round(runningBalance),
      isCrunch,
      events,
    });
  }

  return {
    series,
    crunchAlert,
    startingBalance: Math.round(currentCashBalance),
    endingBalance: series[series.length - 1]?.balance ?? Math.round(currentCashBalance),
  };
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}
