'use client';

import React, { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatINR, type CashFlowDayPoint } from '@/lib/finance';

export interface CashFlowChartProps {
  series: CashFlowDayPoint[];
}

interface TooltipPayloadItem {
  payload?: CashFlowDayPoint;
}

function CustomCashFlowTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: TooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0 || !payload[0].payload) {
    return null;
  }

  const point = payload[0].payload;

  return (
    <div className="w-64 rounded-xl border border-slate-200 bg-white p-3.5 text-xs shadow-xl">
      <div className="flex items-center justify-between border-b border-slate-100 pb-2">
        <span className="font-semibold text-slate-900">
          Day {point.day} · {point.label}
        </span>
        <span
          className={`font-mono font-bold tabular-nums ${
            point.isCrunch ? 'text-rose-600' : 'text-emerald-600'
          }`}
        >
          {formatINR(point.balance)}
        </span>
      </div>

      {point.events.length > 0 ? (
        <ul className="mt-2 space-y-1.5">
          {point.events.map((ev, idx) => (
            <li key={`${ev.title}-${idx}`} className="flex items-center justify-between gap-2">
              <span className="truncate text-slate-600">{ev.title}</span>
              <span
                className={`shrink-0 font-mono font-semibold tabular-nums ${
                  ev.type === 'inflow' ? 'text-emerald-600' : 'text-rose-600'
                }`}
              >
                {ev.type === 'inflow' ? '+' : '-'}
                {formatINR(ev.amount)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[11px] text-slate-500">No inflows or outflows scheduled.</p>
      )}
    </div>
  );
}

export function CashFlowChart({ series }: CashFlowChartProps) {
  const zeroOffset = useMemo(() => {
    if (series.length === 0) return 1;
    const maxVal = Math.max(...series.map((d) => d.balance));
    const minVal = Math.min(...series.map((d) => d.balance));
    if (maxVal <= 0) return 0;
    if (minVal >= 0) return 1;
    return maxVal / (maxVal - minVal);
  }, [series]);

  return (
    <div className="h-80 w-full min-w-0">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={series} margin={{ top: 16, right: 16, left: 4, bottom: 8 }}>
          <defs>
            <linearGradient id="cashflowStroke" x1="0" y1="0" x2="0" y2="1">
              <stop offset={zeroOffset} stopColor="#059669" stopOpacity={1} />
              <stop offset={zeroOffset} stopColor="#e11d48" stopOpacity={1} />
            </linearGradient>
            <linearGradient id="cashflowFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset={0} stopColor="#059669" stopOpacity={0.22} />
              <stop offset={zeroOffset} stopColor="#059669" stopOpacity={0.03} />
              <stop offset={zeroOffset} stopColor="#e11d48" stopOpacity={0.12} />
              <stop offset={1} stopColor="#e11d48" stopOpacity={0.32} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="label"
            stroke="#94a3b8"
            tick={{ fill: '#64748b', fontSize: 11 }}
            interval={4}
          />
          <YAxis
            stroke="#94a3b8"
            tick={{ fill: '#64748b', fontSize: 11 }}
            tickFormatter={(val: number) =>
              val === 0 ? '₹0' : `${val < 0 ? '-' : ''}₹${Math.abs(Math.round(val / 1000))}k`
            }
          />
          <Tooltip content={<CustomCashFlowTooltip />} />
          <ReferenceLine
            y={0}
            stroke="#e11d48"
            strokeDasharray="5 5"
            strokeWidth={1.5}
          />
          <Area
            type="monotone"
            dataKey="balance"
            stroke="url(#cashflowStroke)"
            strokeWidth={2.5}
            fill="url(#cashflowFill)"
            activeDot={{ r: 5, fill: '#059669', stroke: '#ffffff', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default CashFlowChart;
