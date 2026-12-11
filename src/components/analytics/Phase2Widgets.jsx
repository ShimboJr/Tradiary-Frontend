/**
 * components/analytics/Phase2Widgets.jsx
 * Phase 2 pro analytics cards:
 *  - TradiaryScoreCard   (0–100 composite score + 6-axis RadarChart)
 *  - RollingTrendCard    (5T / 10T / 20T rolling Win Rate & Expectancy)
 *  - DayHourHeatmapCard  (Day-of-Week × Hour P&L matrix in user timezone)
 *  - TradeEfficiencyCard (Automated MFE / MAE scatter + sync button)
 */

import React, { useMemo, useState, useEffect } from 'react';
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  LineChart, Line, ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell,
} from 'recharts';
import {
  Award, Activity, Grid3X3, Crosshair, RefreshCw, Sparkles,
} from 'lucide-react';
import { formatCurrency, formatPnL } from '@/utils/format';

const fmtN = (n, d = 2) =>
  n == null ? '—' : new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

const fmtPct = (n) => (n == null ? '—' : `${fmtN(n, 1)}%`);

const Skeleton = ({ h = 'h-48' }) => <div className={`skeleton rounded-xl ${h}`} />;

// ═══════════════════════════════════════════════════════════════════════════════
// 1. Tradiary Score (0–100 + 6-Axis Radar)
// ═══════════════════════════════════════════════════════════════════════════════

export function TradiaryScoreCard({ scoreData, colors, isLoading }) {
  const gradeTone =
    scoreData?.overall >= 85 ? 'bg-[var(--brand-cyan-subtle)] text-[var(--brand-cyan)] border-[var(--brand-cyan)]/40' :
    scoreData?.overall >= 70 ? 'bg-[var(--brand-indigo-subtle)] text-[var(--brand-indigo)] border-[var(--brand-indigo)]/40' :
    scoreData?.overall >= 50 ? 'bg-[var(--warning-subtle)] text-[var(--warning)] border-[var(--warning)]/40' :
    'bg-[var(--surface-100)] text-[var(--text-muted)] border-[var(--border)]';

  return (
    <div className="card flex flex-col">
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Award size={15} className="text-[var(--brand-indigo)] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">Tradiary Score</h2>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">6-axis performance fingerprint</p>
          </div>
        </div>
        {scoreData && (
          <div className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${gradeTone}`}>
            <span className="font-num">{Math.round(scoreData.overall)}/100</span>
            <span>· {scoreData.grade}</span>
          </div>
        )}
      </div>

      {isLoading ? (
        <Skeleton h="h-60" />
      ) : !scoreData ? (
        <div className="flex flex-1 min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-border)] px-4 text-center">
          <Award size={22} className="text-[var(--color-text-muted)] opacity-40" />
          <p className="text-xs text-[var(--color-text-muted)]">Log closed trades to calculate your Tradiary Score</p>
        </div>
      ) : (
        <div className="flex flex-col flex-1 justify-between">
          <ResponsiveContainer width="100%" height={215}>
            <RadarChart data={scoreData.axes} outerRadius="72%">
              <PolarGrid stroke={colors.grid} />
              <PolarAngleAxis
                dataKey="axis"
                tick={{ fontSize: 10, fill: colors.text }}
              />
              <PolarRadiusAxis
                angle={30}
                domain={[0, 100]}
                tick={false}
                axisLine={false}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const item = payload[0]?.payload;
                  return (
                    <div
                      className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                      style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                    >
                      <p className="font-semibold" style={{ color: colors.text }}>{item.axis}</p>
                      <p className="font-num font-bold" style={{ color: colors.brand }}>
                        Score: {Math.round(item.score)} / 100
                      </p>
                      <p className="font-num" style={{ color: colors.text }}>
                        Actual: {item.rawLabel}
                      </p>
                    </div>
                  );
                }}
              />
              <Radar
                name="Score"
                dataKey="score"
                stroke={colors.brand}
                fill={colors.brand}
                fillOpacity={0.28}
                strokeWidth={2}
              />
            </RadarChart>
          </ResponsiveContainer>

          <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[var(--color-border)] text-xs">
            <div className="rounded-lg bg-[var(--surface-100)] border border-[var(--color-border)] px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">Strongest</p>
              <p className="font-semibold text-[var(--brand-cyan)] truncate mt-0.5">
                {scoreData.strongestAxis?.axis}{' '}
                <span className="font-num text-[11px]">({Math.round(scoreData.strongestAxis?.score || 0)})</span>
              </p>
            </div>
            <div className="rounded-lg bg-[var(--surface-100)] border border-[var(--color-border)] px-2.5 py-2">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">Focus Area</p>
              <p className="font-semibold text-[var(--warning)] truncate mt-0.5">
                {scoreData.weakestAxis?.axis}{' '}
                <span className="font-num text-[11px]">({Math.round(scoreData.weakestAxis?.score || 0)})</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. Rolling Performance Trend (Last 5 / 10 / 20 Trades)
// ═══════════════════════════════════════════════════════════════════════════════

const WINDOWS = [5, 10, 20];

export function RollingTrendCard({ tradeSequence, colors, isLoading, currency }) {
  const count = tradeSequence?.length || 0;
  const [windowSize, setWindowSize] = useState(10);
  const [metric, setMetric]         = useState('winRate'); // 'winRate' | 'expectancy'

  // Auto-step down window size if user has fewer trades than selected window
  useEffect(() => {
    if (count >= 5 && count < windowSize) {
      setWindowSize(count >= 10 ? 10 : 5);
    }
  }, [count, windowSize]);

  const effectiveWindow = count >= windowSize ? windowSize : count >= 5 ? 5 : null;

  const series = useMemo(() => {
    if (!effectiveWindow || !tradeSequence?.length) return [];
    const out = [];
    let sumPnl = 0;
    let sumWins = 0;

    for (let i = 0; i < tradeSequence.length; i++) {
      const t = tradeSequence[i];
      sumPnl  += t.pnl;
      sumWins += t.pnl > 0 ? 1 : 0;

      if (i >= effectiveWindow) {
        const drop = tradeSequence[i - effectiveWindow];
        sumPnl  -= drop.pnl;
        sumWins -= drop.pnl > 0 ? 1 : 0;
      }

      if (i >= effectiveWindow - 1) {
        out.push({
          tradeNum:   `#${t.index}`,
          date:       t.date,
          winRate:    Number(((sumWins / effectiveWindow) * 100).toFixed(1)),
          expectancy: Number((sumPnl / effectiveWindow).toFixed(2)),
        });
      }
    }
    return out;
  }, [tradeSequence, effectiveWindow]);

  const latest = series[series.length - 1];

  return (
    <div className="card flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Activity size={15} className="text-[var(--brand-cyan)] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">
              Rolling Performance
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)] truncate">
              {effectiveWindow
                ? `Trailing ${effectiveWindow}-trade ${metric === 'winRate' ? 'win rate' : 'avg P&L'}`
                : 'Spot edge decay or momentum shifts'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Metric toggle */}
          <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--surface-100)] p-0.5 text-[11px]">
            {[
              { id: 'winRate',    label: 'Win %'   },
              { id: 'expectancy', label: 'Avg P&L' },
            ].map((m) => (
              <button
                key={m.id}
                onClick={() => setMetric(m.id)}
                className={`rounded-md px-2 py-0.5 font-medium transition-colors ${
                  metric === m.id
                    ? 'bg-[var(--brand-indigo)] text-white'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Window toggle */}
          <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--surface-100)] p-0.5 text-[11px]">
            {WINDOWS.map((w) => {
              const disabled = count < w;
              return (
                <button
                  key={w}
                  disabled={disabled}
                  onClick={() => setWindowSize(w)}
                  className={`rounded-md px-1.5 py-0.5 font-num font-medium transition-colors ${
                    effectiveWindow === w
                      ? 'bg-[var(--brand-cyan-subtle)] text-[var(--brand-cyan)]'
                      : disabled
                        ? 'opacity-35 cursor-not-allowed text-[var(--color-text-muted)]'
                        : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {w}T
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {isLoading ? (
        <Skeleton h="h-60" />
      ) : series.length === 0 ? (
        <div className="flex flex-1 min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-border)] px-4 text-center">
          <Activity size={22} className="text-[var(--color-text-muted)] opacity-40" />
          <p className="text-xs text-[var(--color-text-muted)]">
            Need at least 5 closed trades in this period to compute rolling trends ({count}/5).
          </p>
        </div>
      ) : (
        <div className="flex flex-col flex-1 justify-between">
          <ResponsiveContainer width="100%" height={215}>
            <LineChart data={series} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
              <XAxis
                dataKey="tradeNum"
                tick={{ fontSize: 10, fill: colors.text }}
                tickLine={false}
                axisLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fontSize: 10, fill: colors.text }}
                tickLine={false}
                axisLine={false}
                domain={metric === 'winRate' ? [0, 100] : ['auto', 'auto']}
                tickFormatter={(v) => (metric === 'winRate' ? `${v}%` : fmtN(v, 0))}
                width={48}
              />
              <ReferenceLine
                y={metric === 'winRate' ? 50 : 0}
                stroke={colors.text}
                strokeDasharray="4 2"
                opacity={0.5}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0]?.payload;
                  return (
                    <div
                      className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                      style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                    >
                      <p className="font-semibold" style={{ color: colors.text }}>
                        Trade {pt.tradeNum} · {pt.date}
                      </p>
                      <p className="font-num font-medium" style={{ color: colors.cyan }}>
                        Rolling Win Rate ({effectiveWindow}T): {fmtPct(pt.winRate)}
                      </p>
                      <p
                        className="font-num font-medium"
                        style={{ color: pt.expectancy >= 0 ? colors.gain : colors.loss }}
                      >
                        Rolling Avg P&amp;L ({effectiveWindow}T): {formatPnL(pt.expectancy, currency)}
                      </p>
                    </div>
                  );
                }}
              />
              <Line
                type="linear"
                dataKey={metric}
                stroke={metric === 'winRate' ? colors.cyan : colors.brand}
                strokeWidth={2}
                dot={series.length <= 25 ? { r: 2.5, strokeWidth: 0, fill: metric === 'winRate' ? colors.cyan : colors.brand } : false}
                activeDot={{ r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>

          {latest && (
            <div className="flex items-center justify-between pt-2.5 border-t border-[var(--color-border)] text-xs">
              <span className="text-[var(--color-text-muted)]">
                Latest {effectiveWindow}-trade window
              </span>
              <div className="flex items-center gap-3 font-num font-semibold">
                <span className="text-[var(--brand-cyan)]">{fmtPct(latest.winRate)} WR</span>
                <span className={latest.expectancy >= 0 ? 'text-[var(--color-gain-text)]' : 'text-[var(--color-loss-text)]'}>
                  {formatPnL(latest.expectancy, currency)} / trade
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. Day × Hour P&L Heatmap Matrix
// ═══════════════════════════════════════════════════════════════════════════════

const ALL_DAYS = [
  { dow: 2, label: 'Mon' },
  { dow: 3, label: 'Tue' },
  { dow: 4, label: 'Wed' },
  { dow: 5, label: 'Thu' },
  { dow: 6, label: 'Fri' },
  { dow: 7, label: 'Sat' },
  { dow: 1, label: 'Sun' },
];
const HOURS = Array.from({ length: 24 }, (_, i) => i);

export function DayHourHeatmapCard({ cells, timezone, isLoading, currency }) {
  const [hovered, setHovered] = useState(null);

  const { cellMap, maxAbs, visibleDays } = useMemo(() => {
    const map = new Map();
    let max = 0;
    let hasSat = false;
    let hasSun = false;

    for (const c of cells || []) {
      map.set(`${c.dow}-${c.hour}`, c);
      if (Math.abs(c.pnl) > max) max = Math.abs(c.pnl);
      if (c.dow === 7) hasSat = true;
      if (c.dow === 1) hasSun = true;
    }

    const days = ALL_DAYS.filter((d) => {
      if (d.dow === 7) return hasSat;
      if (d.dow === 1) return hasSun;
      return true;
    });

    return { cellMap: map, maxAbs: max, visibleDays: days };
  }, [cells]);

  const hasData = (cells?.length || 0) > 0;

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <Grid3X3 size={15} className="text-[var(--brand-indigo)] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Day × Hour P&amp;L Heatmap
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Entry time pockets in {timezone}
            </p>
          </div>
        </div>

        {/* Live cell inspector */}
        <div className="text-xs font-num min-h-[22px] flex items-center">
          {hovered ? (
            <div className="inline-flex items-center gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--surface-100)] px-2.5 py-1">
              <span className="font-sans font-semibold text-[var(--color-text-primary)]">
                {hovered.dayLabel} {String(hovered.hour).padStart(2, '0')}:00
              </span>
              <span className={hovered.pnl >= 0 ? 'text-[var(--color-gain-text)] font-bold' : 'text-[var(--color-loss-text)] font-bold'}>
                {formatPnL(hovered.pnl, currency)}
              </span>
              <span className="text-[var(--color-text-muted)]">
                {fmtPct(hovered.winRate)} · {hovered.tradeCount} trade{hovered.tradeCount === 1 ? '' : 's'}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-[11px] text-[var(--color-text-muted)]">
              <span>Loss</span>
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(239, 68, 68, 0.85)' }} />
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(239, 68, 68, 0.35)' }} />
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--surface-100)] border border-[var(--color-border)]" />
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(34, 197, 94, 0.35)' }} />
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(34, 197, 94, 0.85)' }} />
              <span>Gain</span>
            </div>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton h="h-44" />
      ) : !hasData ? (
        <div className="flex h-36 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-border)] text-center px-4">
          <Grid3X3 size={22} className="text-[var(--color-text-muted)] opacity-40" />
          <p className="text-xs text-[var(--color-text-muted)]">Log closed trades to populate your day-by-hour heatmap</p>
        </div>
      ) : (
        <div className="overflow-x-auto pb-1">
          <div className="min-w-[640px] space-y-1.5">
            {/* Hour header */}
            <div className="grid gap-1" style={{ gridTemplateColumns: '42px repeat(24, minmax(0, 1fr))' }}>
              <span />
              {HOURS.map((h) => (
                <span key={h} className="text-center text-[9px] font-num text-[var(--color-text-muted)]">
                  {String(h).padStart(2, '0')}
                </span>
              ))}
            </div>

            {/* Day rows */}
            {visibleDays.map((day) => (
              <div
                key={day.dow}
                className="grid gap-1 items-center"
                style={{ gridTemplateColumns: '42px repeat(24, minmax(0, 1fr))' }}
              >
                <span className="text-[11px] font-medium text-[var(--color-text-secondary)] pr-1 text-right">
                  {day.label}
                </span>
                {HOURS.map((h) => {
                  const cell = cellMap.get(`${day.dow}-${h}`);
                  if (!cell) {
                    return (
                      <div
                        key={h}
                        className="h-7 rounded bg-[var(--surface-100)] border border-[var(--color-border)]/40"
                      />
                    );
                  }
                  const intensity = maxAbs > 0 ? Math.max(0.22, Math.min(0.92, Math.abs(cell.pnl) / maxAbs)) : 0.4;
                  const bg = cell.pnl >= 0
                    ? `rgba(34, 197, 94, ${intensity.toFixed(2)})`
                    : `rgba(239, 68, 68, ${intensity.toFixed(2)})`;

                  return (
                    <button
                      type="button"
                      key={h}
                      onMouseEnter={() => setHovered({ ...cell, dayLabel: day.label })}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => setHovered({ ...cell, dayLabel: day.label })}
                      onBlur={() => setHovered(null)}
                      className="h-7 rounded flex items-center justify-center text-[9px] font-num font-bold text-white transition-transform hover:scale-110 hover:z-10 focus:outline-none focus:ring-1 focus:ring-[var(--brand-indigo)]"
                      style={{ backgroundColor: bg }}
                      title={`${day.label} ${String(h).padStart(2, '0')}:00 — ${formatPnL(cell.pnl, currency)} (${cell.tradeCount} trades)`}
                    >
                      {cell.tradeCount}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// 4. Trade Efficiency — Automated MFE / MAE
// ═══════════════════════════════════════════════════════════════════════════════

export function TradeEfficiencyCard({
  excursionStats,
  colors,
  isLoading,
  currency,
  syncing,
  onSync,
}) {
  const [mode, setMode] = useState('mae'); // 'mae' | 'mfe'

  const computed    = excursionStats?.computedCount || 0;
  const pending     = excursionStats?.pendingCount || 0;
  const unavailable = excursionStats?.unavailableCount || 0;
  const scatter     = excursionStats?.scatter || [];

  const scatterData = useMemo(
    () =>
      scatter.map((pt) => ({
        ...pt,
        xVal: mode === 'mae' ? Math.abs(pt.maePnl) : pt.mfePnl,
      })),
    [scatter, mode]
  );

  return (
    <div className="card">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          <Crosshair size={15} className="text-[var(--brand-cyan)] shrink-0" />
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Trade Efficiency (MFE / MAE)
            </h2>
            <p className="text-[11px] text-[var(--color-text-muted)]">
              Stop-loss tightness &amp; profit capture from historical candle excursions
              {computed > 0 ? ` · ${computed} analyzed` : ''}
              {pending > 0 ? ` · ${pending} pending` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {computed > 0 && (
            <div className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--surface-100)] p-0.5 text-[11px]">
              <button
                onClick={() => setMode('mae')}
                className={`rounded-md px-2.5 py-0.5 font-medium transition-colors ${
                  mode === 'mae'
                    ? 'bg-[var(--brand-indigo)] text-white'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                MAE vs P&amp;L
              </button>
              <button
                onClick={() => setMode('mfe')}
                className={`rounded-md px-2.5 py-0.5 font-medium transition-colors ${
                  mode === 'mfe'
                    ? 'bg-[var(--brand-indigo)] text-white'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                MFE vs P&amp;L
              </button>
            </div>
          )}

          {(pending > 0 || unavailable > 0) && (
            <button
              onClick={() => onSync(pending === 0 && unavailable > 0)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--brand-indigo)]/50 bg-[var(--brand-indigo-subtle)] px-3 py-1 text-xs font-medium text-[var(--brand-indigo)] hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} />
              {syncing
                ? 'Analyzing candles…'
                : pending > 0
                  ? `Analyze ${Math.min(pending, 25)} trade${pending === 1 ? '' : 's'}`
                  : 'Retry unavailable'}
            </button>
          )}
        </div>
      </div>

      {isLoading ? (
        <Skeleton h="h-52" />
      ) : computed === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border)] py-10 px-4 text-center">
          <Sparkles size={24} className="text-[var(--brand-cyan)] opacity-70" />
          <div className="space-y-1 max-w-md">
            <p className="text-sm font-medium text-[var(--color-text-primary)]">
              {pending > 0
                ? `${pending} closed trade${pending === 1 ? '' : 's'} ready for MFE / MAE analysis`
                : 'No excursion data available yet'}
            </p>
            <p className="text-xs text-[var(--color-text-muted)]">
              Tradiary scans candle highs &amp; lows during each trade using your cached market data to measure how far trades went against you (MAE) and how much peak profit you captured (MFE).
            </p>
          </div>
          {pending > 0 && (
            <button
              onClick={() => onSync(false)}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--brand-indigo)] px-4 py-2 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
            >
              <RefreshCw size={13} className={syncing ? 'animate-spin' : ''} />
              {syncing ? 'Analyzing…' : `Run MFE / MAE Analysis`}
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-center">
          {/* KPI stats column */}
          <div className="grid grid-cols-2 gap-2.5">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-100)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Profit Capture
              </p>
              <p className="text-lg font-bold font-num text-[var(--brand-cyan)] mt-0.5">
                {excursionStats.avgMfeCapturePct != null ? `${excursionStats.avgMfeCapturePct}%` : '—'}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
                of peak MFE on winners
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-100)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Left on Table
              </p>
              <p className="text-lg font-bold font-num text-[var(--warning)] mt-0.5">
                {formatCurrency(excursionStats.totalLeftOnTable, currency)}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
                peak unrealized giveback
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-100)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Avg Winner MAE
              </p>
              <p className="text-lg font-bold font-num text-[var(--color-loss-text)] mt-0.5">
                {excursionStats.avgWinnerMaePnl != null
                  ? formatPnL(excursionStats.avgWinnerMaePnl, currency)
                  : '—'}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
                {excursionStats.avgWinnerMaeR != null
                  ? `${excursionStats.avgWinnerMaeR}R avg heat`
                  : 'heat survived by winners'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-100)] p-3">
              <p className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)]">
                Green → Red
              </p>
              <p className="text-lg font-bold font-num text-[var(--color-text-primary)] mt-0.5">
                {excursionStats.winnersTurnedLosers}
              </p>
              <p className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
                winners turned losers
              </p>
            </div>
          </div>

          {/* Scatter plot */}
          <div className="lg:col-span-2">
            <p className="text-[11px] text-[var(--color-text-muted)] mb-1.5">
              {mode === 'mae'
                ? 'X-axis: Max Adverse Excursion (heat taken) · Y-axis: Realized P&L'
                : 'X-axis: Max Favorable Excursion (peak profit reached) · Y-axis: Realized P&L'}
            </p>
            <ResponsiveContainer width="100%" height={200}>
              <ScatterChart margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
                <XAxis
                  type="number"
                  dataKey="xVal"
                  name={mode === 'mae' ? 'MAE' : 'MFE'}
                  tick={{ fontSize: 10, fill: colors.text }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => fmtN(v, 0)}
                />
                <YAxis
                  type="number"
                  dataKey="pnl"
                  name="Realized P&L"
                  tick={{ fontSize: 10, fill: colors.text }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => fmtN(v, 0)}
                  width={54}
                />
                <ReferenceLine y={0} stroke={colors.text} opacity={0.4} />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0]?.payload;
                    return (
                      <div
                        className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                        style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                      >
                        <p className="font-semibold" style={{ color: colors.text }}>
                          {pt.symbol} · <span className="capitalize">{pt.direction}</span>
                        </p>
                        <p className="font-num font-bold" style={{ color: pt.pnl >= 0 ? colors.gain : colors.loss }}>
                          Realized: {formatPnL(pt.pnl, currency)}
                        </p>
                        <p className="font-num" style={{ color: colors.gain }}>
                          Peak MFE: {formatPnL(pt.mfePnl, currency)}
                          {pt.mfeR != null ? ` (+${pt.mfeR}R)` : ''}
                        </p>
                        <p className="font-num" style={{ color: colors.loss }}>
                          Worst MAE: {formatPnL(pt.maePnl, currency)}
                          {pt.maeR != null ? ` (${pt.maeR}R)` : ''}
                        </p>
                        {pt.capturePct != null && (
                          <p className="font-num" style={{ color: colors.cyan }}>
                            Capture: {pt.capturePct}%
                          </p>
                        )}
                      </div>
                    );
                  }}
                />
                <Scatter data={scatterData} fill={colors.brand}>
                  {scatterData.map((entry, i) => (
                    <Cell
                      key={i}
                      fill={entry.pnl >= 0 ? colors.gain : colors.loss}
                      fillOpacity={0.8}
                    />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

