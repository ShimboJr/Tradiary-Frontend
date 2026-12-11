/**
 * pages/app/DashboardPage.jsx
 * Analytics dashboard: filter bar (date presets, account, strategy, compare period),
 * 2×4 KPI grid, linear Equity Curve with Mistake-Free overlay & trade-aligned period
 * comparison, P&L by period, Execution & Edge row (Long vs Short, Hold Time + Fee Drag,
 * Overtrading / Nth Trade of Day), tabbed Breakdowns (Symbol, Session, Hourly, Strategy,
 * Emotion, Grade, Day of Week, Asset Class, Tag), R-Distribution, linear Drawdown,
 * Duration scatter, and actionable Insights.
 */

import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  format, startOfWeek, startOfMonth, startOfQuarter, startOfYear,
  subMonths, subQuarters,
} from 'date-fns';
import {
  AreaChart, Area, BarChart, Bar,
  ScatterChart, Scatter, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, ReferenceLine, Cell,
} from 'recharts';
import {
  TrendingUp, TrendingDown, GitCompare, Zap, Clock,
  Receipt, ShieldAlert, Layers,
} from 'lucide-react';
import {
  fetchAnalytics, fetchComparisonAnalytics, clearComparison,
  selectAnalytics, selectComparison, selectAnalyticsStatus,
} from '@/features/analytics/analyticsSlice';
import { fetchAccounts, selectAccounts } from '@/features/accounts/accountsSlice';
import { fetchStrategies, selectStrategies } from '@/features/strategies/strategiesSlice';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { selectTheme } from '@/features/ui/uiSlice';
import { toastSuccess, toastError } from '@/features/ui/toastSlice';
import { apiSyncExcursions } from '@/api/analytics';
import { formatCurrency, formatPnL } from '@/utils/format';
import {
  TradiaryScoreCard,
  RollingTrendCard,
  DayHourHeatmapCard,
  TradeEfficiencyCard,
} from '@/components/analytics/Phase2Widgets';

// ─── Theme-aware chart colors ─────────────────────────────────────────────────

function useChartColors(theme) {
  const dark = theme !== 'light';
  return {
    gain:       dark ? '#22C55E' : '#16A34A',
    loss:       dark ? '#EF4444' : '#DC2626',
    brand:      dark ? '#5B6CFF' : '#4F5DF0',
    cyan:       dark ? '#22D3EE' : '#0891B2',
    brand2:     dark ? '#C084FC' : '#A855F7',
    grid:       dark ? '#1E2A44' : '#E2E8F3',
    text:       dark ? '#8A97B2' : '#5B6784',
    bg:         dark ? '#0B1220' : '#FFFFFF',
    tooltip:    dark ? '#111A2E' : '#FFFFFF',
    tooltipBdr: dark ? '#243358' : '#D8E2F0',
  };
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmtN = (n, d = 2) =>
  n == null ? '—' : new Intl.NumberFormat('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }).format(n);

const fmtPct = (n) => (n == null ? '—' : `${fmtN(n, 1)}%`);
const fmtSignedPct = (n) => (n == null ? '—' : `${n > 0 ? '+' : ''}${fmtN(n, 2)}%`);
const today  = () => format(new Date(), 'yyyy-MM-dd');

function fmtDuration(minutes) {
  if (minutes == null || Number.isNaN(minutes)) return '—';
  const m = Math.round(minutes);
  if (m < 1) return '<1m';
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  if (h < 24) return remM > 0 ? `${h}h ${remM}m` : `${h}h`;
  const d = Math.floor(h / 24);
  const remH = h % 24;
  return remH > 0 ? `${d}d ${remH}h` : `${d}d`;
}

const fmtHourLabel = (h) => `${String(h).padStart(2, '0')}:00`;

const EMOTION_META = {
  disciplined: { emoji: '🧘', label: 'Disciplined' },
  confident:   { emoji: '💪', label: 'Confident'   },
  neutral:     { emoji: '😐', label: 'Neutral'     },
  fearful:     { emoji: '😨', label: 'Fearful'     },
  fomo:        { emoji: '😰', label: 'FOMO'        },
  revenge:     { emoji: '😤', label: 'Revenge'     },
};

const DATE_PRESETS = [
  { label: 'Today',      key: 'today',   getRange: () => ({ dateFrom: today(), dateTo: today() }) },
  { label: 'This Week',  key: 'week',    getRange: () => ({ dateFrom: format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'), dateTo: today() }) },
  { label: 'This Month', key: 'month',   getRange: () => ({ dateFrom: format(startOfMonth(new Date()), 'yyyy-MM-dd'), dateTo: today() }) },
  { label: 'This Qtr',   key: 'quarter', getRange: () => ({ dateFrom: format(startOfQuarter(new Date()), 'yyyy-MM-dd'), dateTo: today() }) },
  { label: 'YTD',        key: 'ytd',     getRange: () => ({ dateFrom: format(startOfYear(new Date()), 'yyyy-MM-dd'), dateTo: today() }) },
  { label: 'All Time',   key: 'all',     getRange: () => ({}) },
  { label: 'Custom',     key: 'custom',  getRange: null },
];

const COMPARISON_PRESETS = [
  {
    label: 'Prev Month',
    getRange: () => ({
      dateFrom: format(startOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd'),
      dateTo:   format(new Date(startOfMonth(new Date()).getTime() - 86400000), 'yyyy-MM-dd'),
    }),
  },
  {
    label: 'Prev Qtr',
    getRange: () => ({
      dateFrom: format(startOfQuarter(subQuarters(new Date(), 1)), 'yyyy-MM-dd'),
      dateTo:   format(new Date(startOfQuarter(new Date()).getTime() - 86400000), 'yyyy-MM-dd'),
    }),
  },
];

const BREAKDOWN_TABS = [
  { key: 'symbol',   label: 'By Symbol'      },
  { key: 'session',  label: 'By Session'     },
  { key: 'hour',     label: 'By Hour'        },
  { key: 'strategy', label: 'By Strategy'    },
  { key: 'emotion',  label: 'By Emotion'     },
  { key: 'grade',    label: 'By Grade'       },
  { key: 'dow',      label: 'By Day of Week' },
  { key: 'asset',    label: 'By Asset Class' },
  { key: 'tag',      label: 'By Tag'         },
];

// ─── Skeleton ─────────────────────────────────────────────────────────────────

const Skeleton = ({ h = 'h-32', className = '' }) => (
  <div className={`skeleton rounded-xl ${h} ${className}`} />
);

// ─── Custom chart tooltip ─────────────────────────────────────────────────────

const ChartTooltip = ({ active, payload, label, colors, currency }) => {
  if (!active || !payload?.length) return null;
  return (
    <div
      className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
      style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
    >
      {label != null && <p className="font-semibold mb-1" style={{ color: colors.text }}>{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="font-num font-medium" style={{ color: p.color }}>
          {p.name}: {currency ? formatPnL(p.value, currency) : fmtN(p.value)}
        </p>
      ))}
    </div>
  );
};

// ─── Metric card ──────────────────────────────────────────────────────────────

function MetricCard({ label, value, subValue, compareValue, isLoading, positive, negative, mono = true }) {
  const sign = positive
    ? 'text-[var(--color-gain-text)]'
    : negative
      ? 'text-[var(--color-loss-text)]'
      : 'text-[var(--color-text-primary)]';

  return (
    <div className="card py-4 px-4 flex flex-col justify-between">
      <p className="text-[11px] font-medium text-[var(--color-text-muted)] mb-1.5 uppercase tracking-wider">
        {label}
      </p>
      {isLoading ? (
        <div className="space-y-1.5">
          <div className="skeleton h-7 w-28 rounded" />
          <div className="skeleton h-3 w-20 rounded" />
        </div>
      ) : (
        <div>
          <div className={`text-xl font-bold ${mono ? 'font-num' : ''} ${sign} leading-tight truncate`}>
            {value}
          </div>
          {subValue && (
            <p className="text-xs text-[var(--color-text-muted)] mt-1 truncate">{subValue}</p>
          )}
          {compareValue != null && (
            <p className="text-xs text-[var(--color-text-muted)] mt-1.5 border-t border-[var(--color-border)] pt-1 truncate">
              vs&nbsp;<span className="text-purple-400 font-num">{compareValue}</span>
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Chart card wrapper ────────────────────────────────────────────────────────

function ChartCard({ title, subtitle, isLoading, isEmpty, emptyMsg = 'No data available', children, action, icon: Icon }) {
  return (
    <div className="card flex flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2 min-w-0">
          {Icon && <Icon size={15} className="text-[var(--brand-indigo)] shrink-0" />}
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)] truncate">{title}</h2>
            {subtitle && <p className="text-[11px] text-[var(--color-text-muted)] truncate">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {isLoading ? (
        <Skeleton h="h-48" />
      ) : isEmpty ? (
        <div className="flex flex-1 min-h-[180px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[var(--color-border)] px-4 text-center">
          <TrendingUp size={22} className="text-[var(--color-text-muted)] opacity-40" />
          <p className="text-xs text-[var(--color-text-muted)]">{emptyMsg}</p>
        </div>
      ) : (
        children
      )}
    </div>
  );
}

// ─── Horizontal breakdown bar ─────────────────────────────────────────────────

function BreakdownBar({ data, colors, isLoading, currency, tabKey }) {
  if (isLoading) return <Skeleton h="h-48" />;
  if (!data?.length) {
    const emptyHints = {
      strategy: 'Assign playbooks to trades to compare strategy performance.',
      emotion:  'Log your emotion on trades to see how mindset affects your P&L.',
      grade:    'Grade your trade execution (A–F) to measure execution quality.',
      tag:      'Add tags to trades to see P&L grouped by setup or theme.',
    };
    return (
      <div className="flex h-44 items-center justify-center text-sm text-[var(--color-text-muted)] text-center px-4">
        {emptyHints[tabKey] || 'No breakdown data for this period.'}
      </div>
    );
  }

  const maxAbs = Math.max(...data.map((d) => Math.abs(d.pnl || 0)));

  return (
    <div className="space-y-2.5 mt-1">
      {data.map((d, i) => {
        const pct = maxAbs > 0 ? (Math.abs(d.pnl) / maxAbs) * 100 : 0;
        const pos = d.pnl >= 0;

        let displayLabel = d.label || d.day || '—';
        if (tabKey === 'emotion' && EMOTION_META[d.label]) {
          displayLabel = `${EMOTION_META[d.label].emoji} ${EMOTION_META[d.label].label}`;
        }

        return (
          <div key={i} className="flex items-center gap-3 text-xs">
            <div className="w-32 sm:w-40 shrink-0 text-right truncate">
              <div className="inline-flex items-center justify-end gap-1.5 max-w-full">
                {tabKey === 'strategy' && d.color && (
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: d.color }}
                  />
                )}
                <span className="truncate font-medium text-[var(--color-text-primary)] capitalize">
                  {displayLabel}
                </span>
              </div>
              {tabKey === 'session' && d.hoursUtc && (
                <p className="text-[10px] text-[var(--color-text-muted)]">{d.hoursUtc}</p>
              )}
              {tabKey === 'strategy' && d.avgDiscipline != null && (
                <p className="text-[10px] text-[var(--color-text-muted)]">{d.avgDiscipline}% discipline</p>
              )}
            </div>

            <div className="flex-1 flex items-center gap-2 min-w-0">
              <div className="flex-1 h-5 bg-[var(--surface-100)] rounded overflow-hidden">
                <div
                  className="h-full rounded transition-all"
                  style={{
                    width: `${Math.max(pct, 2)}%`,
                    background: pos ? colors.gain : colors.loss,
                  }}
                />
              </div>
              <span
                className={`w-24 text-right font-num font-semibold shrink-0 ${
                  pos ? 'text-[var(--color-gain-text)]' : 'text-[var(--color-loss-text)]'
                }`}
              >
                {formatPnL(d.pnl, currency)}
              </span>
            </div>

            <span className="w-12 text-right font-num text-[var(--color-text-muted)] shrink-0">
              {fmtPct(d.winRate)}
            </span>
            <span className="w-10 text-right font-num text-[var(--color-text-muted)] shrink-0">
              {d.tradeCount}
            </span>
          </div>
        );
      })}
      <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] border-t border-[var(--color-border)] pt-2 mt-2">
        <span className="w-32 sm:w-40 shrink-0" />
        <span className="flex-1">P&amp;L</span>
        <span className="w-24 text-right shrink-0">Net</span>
        <span className="w-12 text-right shrink-0">Win %</span>
        <span className="w-10 text-right shrink-0">Trades</span>
      </div>
    </div>
  );
}

// ─── Long vs Short Card ───────────────────────────────────────────────────────

function LongVsShortCard({ data, isLoading, currency }) {
  const long  = data?.long;
  const short = data?.short;
  const hasAny = (long?.tradeCount || 0) + (short?.tradeCount || 0) > 0;

  const SideBlock = ({ title, icon: Icon, accentColor, stats }) => {
    const empty = !stats || stats.tradeCount === 0;
    const pnlCls = empty
      ? 'text-[var(--color-text-muted)]'
      : stats.netPnl > 0
        ? 'text-[var(--color-gain-text)]'
        : stats.netPnl < 0
          ? 'text-[var(--color-loss-text)]'
          : 'text-[var(--color-text-primary)]';

    return (
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--surface-100)] p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: accentColor }}>
            <Icon size={13} />
            {title}
          </span>
          <span className="text-xs font-num text-[var(--color-text-muted)]">
            {stats?.tradeCount || 0} trade{stats?.tradeCount === 1 ? '' : 's'}
          </span>
        </div>

        <p className={`text-lg font-bold font-num ${pnlCls}`}>
          {empty ? '—' : formatPnL(stats.netPnl, currency)}
        </p>

        {/* Win rate bar */}
        <div>
          <div className="flex justify-between text-[11px] mb-1">
            <span className="text-[var(--color-text-muted)]">Win Rate</span>
            <span className="font-num font-medium text-[var(--color-text-primary)]">
              {empty ? '—' : `${fmtPct(stats.winRate)} (${stats.winCount}W / ${stats.lossCount}L)`}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${empty ? 0 : Math.min(stats.winRate, 100)}%`,
                backgroundColor: accentColor,
              }}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-[var(--color-border)] text-[11px]">
          <div>
            <p className="text-[var(--color-text-muted)]">Profit Factor</p>
            <p className="font-num font-semibold text-[var(--color-text-primary)]">
              {empty ? '—' : stats.profitFactor >= 9999 ? '∞' : fmtN(stats.profitFactor, 2)}
            </p>
          </div>
          <div>
            <p className="text-[var(--color-text-muted)]">Avg Win / Loss</p>
            <p className="font-num font-semibold text-[var(--color-text-primary)] truncate">
              {empty ? '—' : `${fmtN(stats.averageWin, 0)} / ${fmtN(stats.averageLoss, 0)}`}
            </p>
          </div>
        </div>
      </div>
    );
  };

  return (
    <ChartCard
      title="Long vs. Short"
      subtitle="Directional edge comparison"
      icon={Layers}
      isLoading={isLoading}
      isEmpty={!hasAny}
      emptyMsg="Log closed trades to compare Long vs. Short performance"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
        <SideBlock title="Long"  icon={TrendingUp}   accentColor="var(--brand-indigo)" stats={long}  />
        <SideBlock title="Short" icon={TrendingDown} accentColor="var(--brand-cyan)"   stats={short} />
      </div>
    </ChartCard>
  );
}

// ─── Hold Time + Fee Drag Card ────────────────────────────────────────────────

function HoldTimeAndFeesCard({ holdTimeStats, feeStats, isLoading, currency }) {
  const hasHold = holdTimeStats && (holdTimeStats.winSampleCount > 0 || holdTimeStats.lossSampleCount > 0);
  const hasFees = feeStats && (feeStats.totalFees > 0 || feeStats.netPnl !== 0);

  const avgW = holdTimeStats?.avgWinMinutes ?? 0;
  const avgL = holdTimeStats?.avgLossMinutes ?? 0;
  const maxDur = Math.max(avgW, avgL, 1);

  let holdInsight = null;
  if (avgW > 0 && avgL > 0) {
    const ratio = avgL / avgW;
    if (ratio >= 1.5) {
      holdInsight = {
        tone: 'warn',
        text: `Losers held ${fmtN(ratio, 1)}× longer than winners`,
      };
    } else if (avgW / avgL >= 1.5) {
      holdInsight = {
        tone: 'good',
        text: `Winners held ${fmtN(avgW / avgL, 1)}× longer than losers`,
      };
    }
  }

  return (
    <ChartCard
      title="Hold Time & Fee Drag"
      subtitle="Duration asymmetry & commissions"
      icon={Clock}
      isLoading={isLoading}
      isEmpty={!hasHold && !hasFees}
      emptyMsg="Log closed trades with entry & exit times to see hold time and fee drag"
    >
      <div className="space-y-4 flex-1 flex flex-col justify-between">
        {/* Hold time winners vs losers */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--color-text-secondary)]">Avg Hold Time</span>
            {holdInsight && (
              <span
                className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                  holdInsight.tone === 'good'
                    ? 'bg-[var(--brand-cyan-subtle)] text-[var(--brand-cyan)]'
                    : 'bg-[var(--warning-subtle)] text-[var(--warning)]'
                }`}
              >
                {holdInsight.text}
              </span>
            )}
          </div>

          {hasHold ? (
            <div className="space-y-2">
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--color-text-muted)]">
                    Winners ({holdTimeStats.winSampleCount})
                  </span>
                  <span className="font-num font-semibold text-[var(--color-gain-text)]">
                    {fmtDuration(holdTimeStats.avgWinMinutes)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-100)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${avgW > 0 ? Math.max((avgW / maxDur) * 100, 6) : 0}%`,
                      backgroundColor: 'var(--gain)',
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-[var(--color-text-muted)]">
                    Losers ({holdTimeStats.lossSampleCount})
                  </span>
                  <span className="font-num font-semibold text-[var(--color-loss-text)]">
                    {fmtDuration(holdTimeStats.avgLossMinutes)}
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[var(--surface-100)] overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${avgL > 0 ? Math.max((avgL / maxDur) * 100, 6) : 0}%`,
                      backgroundColor: 'var(--loss)',
                    }}
                  />
                </div>
              </div>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-text-muted)]">
              Add exit timestamps to compare winner vs. loser hold duration.
            </p>
          )}
        </div>

        {/* Fee Drag */}
        <div className="pt-3 border-t border-[var(--color-border)] space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--color-text-secondary)]">
              <Receipt size={12} className="text-[var(--color-text-muted)]" />
              Gross vs. Net P&amp;L
            </span>
            {feeStats?.feeDragPct != null && feeStats.totalFees > 0 && (
              <span className="text-[11px] font-num text-[var(--warning)]">
                {fmtN(feeStats.feeDragPct, 1)}% fee drag
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-lg bg-[var(--surface-100)] border border-[var(--color-border)] p-2.5 text-center">
            <div>
              <p className="text-[10px] text-[var(--color-text-muted)] uppercase">Gross</p>
              <p
                className={`text-xs font-bold font-num mt-0.5 ${
                  (feeStats?.grossPnl ?? 0) >= 0 ? 'text-[var(--color-gain-text)]' : 'text-[var(--color-loss-text)]'
                }`}
              >
                {formatPnL(feeStats?.grossPnl ?? 0, currency)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--color-text-muted)] uppercase">Fees</p>
              <p className="text-xs font-bold font-num mt-0.5 text-[var(--color-text-secondary)]">
                -{formatCurrency(feeStats?.totalFees ?? 0, currency)}
              </p>
            </div>
            <div>
              <p className="text-[10px] text-[var(--color-text-muted)] uppercase">Net</p>
              <p
                className={`text-xs font-bold font-num mt-0.5 ${
                  (feeStats?.netPnl ?? 0) >= 0 ? 'text-[var(--color-gain-text)]' : 'text-[var(--color-loss-text)]'
                }`}
              >
                {formatPnL(feeStats?.netPnl ?? 0, currency)}
              </p>
            </div>
          </div>
        </div>
      </div>
    </ChartCard>
  );
}

// ─── Insights engine ──────────────────────────────────────────────────────────

function generateInsights(data, currency) {
  if (!data || data.totalTrades === 0) return [];
  const ins = [];
  const {
    winRate, averageWin, averageLoss, profitFactor, currentStreak,
    pnlByDayOfWeek, expectancy, rCount, dollarExpectancy, totalTrades,
    mistakeImpact, nthTradeOfDay, holdTimeStats, longVsShort, pnlBySession, feeStats,
    excursionStats,
  } = data;

  // 1. Mistake cost (highest actionable signal)
  if (mistakeImpact?.mistakeTradeCount > 0 && mistakeImpact.pnlSaved > 0) {
    ins.push({
      type: 'warn',
      text: `Tagged mistakes cost you ${formatPnL(mistakeImpact.mistakeNetPnl, currency)} across ${mistakeImpact.mistakeTradeCount} trade${mistakeImpact.mistakeTradeCount === 1 ? '' : 's'}. Without them, your Net P&L would be ${formatPnL(mistakeImpact.mistakeFreeNetPnl, currency)}.`,
    });
  }

  // 2. Overtrading / Nth trade of the day
  if (nthTradeOfDay?.length) {
    const first = nthTradeOfDay.find((b) => b.bucket === '1st');
    const later = nthTradeOfDay.filter((b) => b.bucket === '3rd' || b.bucket === '4th+');
    const laterTrades = later.reduce((s, b) => s + b.tradeCount, 0);
    const laterPnl    = later.reduce((s, b) => s + b.pnl, 0);
    if (first && first.tradeCount >= 2 && laterTrades >= 2 && first.pnl > 0 && laterPnl < 0) {
      ins.push({
        type: 'warn',
        text: `Overtrading alert: your 1st trades of the day net ${formatPnL(first.pnl, currency)}, while 3rd+ trades of the day lose ${formatPnL(laterPnl, currency)} (${laterTrades} trades).`,
      });
    }
  }

  // 3. Hold time asymmetry
  if (
    holdTimeStats?.winSampleCount >= 2 &&
    holdTimeStats?.lossSampleCount >= 2 &&
    holdTimeStats.avgWinMinutes > 0 &&
    holdTimeStats.avgLossMinutes > 0
  ) {
    const ratio = holdTimeStats.avgLossMinutes / holdTimeStats.avgWinMinutes;
    if (ratio >= 1.75) {
      ins.push({
        type: 'warn',
        text: `You hold losing trades ${fmtN(ratio, 1)}× longer than winners (${fmtDuration(holdTimeStats.avgLossMinutes)} vs ${fmtDuration(holdTimeStats.avgWinMinutes)}). Avoid hoping losers come back.`,
      });
    }
  }

  // 4. Dollar expectancy & gated R-expectancy (fixes false positive when rCount is low!)
  if (totalTrades >= 3) {
    if (dollarExpectancy < 0) {
      ins.push({
        type: 'bad',
        text: `Negative expectancy of ${formatPnL(dollarExpectancy, currency)} per trade across ${totalTrades} closed trades — tighten risk or filter lower-quality setups.`,
      });
    } else if (dollarExpectancy > 0 && profitFactor >= 1.3 && totalTrades >= 5) {
      const rSuffix =
        expectancy !== null && rCount >= 5 && rCount / totalTrades >= 0.6
          ? ` (+${fmtN(expectancy, 2)}R avg)`
          : '';
      ins.push({
        type: 'good',
        text: `Positive expectancy of ${formatPnL(dollarExpectancy, currency)} per trade${rSuffix} — your edge is paying off.`,
      });
    }
  }

  // 5. Avg win vs avg loss
  if (averageLoss < 0 && averageWin > 0) {
    const ratio = Math.abs(averageWin / averageLoss);
    if (ratio < 1) {
      ins.push({
        type: 'warn',
        text: `Average loss (${formatCurrency(Math.abs(averageLoss), currency)}) exceeds average win (${formatCurrency(averageWin, currency)}). Consider tightening stops or extending targets.`,
      });
    } else if (ratio >= 1.5) {
      ins.push({
        type: 'good',
        text: `Strong payoff ratio of ${fmtN(ratio, 2)}× — your average winner significantly outsizes your average loser.`,
      });
    }
  }

  // 6. Long vs Short edge
  if (longVsShort?.long?.tradeCount >= 3 && longVsShort?.short?.tradeCount >= 3) {
    const l = longVsShort.long;
    const s = longVsShort.short;
    if (l.netPnl > 0 && s.netPnl < 0) {
      ins.push({
        type: 'info',
        text: `Long setups (${formatPnL(l.netPnl, currency)}, ${fmtPct(l.winRate)} WR) are outperforming Short setups (${formatPnL(s.netPnl, currency)}, ${fmtPct(s.winRate)} WR).`,
      });
    } else if (s.netPnl > 0 && l.netPnl < 0) {
      ins.push({
        type: 'info',
        text: `Short setups (${formatPnL(s.netPnl, currency)}, ${fmtPct(s.winRate)} WR) are outperforming Long setups (${formatPnL(l.netPnl, currency)}, ${fmtPct(l.winRate)} WR).`,
      });
    }
  }

  // 7. Best trading session
  if (pnlBySession?.length >= 2) {
    const best = [...pnlBySession].sort((a, b) => b.pnl - a.pnl)[0];
    const worst = [...pnlBySession].sort((a, b) => a.pnl - b.pnl)[0];
    if (best && best.pnl > 0 && worst && worst.key !== best.key && worst.pnl < 0) {
      ins.push({
        type: 'info',
        text: `${best.label} is your strongest session (${formatPnL(best.pnl, currency)}, ${fmtPct(best.winRate)} WR), while ${worst.label} drags (${formatPnL(worst.pnl, currency)}).`,
      });
    }
  }

  // 8. Fee drag warning
  if (feeStats?.feeDragPct != null && feeStats.feeDragPct >= 15 && feeStats.totalFees > 0) {
    ins.push({
      type: 'warn',
      text: `Commissions & swaps (${formatCurrency(feeStats.totalFees, currency)}) consumed ${fmtN(feeStats.feeDragPct, 1)}% of your gross profit.`,
    });
  }

  // 8b. MFE / MAE trade efficiency insights
  if (excursionStats?.computedCount >= 3) {
    if (excursionStats.winnersTurnedLosers >= 2) {
      ins.push({
        type: 'warn',
        text: `${excursionStats.winnersTurnedLosers} losing trades were significantly in profit before turning red — consider moving stops to breakeven earlier.`,
      });
    } else if (excursionStats.avgMfeCapturePct != null && excursionStats.avgMfeCapturePct < 55) {
      ins.push({
        type: 'info',
        text: `You capture ${excursionStats.avgMfeCapturePct}% of peak favorable excursion on winners (${formatCurrency(excursionStats.totalLeftOnTable, currency)} left on the table).`,
      });
    }
  }

  // 9. Win rate & streaks
  if (winRate >= 55 && totalTrades >= 5) {
    ins.push({ type: 'good', text: `Solid win rate of ${fmtPct(winRate)} across ${totalTrades} trades.` });
  } else if (winRate < 40 && totalTrades >= 3) {
    ins.push({ type: 'warn', text: `Win rate of ${fmtPct(winRate)} is low. Focus on A+ setup selection over trade frequency.` });
  }

  if (currentStreak <= -3) {
    ins.push({
      type: 'warn',
      text: `You're on a ${Math.abs(currentStreak)}-trade losing streak. Consider sizing down or pausing to review your playbook.`,
    });
  } else if (currentStreak >= 5) {
    ins.push({
      type: 'good',
      text: `You're on a ${currentStreak}-trade winning streak — stay disciplined and avoid sizing up emotionally.`,
    });
  }

  // 10. Best / worst day of week fallback
  if (pnlByDayOfWeek?.length >= 2) {
    const best = [...pnlByDayOfWeek].sort((a, b) => b.pnl - a.pnl)[0];
    const worst = [...pnlByDayOfWeek].sort((a, b) => a.pnl - b.pnl)[0];
    if (best && worst && best.day !== worst.day) {
      ins.push({
        type: 'info',
        text: `${best.day} is your strongest day (${fmtPct(best.winRate)} win rate), while ${worst.day} tends to be weakest.`,
      });
    }
  }

  return ins.slice(0, 6);
}

const INSIGHT_ICON = { good: '✅', warn: '⚠️', bad: '🚨', info: '💡' };

// ─── Main dashboard ───────────────────────────────────────────────────────────

export default function DashboardPage() {
  const dispatch   = useDispatch();
  const theme      = useSelector(selectTheme);
  const user       = useSelector(selectCurrentUser);
  const accounts   = useSelector(selectAccounts);
  const strategies = useSelector(selectStrategies);
  const data       = useSelector(selectAnalytics);
  const compData   = useSelector(selectComparison);
  const status     = useSelector(selectAnalyticsStatus);
  const colors     = useChartColors(theme);

  const currency = user?.baseCurrency || 'USD';
  const timezone = user?.timezone || 'UTC';

  // ── Filter state ────────────────────────────────────────────────────────────
  const [preset, setPreset]             = useState('month');
  const [accountId, setAccountId]       = useState('');
  const [strategyId, setStrategyId]     = useState('');
  const [customFrom, setCustomFrom]     = useState('');
  const [customTo, setCustomTo]         = useState('');
  const [breakdownTab, setBreakdownTab] = useState('symbol');
  const [showMistakeFree, setShowMistakeFree] = useState(true);
  const [displayUnit, setDisplayUnit]   = useState('currency'); // 'currency' | 'percent'
  const [syncingExcursions, setSyncingExcursions] = useState(false);

  // ── Comparison mode ─────────────────────────────────────────────────────────
  const [compareMode, setCompareMode] = useState(false);
  const [compPreset, setCompPreset]   = useState('');
  const [compFrom, setCompFrom]       = useState('');
  const [compTo, setCompTo]           = useState('');

  // ── Build filter params ─────────────────────────────────────────────────────
  const filterParams = useMemo(() => {
    const p = {
      accountId:  accountId  || undefined,
      strategyId: strategyId || undefined,
      timezone,
    };
    if (preset === 'custom') {
      if (customFrom) p.dateFrom = customFrom;
      if (customTo)   p.dateTo   = customTo;
    } else {
      const found = DATE_PRESETS.find((x) => x.key === preset);
      if (found?.getRange) Object.assign(p, found.getRange());
    }
    return p;
  }, [preset, accountId, strategyId, customFrom, customTo, timezone]);

  const compParams = useMemo(() => {
    if (!compareMode) return null;
    const base = {
      accountId:  accountId  || undefined,
      strategyId: strategyId || undefined,
      timezone,
    };
    if (compPreset) {
      const found = COMPARISON_PRESETS.find((x) => x.label === compPreset);
      if (found) return { ...base, ...found.getRange() };
    }
    if (compFrom || compTo) return { ...base, dateFrom: compFrom, dateTo: compTo };
    return null;
  }, [compareMode, compPreset, compFrom, compTo, accountId, strategyId, timezone]);

  // ── Fetch on filter change ──────────────────────────────────────────────────
  useEffect(() => {
    dispatch(fetchAnalytics(filterParams));
  }, [dispatch, JSON.stringify(filterParams)]);

  useEffect(() => {
    if (accounts.length === 0) dispatch(fetchAccounts());
    if (strategies.length === 0) dispatch(fetchStrategies());
  }, []);

  useEffect(() => {
    if (compParams) dispatch(fetchComparisonAnalytics(compParams));
    else dispatch(clearComparison());
  }, [dispatch, JSON.stringify(compParams)]);

  const isLoading = status === 'loading';
  const noTrades  = !isLoading && (!data || data.totalTrades === 0);
  const insights  = useMemo(() => generateInsights(data, currency), [data, currency]);

  const hasMistakes = (data?.mistakeImpact?.mistakeTradeCount || 0) > 0;
  const hasBalance  = Boolean(data?.accountBasis?.hasBalance);
  const usePct      = displayUnit === 'percent' && hasBalance;
  const isComparingCurves = Boolean(compareMode && compData?.equityCurve?.length);

  // Reset to currency if user switches to an account without starting balance
  useEffect(() => {
    if (displayUnit === 'percent' && data && !data.accountBasis?.hasBalance) {
      setDisplayUnit('currency');
    }
  }, [displayUnit, data]);

  const handleSyncExcursions = async (retryUnavailable = false) => {
    setSyncingExcursions(true);
    try {
      const res = await apiSyncExcursions({ ...filterParams, retryUnavailable });
      const msg = res.data?.message || 'MFE/MAE analysis complete.';
      dispatch(toastSuccess(msg));
      dispatch(fetchAnalytics(filterParams));
    } catch (err) {
      dispatch(toastError(err.response?.data?.error?.message || 'Failed to analyze MFE/MAE.'));
    } finally {
      setSyncingExcursions(false);
    }
  };

  // Equity curve data: align by Trade # when comparing two periods so different date ranges overlay cleanly!
  const equityData = useMemo(() => {
    const curr = data?.equityCurve || [];
    const comp = compData?.equityCurve || [];
    if (!curr.length) return [];

    if (!isComparingCurves) return curr;

    const maxLen = Math.max(curr.length, comp.length);
    const merged = [];
    for (let i = 0; i < maxLen; i++) {
      merged.push({
        label:          `#${i + 1}`,
        date:           curr[i]?.date ?? null,
        compDate:       comp[i]?.date ?? null,
        cumulativePnl:  curr[i]?.cumulativePnl ?? null,
        mistakeFreePnl: curr[i]?.mistakeFreePnl ?? null,
        cumulativePct:  curr[i]?.cumulativePct ?? null,
        mistakeFreePct: curr[i]?.mistakeFreePct ?? null,
        compPnl:        comp[i]?.cumulativePnl ?? null,
        compPct:        comp[i]?.cumulativePct ?? null,
      });
    }
    return merged;
  }, [data, compData, isComparingCurves]);

  const breakdownData = useMemo(() => {
    if (!data) return [];
    const map = {
      symbol:   data.pnlBySymbol,
      session:  data.pnlBySession,
      strategy: data.pnlByStrategy,
      emotion:  data.pnlByEmotion,
      grade:    data.pnlByGrade,
      dow:      data.pnlByDayOfWeek,
      asset:    data.pnlByAssetClass,
      tag:      data.pnlByTag,
    };
    return (map[breakdownTab] || []).slice(0, 10);
  }, [data, breakdownTab]);

  const hourlyData = useMemo(() => {
    if (!data?.pnlByHourOfDay?.length) return [];
    return data.pnlByHourOfDay.map((h) => ({
      ...h,
      hourLabel: fmtHourLabel(h.hour),
    }));
  }, [data]);

  const hasNthData = Boolean(data?.nthTradeOfDay?.some((b) => b.tradeCount > 0));
  const showSmallDots = equityData.length > 0 && equityData.length <= 25;

  // ── KPI cards (2 rows × 4 columns on desktop) ──────────────────────────────
  const kpiCards = useMemo(() => {
    const rSub = data
      ? data.expectancy != null
        ? `${data.expectancy >= 0 ? '+' : ''}${fmtN(data.expectancy, 2)}R (${data.rCount}/${data.totalTrades} w/ SL)`
        : 'Set stop loss to track R'
      : undefined;

    return [
      {
        label: usePct ? 'Account Return' : 'Net P&L',
        value: data
          ? usePct
            ? fmtSignedPct(data.accountBasis?.returnPct)
            : formatPnL(data.netPnl, currency)
          : '—',
        subValue: data
          ? usePct
            ? `${formatPnL(data.netPnl, currency)} · Bal ${formatCurrency(data.accountBasis?.currentBalance, currency)}`
            : data.totalFees > 0
              ? `Gross ${formatPnL(data.grossPnl, currency)}`
              : hasBalance
                ? `${fmtSignedPct(data.accountBasis?.returnPct)} return`
                : undefined
          : undefined,
        compareValue: compData
          ? usePct && compData.accountBasis?.hasBalance
            ? fmtSignedPct(compData.accountBasis.returnPct)
            : formatPnL(compData.netPnl, currency)
          : undefined,
        positive: data?.netPnl > 0,
        negative: data?.netPnl < 0,
      },
      {
        label: 'Win Rate',
        value: data ? fmtPct(data.winRate) : '—',
        subValue: data ? `${data.winCount}W / ${data.lossCount}L${data.breakevenCount ? ` / ${data.breakevenCount}BE` : ''}` : undefined,
        compareValue: compData ? fmtPct(compData.winRate) : undefined,
        positive: data?.winRate >= 50,
        negative: data?.winRate < 40,
        mono: false,
      },
      {
        label: 'Profit Factor',
        value: data ? (data.profitFactor >= 9999 ? '∞' : fmtN(data.profitFactor, 2)) : '—',
        subValue: data?.payoffRatio != null ? `Payoff ${fmtN(data.payoffRatio, 2)}×` : undefined,
        compareValue: compData ? (compData.profitFactor >= 9999 ? '∞' : fmtN(compData.profitFactor, 2)) : undefined,
        positive: data?.profitFactor >= 1.5,
        negative: data?.profitFactor < 1,
      },
      {
        label: 'Expectancy / Trade',
        value: data ? formatPnL(data.dollarExpectancy, currency) : '—',
        subValue: rSub,
        compareValue: compData ? formatPnL(compData.dollarExpectancy, currency) : undefined,
        positive: data?.dollarExpectancy > 0,
        negative: data?.dollarExpectancy < 0,
      },
      {
        label: 'Avg Win / Loss',
        value: data ? (
          <span className="inline-flex items-baseline gap-1.5 flex-wrap">
            <span className="text-[var(--color-gain-text)]">+{fmtN(data.averageWin, 2)}</span>
            <span className="text-sm text-[var(--color-text-muted)]">/</span>
            <span className="text-[var(--color-loss-text)]">{fmtN(data.averageLoss, 2)}</span>
          </span>
        ) : '—',
        subValue: data?.payoffRatio != null ? `Ratio ${fmtN(data.payoffRatio, 2)} : 1` : undefined,
        positive: false,
        negative: false,
      },
      {
        label: 'Total Trades',
        value: data ? String(data.totalTrades) : '—',
        subValue: data && data.totalFees > 0 ? `Avg fee ${formatCurrency(data.feeStats?.avgFeePerTrade ?? 0, currency)}` : undefined,
        compareValue: compData ? String(compData.totalTrades) : undefined,
      },
      {
        label: 'Current Streak',
        value: data
          ? data.currentStreak > 0
            ? `+${data.currentStreak}W`
            : data.currentStreak < 0
              ? `${Math.abs(data.currentStreak)}L`
              : '0'
          : '—',
        subValue: data ? `Best ${data.longestWinStreak}W · Worst ${data.longestLossStreak}L` : undefined,
        compareValue: compData
          ? compData.currentStreak > 0
            ? `+${compData.currentStreak}W`
            : `${Math.abs(compData.currentStreak)}L`
          : undefined,
        positive: data?.currentStreak > 0,
        negative: data?.currentStreak < 0,
      },
      {
        label: 'Max Drawdown',
        value: data
          ? usePct
            ? `-${fmtN(data.accountBasis?.maxDrawdownPct, 2)}%`
            : `-${formatCurrency(data.maxDrawdown, currency)}`
          : '—',
        subValue: data
          ? usePct
            ? `-${formatCurrency(data.maxDrawdown, currency)}${data.recoveryFactor != null ? ` · Rec ${fmtN(data.recoveryFactor, 2)}×` : ''}`
            : data.accountBasis?.hasBalance
              ? `-${fmtN(data.accountBasis.maxDrawdownPct, 2)}%${data.recoveryFactor != null ? ` · Rec ${fmtN(data.recoveryFactor, 2)}×` : ''}`
              : data.recoveryFactor != null
                ? `Recovery ${fmtN(data.recoveryFactor, 2)}×`
                : undefined
          : undefined,
        compareValue: compData
          ? usePct && compData.accountBasis?.hasBalance
            ? `-${fmtN(compData.accountBasis.maxDrawdownPct, 2)}%`
            : `-${formatCurrency(compData.maxDrawdown, currency)}`
          : undefined,
        negative: (data?.maxDrawdown || 0) > 0,
      },
    ];
  }, [data, compData, currency, usePct, hasBalance]);

  // ── Render ──────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-5">
      {/* ── Page title ── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--color-text-primary)]">Dashboard</h1>
          <p className="text-sm text-[var(--color-text-muted)]">Your trading performance at a glance</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Currency vs % display toggle */}
          <div
            className="inline-flex rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] p-0.5 text-xs"
            title={hasBalance ? 'Switch between currency and % of starting balance' : 'Set a starting balance in Settings → Accounts to unlock % view'}
          >
            <button
              type="button"
              onClick={() => setDisplayUnit('currency')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                !usePct
                  ? 'bg-[var(--color-brand)] text-white'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {currency}
            </button>
            <button
              type="button"
              disabled={!hasBalance}
              onClick={() => setDisplayUnit('percent')}
              className={`rounded-md px-2.5 py-1 font-medium transition-colors ${
                usePct
                  ? 'bg-[var(--color-brand)] text-white'
                  : !hasBalance
                    ? 'opacity-40 cursor-not-allowed text-[var(--color-text-muted)]'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              %
            </button>
          </div>

          <button
            onClick={() => setCompareMode((m) => !m)}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors
              ${compareMode
                ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                : 'border-[var(--color-border)] bg-[var(--color-surface-100)] text-[var(--color-text-secondary)] hover:border-[var(--color-brand)]'}`}
          >
            <GitCompare size={14} /> Compare Period
          </button>
        </div>
      </div>

      {/* ── Filter bar ── */}
      <div className="card py-3">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date presets */}
          <div className="flex gap-1 flex-wrap">
            {DATE_PRESETS.map((p) => (
              <button
                key={p.key}
                onClick={() => setPreset(p.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors
                  ${preset === p.key
                    ? 'bg-[var(--color-brand)] text-white'
                    : 'bg-[var(--color-surface-100)] border border-[var(--color-border)] text-[var(--color-text-secondary)] hover:border-[var(--color-brand)]'}`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Custom date range */}
          {preset === 'custom' && (
            <div className="flex items-center gap-1">
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] px-2 py-1 text-xs focus:outline-none focus:border-[var(--color-brand)]"
              />
              <span className="text-xs text-[var(--color-text-muted)]">to</span>
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] px-2 py-1 text-xs focus:outline-none focus:border-[var(--color-brand)]"
              />
            </div>
          )}

          {/* Account filter */}
          {accounts.length > 1 && (
            <select
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] px-2.5 py-1.5 text-xs text-[var(--color-text-secondary)] focus:outline-none focus:border-[var(--color-brand)]"
            >
              <option value="">All Accounts</option>
              {accounts.map((a) => (
                <option key={a._id} value={a._id}>{a.name}</option>
              ))}
            </select>
          )}

          {/* Strategy / Playbook filter */}
          {strategies.length > 0 && (
            <select
              value={strategyId}
              onChange={(e) => setStrategyId(e.target.value)}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] px-2.5 py-1.5 text-xs text-[var(--color-text-secondary)] focus:outline-none focus:border-[var(--color-brand)]"
            >
              <option value="">All Playbooks</option>
              {strategies.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          )}
        </div>

        {/* Comparison period selector */}
        {compareMode && (
          <div className="mt-3 pt-3 border-t border-[var(--color-border)] flex flex-wrap items-center gap-2">
            <span className="text-xs text-purple-400 font-medium">Compare to:</span>
            {COMPARISON_PRESETS.map((p) => (
              <button
                key={p.label}
                onClick={() => { setCompPreset(p.label); setCompFrom(''); setCompTo(''); }}
                className={`rounded-lg px-3 py-1 text-xs font-medium border transition-colors
                  ${compPreset === p.label
                    ? 'border-purple-500 bg-purple-500/10 text-purple-400'
                    : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-purple-400'}`}
              >
                {p.label}
              </button>
            ))}
            <span className="text-xs text-[var(--color-text-muted)]">or custom:</span>
            <input
              type="date"
              value={compFrom}
              onChange={(e) => { setCompFrom(e.target.value); setCompPreset(''); }}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] px-2 py-1 text-xs focus:outline-none"
            />
            <span className="text-xs text-[var(--color-text-muted)]">to</span>
            <input
              type="date"
              value={compTo}
              onChange={(e) => { setCompTo(e.target.value); setCompPreset(''); }}
              className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface-100)] px-2 py-1 text-xs focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* ── Empty state ── */}
      {noTrades && (
        <div className="card flex flex-col items-center justify-center gap-3 py-16 text-center">
          <div className="rounded-full bg-[var(--color-brand-subtle)] p-5">
            <TrendingUp size={32} className="text-[var(--color-brand)]" />
          </div>
          <h2 className="text-lg font-bold text-[var(--color-text-primary)]">No trades in this period</h2>
          <p className="text-sm text-[var(--color-text-muted)] max-w-sm">
            Log your first trade or adjust the date range / playbook filter to see your performance analytics.
          </p>
        </div>
      )}

      {/* ── Metric cards (2 × 4 grid) ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {kpiCards.map((card, i) => (
          <MetricCard key={i} {...card} isLoading={isLoading} />
        ))}
      </div>

      {/* ── Equity curve + P&L by period ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <ChartCard
            title="Equity Curve"
            subtitle={
              isComparingCurves
                ? 'Aligned by trade number for period comparison'
                : hasMistakes && showMistakeFree
                  ? `Actual vs. Mistake-Free (${data.mistakeImpact.mistakeTradeCount} mistake trade${data.mistakeImpact.mistakeTradeCount === 1 ? '' : 's'})`
                  : undefined
            }
            isLoading={isLoading}
            isEmpty={!equityData.length}
            emptyMsg="Log closed trades to see your equity curve"
            action={
              hasMistakes ? (
                <button
                  onClick={() => setShowMistakeFree((v) => !v)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                    showMistakeFree
                      ? 'border-[var(--brand-cyan)]/50 bg-[var(--brand-cyan-subtle)] text-[var(--brand-cyan)]'
                      : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  <ShieldAlert size={12} />
                  Mistake-Free
                  {data.mistakeImpact.pnlSaved !== 0 && (
                    <span className="font-num">
                      ({formatPnL(data.mistakeImpact.mistakeFreeNetPnl, currency)})
                    </span>
                  )}
                </button>
              ) : null
            }
          >
            <ResponsiveContainer width="100%" height={230}>
              <AreaChart data={equityData} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gainGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={colors.brand} stopOpacity={0.28} />
                    <stop offset="95%" stopColor={colors.brand} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="compGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={colors.brand2} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={colors.brand2} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
                <XAxis
                  dataKey={isComparingCurves ? 'label' : 'date'}
                  tick={{ fontSize: 10, fill: colors.text }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={36}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: colors.text }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => (usePct ? `${fmtN(v, 1)}%` : fmtN(v, 0))}
                  width={56}
                />
                <ReferenceLine y={0} stroke={colors.text} strokeDasharray="4 2" opacity={0.5} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0]?.payload;
                    return (
                      <div
                        className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-1"
                        style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                      >
                        <p className="font-semibold" style={{ color: colors.text }}>
                          {isComparingCurves
                            ? `Trade ${row.label}${row.date ? ` (${row.date})` : ''}`
                            : `${row.date} · Trade #${row.index}`}
                        </p>
                        {payload.map((p, i) => (
                          <p key={i} className="font-num font-medium" style={{ color: p.color }}>
                            {p.name}: {usePct ? fmtSignedPct(p.value) : formatPnL(p.value, currency)}
                            {(p.dataKey === 'compPnl' || p.dataKey === 'compPct') && row.compDate ? ` (${row.compDate})` : ''}
                          </p>
                        ))}
                      </div>
                    );
                  }}
                />
                <Area
                  type="linear"
                  dataKey={usePct ? 'cumulativePct' : 'cumulativePnl'}
                  name={usePct ? 'Actual Return %' : 'Actual Equity'}
                  stroke={colors.brand}
                  fill="url(#gainGrad)"
                  strokeWidth={2}
                  dot={showSmallDots ? { r: 3, strokeWidth: 0, fill: colors.brand } : false}
                  activeDot={{ r: 4 }}
                />
                {hasMistakes && showMistakeFree && (
                  <Area
                    type="linear"
                    dataKey={usePct ? 'mistakeFreePct' : 'mistakeFreePnl'}
                    name={usePct ? 'Mistake-Free %' : 'Mistake-Free'}
                    stroke={colors.cyan}
                    fill="none"
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={false}
                  />
                )}
                {isComparingCurves && (
                  <Area
                    type="linear"
                    dataKey={usePct ? 'compPct' : 'compPnl'}
                    name={usePct ? 'Comparison %' : 'Comparison'}
                    stroke={colors.brand2}
                    fill="url(#compGrad)"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                    connectNulls
                  />
                )}
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>

        {/* P&L by period */}
        <div>
          <ChartCard
            title={`P&L by ${data?.granularity === 'month' ? 'Month' : data?.granularity === 'week' ? 'Week' : 'Day'}`}
            subtitle={`Grouped in ${data?.timezone || timezone}`}
            isLoading={isLoading}
            isEmpty={!data?.pnlByPeriod?.length}
            emptyMsg="No period data"
          >
            <ResponsiveContainer width="100%" height={230}>
              <BarChart data={data?.pnlByPeriod || []} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                <XAxis dataKey="period" tick={{ fontSize: 9, fill: colors.text }} tickLine={false} axisLine={false} minTickGap={20} />
                <YAxis tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtN(v, 0)} width={50} />
                <ReferenceLine y={0} stroke={colors.text} opacity={0.3} />
                <Tooltip content={<ChartTooltip colors={colors} currency={currency} />} />
                <Bar dataKey="pnl" name="P&L" radius={[3, 3, 0, 0]}>
                  {(data?.pnlByPeriod || []).map((entry, i) => (
                    <Cell key={i} fill={entry.pnl >= 0 ? colors.gain : colors.loss} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </div>

      {/* ── Phase 2 Intelligence Row: Tradiary Score + Rolling Trend ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <TradiaryScoreCard
          scoreData={data?.tradiaryScore}
          colors={colors}
          isLoading={isLoading}
        />
        <RollingTrendCard
          tradeSequence={data?.tradeSequence}
          colors={colors}
          isLoading={isLoading}
          currency={currency}
        />
      </div>

      {/* ── Execution & Edge Row: Long/Short + Hold Time/Fees + Overtrading ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <LongVsShortCard data={data?.longVsShort} isLoading={isLoading} currency={currency} />

        <HoldTimeAndFeesCard
          holdTimeStats={data?.holdTimeStats}
          feeStats={data?.feeStats}
          isLoading={isLoading}
          currency={currency}
        />

        <ChartCard
          title="Overtrading (Nth Trade of Day)"
          subtitle="P&L by daily trade sequence"
          isLoading={isLoading}
          isEmpty={!hasNthData}
          emptyMsg="Log trades to track performance by daily trade count"
        >
          <ResponsiveContainer width="100%" height={205}>
            <BarChart data={data?.nthTradeOfDay || []} margin={{ top: 6, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
              <XAxis dataKey="bucket" tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtN(v, 0)} width={50} />
              <ReferenceLine y={0} stroke={colors.text} opacity={0.35} />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const b = payload[0]?.payload;
                  return (
                    <div
                      className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                      style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                    >
                      <p className="font-semibold" style={{ color: colors.text }}>{b.label} of Day</p>
                      <p className="font-num font-semibold" style={{ color: b.pnl >= 0 ? colors.gain : colors.loss }}>
                        Net P&amp;L: {formatPnL(b.pnl, currency)}
                      </p>
                      <p className="font-num" style={{ color: colors.text }}>
                        Avg: {formatPnL(b.avgPnl, currency)} · Win Rate: {fmtPct(b.winRate)}
                      </p>
                      <p className="font-num" style={{ color: colors.text }}>
                        Trades: {b.tradeCount}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="pnl" name="P&L" radius={[4, 4, 0, 0]}>
                {(data?.nthTradeOfDay || []).map((entry, i) => (
                  <Cell key={i} fill={entry.pnl >= 0 ? colors.gain : colors.loss} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* ── Phase 2: Day × Hour P&L Heatmap ── */}
      <DayHourHeatmapCard
        cells={data?.dayHourHeatmap}
        timezone={data?.timezone || timezone}
        isLoading={isLoading}
        currency={currency}
      />

      {/* ── Phase 2: Automated MFE / MAE Trade Efficiency ── */}
      <TradeEfficiencyCard
        excursionStats={data?.excursionStats}
        colors={colors}
        isLoading={isLoading}
        currency={currency}
        syncing={syncingExcursions}
        onSync={handleSyncExcursions}
      />

      {/* ── Expanded Breakdown Row ── */}
      <div className="card">
        <div className="flex items-center gap-1 mb-4 border-b border-[var(--color-border)] pb-3 overflow-x-auto">
          {BREAKDOWN_TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setBreakdownTab(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors
                ${breakdownTab === tab.key
                  ? 'bg-[var(--color-brand-subtle)] text-[var(--color-brand)]'
                  : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-secondary)]'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {breakdownTab === 'hour' ? (
          isLoading ? (
            <Skeleton h="h-52" />
          ) : !hourlyData.length ? (
            <div className="flex h-44 items-center justify-center text-sm text-[var(--color-text-muted)]">
              No hourly data for this period.
            </div>
          ) : (
            <div>
              <p className="text-[11px] text-[var(--color-text-muted)] mb-2">
                Entry hour P&amp;L in <span className="font-medium text-[var(--color-text-secondary)]">{data?.timezone || timezone}</span>
              </p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={hourlyData} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
                  <XAxis dataKey="hourLabel" tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtN(v, 0)} width={52} />
                  <ReferenceLine y={0} stroke={colors.text} opacity={0.35} />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const h = payload[0]?.payload;
                      return (
                        <div
                          className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                          style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                        >
                          <p className="font-semibold" style={{ color: colors.text }}>{h.hourLabel} ({data?.timezone || timezone})</p>
                          <p className="font-num font-semibold" style={{ color: h.pnl >= 0 ? colors.gain : colors.loss }}>
                            P&amp;L: {formatPnL(h.pnl, currency)}
                          </p>
                          <p className="font-num" style={{ color: colors.text }}>
                            Win Rate: {fmtPct(h.winRate)} · {h.tradeCount} trade{h.tradeCount === 1 ? '' : 's'}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="pnl" name="P&L" radius={[4, 4, 0, 0]}>
                    {hourlyData.map((entry, i) => (
                      <Cell key={i} fill={entry.pnl >= 0 ? colors.gain : colors.loss} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )
        ) : (
          <BreakdownBar
            data={breakdownData}
            colors={colors}
            isLoading={isLoading}
            currency={currency}
            tabKey={breakdownTab}
          />
        )}
      </div>

      {/* ── Bottom row: R-distribution + Drawdown + Scatter ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* R-Multiple distribution */}
        <ChartCard
          title="R-Multiple Distribution"
          isLoading={isLoading}
          isEmpty={!data?.rMultipleDistribution?.some((b) => b.count > 0)}
          emptyMsg="Set stop losses on trades to see R-distribution"
        >
          <ResponsiveContainer width="100%" height={185}>
            <BarChart data={data?.rMultipleDistribution || []} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} vertical={false} />
              <XAxis dataKey="bucket" tick={{ fontSize: 9, fill: colors.text }} tickLine={false} axisLine={false} />
              <YAxis tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} allowDecimals={false} width={30} />
              <Tooltip
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div
                      className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                      style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                    >
                      <p className="font-semibold" style={{ color: colors.text }}>{label}</p>
                      <p className="font-num" style={{ color: payload[0]?.fill }}>
                        Trades: {payload[0]?.value}
                      </p>
                      <p className="font-num" style={{ color: colors.text }}>
                        Net P&amp;L: {formatPnL(payload[0]?.payload?.pnl ?? 0, currency)}
                      </p>
                    </div>
                  ) : null
                }
              />
              <Bar dataKey="count" name="Trades" radius={[3, 3, 0, 0]}>
                {(data?.rMultipleDistribution || []).map((entry, i) => (
                  <Cell key={i} fill={entry.bucket.startsWith('<') || entry.bucket.startsWith('-') ? colors.loss : colors.gain} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Drawdown chart (linear — no spline distortion) */}
        <ChartCard
          title={usePct ? 'Drawdown % (Underwater)' : 'Drawdown (Underwater)'}
          isLoading={isLoading}
          isEmpty={!data?.drawdownCurve?.length}
          emptyMsg="No drawdown data yet"
        >
          <ResponsiveContainer width="100%" height={185}>
            <AreaChart data={data?.drawdownCurve || []} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="ddGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors.loss} stopOpacity={0.4} />
                  <stop offset="95%" stopColor={colors.loss} stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
              <XAxis dataKey="date" tick={{ fontSize: 9, fill: colors.text }} tickLine={false} axisLine={false} minTickGap={40} />
              <YAxis
                tick={{ fontSize: 10, fill: colors.text }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => (usePct ? `${fmtN(v, 1)}%` : fmtN(v, 0))}
                width={50}
              />
              <ReferenceLine y={0} stroke={colors.text} opacity={0.3} />
              <Tooltip
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <div
                      className="rounded-lg border px-3 py-2 text-xs shadow-xl space-y-0.5"
                      style={{ background: colors.tooltip, borderColor: colors.tooltipBdr }}
                    >
                      <p className="font-semibold" style={{ color: colors.text }}>{label}</p>
                      <p className="font-num font-medium" style={{ color: colors.loss }}>
                        Drawdown: {usePct ? fmtSignedPct(payload[0].value) : formatPnL(payload[0].value, currency)}
                      </p>
                    </div>
                  ) : null
                }
              />
              <Area
                type="linear"
                dataKey={usePct ? 'drawdownPct' : 'drawdown'}
                name="Drawdown"
                stroke={colors.loss}
                fill="url(#ddGrad)"
                strokeWidth={2}
                dot={(data?.drawdownCurve?.length || 0) <= 25 ? { r: 2.5, strokeWidth: 0, fill: colors.loss } : false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Duration vs P&L scatter */}
        <ChartCard
          title="Trade Duration vs P&L"
          isLoading={isLoading}
          isEmpty={!data?.durationVsPnl?.length || data.durationVsPnl.length < 3}
          emptyMsg="Need at least 3 closed trades with exit times"
        >
          <ResponsiveContainer width="100%" height={185}>
            <ScatterChart margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={colors.grid} />
              <XAxis
                type="number"
                dataKey="durationMinutes"
                name="Duration"
                tick={{ fontSize: 9, fill: colors.text }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => fmtDuration(v)}
              />
              <YAxis type="number" dataKey="pnl" name="P&L" tick={{ fontSize: 10, fill: colors.text }} tickLine={false} axisLine={false} tickFormatter={(v) => fmtN(v, 0)} width={50} />
              <ReferenceLine y={0} stroke={colors.text} opacity={0.3} />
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
                      {pt?.symbol && <p className="font-semibold" style={{ color: colors.text }}>{pt.symbol}</p>}
                      <p style={{ color: colors.text }}>Duration: {fmtDuration(pt?.durationMinutes)}</p>
                      <p className="font-num font-semibold" style={{ color: pt?.pnl >= 0 ? colors.gain : colors.loss }}>
                        P&amp;L: {formatPnL(pt?.pnl, currency)}
                      </p>
                    </div>
                  );
                }}
              />
              <Scatter data={data?.durationVsPnl || []} fill={colors.brand}>
                {(data?.durationVsPnl || []).map((entry, i) => (
                  <Cell key={i} fill={entry.pnl >= 0 ? colors.gain : colors.loss} fillOpacity={0.75} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      {/* ── Insights panel ── */}
      {!isLoading && insights.length > 0 && (
        <div className="card">
          <div className="flex items-center gap-2 mb-4">
            <Zap size={16} className="text-[var(--color-warning)]" />
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">Insights</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {insights.map((ins, i) => (
              <div
                key={i}
                className={`rounded-xl border p-3 text-sm
                  ${ins.type === 'good'
                    ? 'border-[var(--color-gain)]/30 bg-[var(--color-gain-subtle)]'
                    : ins.type === 'bad'
                      ? 'border-[var(--color-loss)]/30 bg-[var(--color-loss-subtle)]'
                      : ins.type === 'warn'
                        ? 'border-[var(--color-warning)]/30 bg-[var(--color-warning-subtle)]'
                        : 'border-[var(--color-border)] bg-[var(--color-surface-100)]'}`}
              >
                <span className="mr-1.5">{INSIGHT_ICON[ins.type]}</span>
                <span className="text-[var(--color-text-secondary)]">{ins.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
