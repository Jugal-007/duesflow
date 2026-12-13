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
    <div className="w-64 rounded-xl border border-slate-700/90 bg-slate-900/95 p-3.5 text-xs shadow-2xl">
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <span className="font-semibold text-white">
          Day {point.day} • {point.label}
        </span>
        <span
          className={`font-mono font-bold tabular-nums ${
            point.isCrunch ? 'text-rose-400' : 'text-emerald-400'
          }`}
        >
          {formatINR(point.balance)}
        </span>
      </div>

      {point.events.length > 0 ? (
        <ul className="mt-2 space-y-1.5">
          {point.events.map((ev, idx) => (
            <li key={`${ev.title}-${idx}`} className="flex items-center justify-between gap-2">
              <span className="truncate text-slate-300">{ev.title}</span>
              <span
                className={`shrink-0 font-mono font-semibold tabular-nums ${
                  ev.type === 'inflow' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {ev.type === 'inflow' ? '+' : '-'}
                {formatINR(ev.amount)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[11px] text-slate-400">No inflows or outflows scheduled.</p>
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
        <AreaChart data={series} margin={{ top: 16, right: 16, left: 8, bottom: 8 }}>
          <defs>
            <linearGradient id="cashflowStroke" x1="0" y1="0" x2="0" y2="1">
              <stop offset={zeroOffset} stopColor="#6366f1" stopOpacity={1} />
              <stop offset={zeroOffset} stopColor="#f43f5e" stopOpacity={1} />
            </linearGradient>
            <linearGradient id="cashflowFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset={0} stopColor="#6366f1" stopOpacity={0.32} />
              <stop offset={zeroOffset} stopColor="#6366f1" stopOpacity={0.04} />
              <stop offset={zeroOffset} stopColor="#f43f5e" stopOpacity={0.14} />
              <stop offset={1} stopColor="#f43f5e" stopOpacity={0.42} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
          <XAxis
            dataKey="label"
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            interval={4}
          />
          <YAxis
            stroke="#64748b"
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            tickFormatter={(val: number) =>
              val === 0 ? '₹0' : `${val < 0 ? '-' : ''}₹${Math.abs(Math.round(val / 1000))}k`
            }
          />
          <Tooltip content={<CustomCashFlowTooltip />} />
          <ReferenceLine
            y={0}
            stroke="#f43f5e"
            strokeDasharray="5 5"
            strokeWidth={1.5}
          />
          <Area
            type="monotone"
            dataKey="balance"
            stroke="url(#cashflowStroke)"
            strokeWidth={2.5}
            fill="url(#cashflowFill)"
            activeDot={{ r: 5, fill: '#ffffff', stroke: '#6366f1', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export default CashFlowChart;
