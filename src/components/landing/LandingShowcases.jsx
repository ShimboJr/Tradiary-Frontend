/**
 * components/landing/LandingShowcases.jsx
 * High-craft, genuinely interactive product showcases for the Tradiary Landing Page:
 *  1. HeroDashboardPreview      — Interactive USD/% toggle + Mistake-Free Equity Curve overlay
 *  2. AnalyticsShowcaseSection  — 4-tab interactive Edge Intelligence studio
 *     (Tradiary Score & Rolling Trend, MFE/MAE Efficiency, Day×Hour Heatmap & Sessions,
 *      Long/Short + Overtrading + Hold Time & Fee Drag) + Weekly Digest callout
 *  3. InteractiveReplayPreview  — Actually playable Trade Replay with Live HUD,
 *     Entry/SL/TP/Exit levels, Volume histogram, EMA 9/20, scrubber, and step controls
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  Crosshair,
  Grid3X3,
  Layers,
  ShieldAlert,
  TrendingUp,
  TrendingDown,
  Clock,
  Receipt,
  Mail,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  Activity,
  Sparkles,
} from 'lucide-react';

// ═══════════════════════════════════════════════════════════════════════════════
// 1. Hero Dashboard Preview (Interactive USD/% + Mistake-Free Overlay)
// ═══════════════════════════════════════════════════════════════════════════════

const HERO_ACTUAL = [0, 320, 180, 640, 510, 1080, 890, 1540, 1290, 2120, 1860, 2890, 2650, 3920, 4480, 5840];
const HERO_CLEAN  = [0, 320, 320, 780, 780, 1350, 1350, 2000, 2000, 2830, 2830, 3860, 3860, 5130, 5690, 7420];
const HERO_START_BAL = 25000;

function toSvgPath(values, w = 440, h = 116, maxVal = 7800) {
  const sx = w / (values.length - 1);
  const padTop = 10;
  const padBot = 10;
  const usableH = h - padTop - padBot;
  const coords = values.map((v, i) => [
    +(i * sx).toFixed(1),
    +(h - padBot - (v / maxVal) * usableH).toFixed(1),
  ]);
  const line = coords.map(([x, y], i) => `${i ? 'L' : 'M'}${x},${y}`).join(' ');
  const last = coords[coords.length - 1];
  const area = `${line} L${last[0]},${h} L0,${h} Z`;
  return { line, area, last };
}

const ACTUAL_SVG = toSvgPath(HERO_ACTUAL);
const CLEAN_SVG  = toSvgPath(HERO_CLEAN);

export function HeroDashboardPreview() {
  const [unit, setUnit]               = useState('usd'); // 'usd' | 'pct'
  const [mistakeFree, setMistakeFree] = useState(true);
  const usePct = unit === 'pct';

  const kpis = [
    {
      label: usePct ? 'Account Return' : 'Net P&L',
      value: usePct ? '+23.36%' : '+$5,840',
      sub:   usePct ? '+$5,840 net' : '+23.4% return',
      gain:  true,
    },
    {
      label: 'Win Rate',
      value: '64.2%',
      sub:   '34W / 19L',
    },
    {
      label: 'Expectancy',
      value: '+$110.19',
      sub:   '+1.48R (51/53 SL)',
      gain:  true,
    },
    {
      label: 'Max Drawdown',
      value: usePct ? '-2.48%' : '-$640',
      sub:   'Recovery 9.1×',
      loss:  true,
    },
  ];

  return (
    <div className="mt-16 sm:mt-20 relative mx-auto max-w-4xl text-left">
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="absolute -bottom-8 left-1/2 -translate-x-1/2 h-24 w-3/4 bg-[var(--brand-indigo)] opacity-20 blur-3xl rounded-full"
      />

      <div className="relative rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-[0_28px_72px_rgba(0,0,0,0.42)] overflow-hidden">
        {/* Browser chrome */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <div className="h-2.5 w-2.5 rounded-full bg-[var(--loss)]" />
            <div className="h-2.5 w-2.5 rounded-full bg-[var(--warning)]" />
            <div className="h-2.5 w-2.5 rounded-full bg-[var(--gain)]" />
            <span className="ml-2.5 text-xs font-mono text-[var(--text-muted)]">
              tradiary.xyz/app/dashboard
            </span>
          </div>

          {/* Interactive live preview controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMistakeFree((v) => !v)}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                mistakeFree
                  ? 'border-[var(--brand-cyan)]/50 bg-[var(--brand-cyan-subtle)] text-[var(--brand-cyan)]'
                  : 'border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <ShieldAlert size={10} />
              Mistake-Free
            </button>

            <div className="inline-flex rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 text-[10px]">
              <button
                type="button"
                onClick={() => setUnit('usd')}
                className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                  !usePct ? 'bg-[var(--brand-indigo)] text-white' : 'text-[var(--text-muted)]'
                }`}
              >
                USD
              </button>
              <button
                type="button"
                onClick={() => setUnit('pct')}
                className={`rounded px-2 py-0.5 font-semibold transition-colors ${
                  usePct ? 'bg-[var(--brand-indigo)] text-white' : 'text-[var(--text-muted)]'
                }`}
              >
                %
              </button>
            </div>
          </div>
        </div>

        {/* Mock dashboard body */}
        <div className="p-4 sm:p-6 space-y-4">
          {/* 4 KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {kpis.map(({ label, value, sub, gain, loss }) => (
              <div
                key={label}
                className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-3"
              >
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)] mb-1">
                  {label}
                </p>
                <p
                  className={`text-base sm:text-lg font-bold font-mono ${
                    gain
                      ? 'text-[var(--gain-text)]'
                      : loss
                        ? 'text-[var(--loss-text)]'
                        : 'text-[var(--text)]'
                  }`}
                >
                  {value}
                </p>
                <p className="text-[10px] font-mono text-[var(--text-muted)] mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Equity Curve + Tradiary Score pill */}
          <div className="rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-[var(--text)] uppercase tracking-wider">
                  {usePct ? 'Account Growth %' : 'Equity Curve'}
                </p>
                <span className="inline-flex items-center gap-1 rounded-full bg-[var(--brand-indigo-subtle)] px-2 py-0.5 text-[10px] font-semibold text-[var(--brand-indigo)]">
                  <Award size={10} /> Score 84/100
                </span>
              </div>

              <div className="flex items-center gap-3 text-[10px] font-mono">
                <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                  <span className="h-1.5 w-3 rounded-full bg-[var(--brand-indigo)]" />
                  Actual ({usePct ? '+23.4%' : '+$5,840'})
                </span>
                {mistakeFree && (
                  <span className="inline-flex items-center gap-1 text-[var(--brand-cyan)] font-semibold">
                    <span className="h-0.5 w-3 border-t-2 border-dashed border-[var(--brand-cyan)]" />
                    Mistake-Free ({usePct ? '+29.7%' : '+$7,420'})
                  </span>
                )}
              </div>
            </div>

            <svg viewBox="0 0 440 116" className="w-full" role="img" aria-label="Interactive sample equity curve">
              <defs>
                <linearGradient id="hero-eq-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--brand-indigo)" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="var(--brand-indigo)" stopOpacity="0" />
                </linearGradient>
              </defs>
              {[28, 58, 88].map((y) => (
                <line
                  key={y}
                  x1="0"
                  y1={y}
                  x2="440"
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth="0.75"
                  strokeDasharray="3 4"
                />
              ))}
              <path d={ACTUAL_SVG.area} fill="url(#hero-eq-fill)" />
              <path
                d={ACTUAL_SVG.line}
                fill="none"
                stroke="var(--brand-indigo)"
                strokeWidth="2.25"
                strokeLinejoin="round"
              />
              <circle cx={ACTUAL_SVG.last[0]} cy={ACTUAL_SVG.last[1]} r="3.5" fill="var(--brand-indigo)" />

              {mistakeFree && (
                <>
                  <path
                    d={CLEAN_SVG.line}
                    fill="none"
                    stroke="var(--brand-cyan)"
                    strokeWidth="2"
                    strokeDasharray="5 3"
                    strokeLinejoin="round"
                  />
                  <circle cx={CLEAN_SVG.last[0]} cy={CLEAN_SVG.last[1]} r="3.5" fill="var(--brand-cyan)" />
                </>
              )}
            </svg>

            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
              <span>Linear trade-by-trade curve · Click toggles above to preview</span>
              {mistakeFree && (
                <span className="font-mono text-[var(--brand-cyan)]">
                  Eliminating 4 FOMO trades adds {usePct ? `+${((1580 / HERO_START_BAL) * 100).toFixed(1)}%` : '+$1,580'}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// 2. Deep Performance & Edge Intelligence Studio (4 Interactive Tabs)
// ═══════════════════════════════════════════════════════════════════════════════

const STUDIO_TABS = [
  { id: 'score',     label: 'Tradiary Score & Rolling', icon: Award     },
  { id: 'excursion', label: 'MFE / MAE Efficiency',     icon: Crosshair },
  { id: 'heatmap',   label: 'Day × Hour & Sessions',    icon: Grid3X3   },
  { id: 'execution', label: 'Execution & Overtrading',  icon: Layers    },
];

// Radar polygon math (6 axes, radius 74, center 110,110)
const RADAR_AXES = [
  { label: 'Win Rate',      score: 86, raw: '64.2%'   },
  { label: 'Profit Factor', score: 88, raw: '2.18'    },
  { label: 'Payoff Ratio',  score: 76, raw: '1.84×'   },
  { label: 'Recovery',      score: 94, raw: '9.1×'    },
  { label: 'Consistency',   score: 81, raw: '14/18d'  },
  { label: 'Discipline',    score: 78, raw: '91% clean' },
];

function radarPoint(idx, pct, rMax = 68, cx = 115, cy = 105) {
  const angle = -Math.PI / 2 + (idx * Math.PI * 2) / 6;
  const r = (pct / 100) * rMax;
  return [+(cx + Math.cos(angle) * r).toFixed(1), +(cy + Math.sin(angle) * r).toFixed(1)];
}

const HEATMAP_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const HEATMAP_HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
const HEATMAP_MOCK = {
  'Mon-8':  { pnl: -140, wr: 33, n: 3 },
  'Mon-9':  { pnl: +210, wr: 67, n: 3 },
  'Mon-13': { pnl: +340, wr: 75, n: 4 },
  'Mon-14': { pnl: +480, wr: 80, n: 5 },
  'Mon-17': { pnl: -220, wr: 25, n: 4 },
  'Tue-9':  { pnl: +290, wr: 75, n: 4 },
  'Tue-10': { pnl: +160, wr: 67, n: 3 },
  'Tue-13': { pnl: +520, wr: 83, n: 6 },
  'Tue-14': { pnl: +410, wr: 75, n: 4 },
  'Tue-18': { pnl: -190, wr: 33, n: 3 },
  'Wed-8':  { pnl: +180, wr: 67, n: 3 },
  'Wed-12': { pnl: +310, wr: 75, n: 4 },
  'Wed-13': { pnl: +640, wr: 86, n: 7 },
  'Wed-14': { pnl: +590, wr: 80, n: 5 },
  'Wed-15': { pnl: +240, wr: 67, n: 3 },
  'Thu-9':  { pnl: +260, wr: 67, n: 3 },
  'Thu-13': { pnl: +380, wr: 75, n: 4 },
  'Thu-14': { pnl: +440, wr: 80, n: 5 },
  'Thu-16': { pnl: -110, wr: 40, n: 5 },
  'Thu-19': { pnl: -310, wr: 20, n: 5 },
  'Fri-9':  { pnl: +190, wr: 67, n: 3 },
  'Fri-13': { pnl: +270, wr: 75, n: 4 },
  'Fri-15': { pnl: -260, wr: 25, n: 4 },
  'Fri-18': { pnl: -350, wr: 0,  n: 3 },
};

const MFE_MAE_POINTS = [
  { sym: 'XAUUSD', mae: 45,  pnl: +320, mfe: 380 },
  { sym: 'XAUUSD', mae: 65,  pnl: +410, mfe: 460 },
  { sym: 'EURUSD', mae: 30,  pnl: +190, mfe: 220 },
  { sym: 'NAS100', mae: 95,  pnl: +260, mfe: 390 },
  { sym: 'BTCUSD', mae: 55,  pnl: +480, mfe: 520 },
  { sym: 'GBPUSD', mae: 120, pnl: +140, mfe: 290 },
  { sym: 'XAUUSD', mae: 160, pnl: -145, mfe: 95  },
  { sym: 'US30',   mae: 210, pnl: -195, mfe: 140 },
  { sym: 'EURUSD', mae: 140, pnl: -110, mfe: 30  },
  { sym: 'XAUUSD', mae: 245, pnl: -230, mfe: 185 },
];

export function AnalyticsShowcaseSection() {
  const [activeTab, setActiveTab] = useState('score');
  const [hoveredCell, setHoveredCell] = useState(null);
  const [hoveredAxis, setHoveredAxis] = useState(null);

  const radarPoly = RADAR_AXES.map((a, i) => radarPoint(i, a.score).join(',')).join(' ');

  return (
    <section
      id="analytics"
      className="relative px-4 py-24 sm:px-6 border-t border-[var(--border)] overflow-hidden"
    >
      {/* Ambient glows */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div
          className="absolute top-1/4 right-0 h-[520px] w-[520px] rounded-full opacity-[0.06] blur-[130px]"
          style={{ background: 'var(--brand-indigo)' }}
        />
        <div
          className="absolute bottom-0 left-0 h-[460px] w-[460px] rounded-full opacity-[0.05] blur-[120px]"
          style={{ background: 'var(--brand-cyan)' }}
        />
      </div>

      <div className="mx-auto max-w-6xl relative">
        {/* Section header */}
        <div className="text-center mb-12">
          <div
            className="mb-5 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold"
            style={{
              borderColor: 'rgba(91,108,255,0.35)',
              background:  'var(--brand-indigo-subtle)',
              color:       'var(--brand-indigo)',
            }}
          >
            <Sparkles size={12} />
            Edge Intelligence — Pro Analytics Suite
          </div>
          <h2 className="text-3xl font-extrabold font-display sm:text-4xl lg:text-5xl mb-5">
            Find where you make money —{' '}
            <span style={{ color: 'var(--brand-cyan)' }}>and where you give it back.</span>
          </h2>
          <p className="text-[var(--text-muted)] max-w-2xl mx-auto leading-relaxed sm:text-lg">
            Everything serious traders pay $50+/month for in Edgewonk and TradeZella — Tradiary Score,
            automated MFE/MAE analysis, Day × Hour heatmaps, overtrading detection, and Mistake-Free curves — included free.
          </p>
        </div>

        {/* Interactive Tab Selector */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {STUDIO_TABS.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all duration-200 ${
                  active
                    ? 'border-[var(--brand-indigo)] bg-[var(--brand-indigo)] text-white shadow-glow'
                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-muted)] hover:border-[var(--brand-indigo)]/40 hover:text-[var(--text)]'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            );
          })}
        </div>

        {/* Interactive Studio Stage */}
        <div
          className="rounded-2xl border overflow-hidden shadow-[0_32px_80px_rgba(0,0,0,0.35)] mb-12"
          style={{
            borderColor: 'var(--border)',
            background:  'linear-gradient(135deg, var(--surface) 0%, var(--surface-raised) 100%)',
          }}
        >
          {/* ── TAB 1: Tradiary Score + Rolling Performance ── */}
          {activeTab === 'score' && (
            <div className="grid lg:grid-cols-2">
              <div className="p-7 sm:p-10 flex flex-col justify-center">
                <span className="text-xs font-bold uppercase tracking-widest text-[var(--brand-indigo)] mb-2">
                  Tradiary Score &amp; Rolling Edge
                </span>
                <h3 className="text-2xl font-bold text-[var(--text)] mb-3 leading-snug">
                  One composite score. Six transparent axes.
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
                  Instantly pinpoint your weakest link across Win Rate, Profit Factor, Payoff Ratio,
                  Recovery, Consistency, and Discipline. Pair it with trailing 5-, 10-, and 20-trade
                  rolling trends to catch edge decay weeks before it hits your all-time stats.
                </p>

                <div className="grid grid-cols-2 gap-2.5 mb-6">
                  {RADAR_AXES.map((a) => (
                    <div
                      key={a.label}
                      onMouseEnter={() => setHoveredAxis(a.label)}
                      onMouseLeave={() => setHoveredAxis(null)}
                      className={`rounded-xl border px-3 py-2 text-xs transition-colors cursor-default ${
                        hoveredAxis === a.label
                          ? 'border-[var(--brand-indigo)] bg-[var(--brand-indigo-subtle)]'
                          : 'border-[var(--border)] bg-[var(--surface)]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[var(--text-muted)]">{a.label}</span>
                        <span className="font-mono font-bold text-[var(--brand-indigo)]">{a.score}</span>
                      </div>
                      <p className="text-[11px] font-mono text-[var(--text)] mt-0.5">{a.raw}</p>
                    </div>
                  ))}
                </div>

                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-indigo)] hover:underline"
                >
                  Calculate your Tradiary Score <ArrowRight size={14} />
                </Link>
              </div>

              <div className="p-7 sm:p-10 border-t lg:border-t-0 lg:border-l border-[var(--border)] flex flex-col justify-between gap-4 bg-[var(--surface)]/40">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text)]">6-Axis Fingerprint</span>
                  <span className="rounded-full border border-[var(--brand-cyan)]/40 bg-[var(--brand-cyan-subtle)] px-2.5 py-0.5 text-xs font-mono font-bold text-[var(--brand-cyan)]">
                    84 / 100 · Strong
                  </span>
                </div>

                <svg viewBox="0 0 230 210" className="w-full max-w-[260px] mx-auto" role="img" aria-label="Tradiary Score 6-axis radar chart">
                  {[25, 50, 75, 100].map((lvl) => (
                    <polygon
                      key={lvl}
                      points={RADAR_AXES.map((_, i) => radarPoint(i, lvl).join(',')).join(' ')}
                      fill="none"
                      stroke="var(--border)"
                      strokeWidth="0.8"
                    />
                  ))}
                  {RADAR_AXES.map((a, i) => {
                    const [x, y] = radarPoint(i, 100);
                    const [lx, ly] = radarPoint(i, 122);
                    const isHov = hoveredAxis === a.label;
                    return (
                      <g key={a.label}>
                        <line x1="115" y1="105" x2={x} y2={y} stroke="var(--border)" strokeWidth="0.8" />
                        <text
                          x={lx}
                          y={ly + 3}
                          textAnchor="middle"
                          fontSize="8.5"
                          fontWeight={isHov ? '700' : '500'}
                          fill={isHov ? 'var(--brand-indigo)' : 'var(--text-muted)'}
                        >
                          {a.label}
                        </text>
                      </g>
                    );
                  })}
                  <polygon
                    points={radarPoly}
                    fill="rgba(91,108,255,0.26)"
                    stroke="var(--brand-indigo)"
                    strokeWidth="2"
                  />
                  {RADAR_AXES.map((a, i) => {
                    const [px, py] = radarPoint(i, a.score);
                    return (
                      <circle key={a.label} cx={px} cy={py} r="3" fill="var(--brand-cyan)" />
                    );
                  })}
                </svg>

                {/* Mini rolling trend bar */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 flex items-center justify-between text-xs">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      Rolling 10-Trade Window
                    </p>
                    <p className="font-mono font-bold text-[var(--brand-cyan)] mt-0.5">
                      70.0% WR <span className="text-[var(--gain-text)] ml-2">+$148 / trade</span>
                    </p>
                  </div>
                  <span className="rounded-md bg-[var(--gain-subtle)] px-2 py-1 text-[10px] font-semibold text-[var(--gain-text)]">
                    ↑ Trending above avg
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 2: Automated MFE / MAE Efficiency ── */}
          {activeTab === 'excursion' && (
            <div className="grid lg:grid-cols-2">
              <div className="p-7 sm:p-10 flex flex-col justify-center">
                <span className="text-xs font-bold uppercase tracking-widest text-[var(--brand-cyan)] mb-2">
                  Automated MFE / MAE Analysis
                </span>
                <h3 className="text-2xl font-bold text-[var(--text)] mb-3 leading-snug">
                  Know if your stops are too wide — or your exits too early.
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
                  Tradiary automatically scans historical candle highs and lows during every closed trade
                  to calculate Maximum Favorable Excursion (MFE) and Maximum Adverse Excursion (MAE).
                  See how much heat your winners actually take and how much profit you leave on the table.
                </p>

                <div className="grid grid-cols-2 gap-3 mb-6">
                  {[
                    { label: 'Profit Capture',   value: '74.2%',   sub: 'of peak MFE on winners', tone: 'text-[var(--brand-cyan)]' },
                    { label: 'Left on Table',    value: '$1,120',  sub: 'unrealized peak giveback', tone: 'text-[var(--warning)]' },
                    { label: 'Avg Winner MAE',   value: '-0.38R',  sub: 'heat survived by winners', tone: 'text-[var(--loss-text)]' },
                    { label: 'Green → Red',      value: '3 trades', sub: 'went +0.5R before losing', tone: 'text-[var(--text)]' },
                  ].map((s) => (
                    <div key={s.label} className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-[var(--text-muted)]">{s.label}</p>
                      <p className={`text-lg font-bold font-mono mt-0.5 ${s.tone}`}>{s.value}</p>
                      <p className="text-[10px] text-[var(--text-muted)] mt-0.5">{s.sub}</p>
                    </div>
                  ))}
                </div>

                <Link
                  to="/signup"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand-cyan)] hover:underline"
                >
                  Analyze your trade efficiency free <ArrowRight size={14} />
                </Link>
              </div>

              <div className="p-7 sm:p-10 border-t lg:border-t-0 lg:border-l border-[var(--border)] flex flex-col justify-center bg-[var(--surface)]/40">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-[var(--text)]">MAE (Heat Taken) vs. Realized P&amp;L</span>
                  <span className="text-[10px] font-mono text-[var(--text-muted)]">Stop-Loss Efficiency</span>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <svg viewBox="0 0 360 190" className="w-full" role="img" aria-label="MAE vs Realized P&L scatter plot">
                    {/* Grid */}
                    {[30, 75, 120, 165].map((y) => (
                      <line key={y} x1="28" y1={y} x2="350" y2={y} stroke="var(--border)" strokeWidth="0.7" strokeDasharray="3 3" />
                    ))}
                    {/* Zero P&L line */}
                    <line x1="28" y1="120" x2="350" y2="120" stroke="var(--text-muted)" strokeWidth="1" opacity="0.5" />
                    {/* Optimal SL threshold guide */}
                    <line x1="175" y1="14" x2="175" y2="174" stroke="var(--brand-cyan)" strokeWidth="1.2" strokeDasharray="4 3" />
                    <text x="180" y="25" fontSize="8" fontFamily="monospace" fill="var(--brand-cyan)">
                      Optimal Stop Zone
                    </text>

                    {MFE_MAE_POINTS.map((pt, i) => {
                      const cx = 36 + (pt.mae / 260) * 300;
                      const cy = 120 - (pt.pnl / 520) * 98;
                      const win = pt.pnl >= 0;
                      return (
                        <g key={i}>
                          <circle
                            cx={cx}
                            cy={cy}
                            r="6"
                            fill={win ? 'var(--gain)' : 'var(--loss)'}
                            fillOpacity="0.82"
                          />
                        </g>
                      );
                    })}

                    <text x="345" y="185" textAnchor="end" fontSize="8" fill="var(--text-muted)">
                      Max Adverse Excursion ($) →
                    </text>
                  </svg>
                </div>

                <p className="mt-3 text-[11px] text-[var(--text-muted)]">
                  Notice how every winning trade stays left of the cyan line — trades that draw down past
                  <span className="font-mono font-semibold text-[var(--text)]"> -$130</span> rarely recover.
                </p>
              </div>
            </div>
          )}

          {/* ── TAB 3: Day × Hour Heatmap & Sessions ── */}
          {activeTab === 'heatmap' && (
            <div className="grid lg:grid-cols-5">
              <div className="lg:col-span-2 p-7 sm:p-10 flex flex-col justify-center">
                <span className="text-xs font-bold uppercase tracking-widest text-[var(--brand-indigo)] mb-2">
                  Time-of-Day &amp; Session Edge
                </span>
                <h3 className="text-2xl font-bold text-[var(--text)] mb-3 leading-snug">
                  Trade your golden hours. Skip the dead zones.
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
                  Every trade is automatically bucketed into Asian, London, London–NY Overlap, and New York
                  sessions plus an interactive Day × Hour heatmap in your local timezone.
                </p>

                {/* Session summary bars */}
                <div className="space-y-2.5 text-xs">
                  {[
                    { name: 'London–NY Overlap', hrs: '12:00–17:00 UTC', pnl: '+$3,840', wr: '78%', pct: 95, pos: true },
                    { name: 'London',            hrs: '07:00–12:00 UTC', pnl: '+$1,620', wr: '68%', pct: 52, pos: true },
                    { name: 'Asian',             hrs: '00:00–07:00 UTC', pnl: '+$490',   wr: '60%', pct: 24, pos: true },
                    { name: 'New York Late',     hrs: '17:00–21:00 UTC', pnl: '-$1,140', wr: '26%', pct: 40, pos: false },
                  ].map((s) => (
                    <div key={s.name} className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-[var(--text)]">{s.name}</span>
                        <span className={`font-mono font-bold ${s.pos ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'}`}>
                          {s.pnl} <span className="text-[10px] text-[var(--text-muted)] font-normal">({s.wr})</span>
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[var(--surface-100)] overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${s.pct}%`, background: s.pos ? 'var(--gain)' : 'var(--loss)' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-3 p-7 sm:p-10 border-t lg:border-t-0 lg:border-l border-[var(--border)] flex flex-col justify-center bg-[var(--surface)]/40">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-xs font-semibold text-[var(--text)]">
                    Interactive Day × Hour P&amp;L Matrix
                  </span>
                  <div className="text-[11px] font-mono min-h-[20px]">
                    {hoveredCell ? (
                      <span className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5">
                        {hoveredCell.day} {String(hoveredCell.h).padStart(2, '0')}:00 ·{' '}
                        <strong className={hoveredCell.pnl >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'}>
                          {hoveredCell.pnl >= 0 ? `+$${hoveredCell.pnl}` : `-$${Math.abs(hoveredCell.pnl)}`}
                        </strong>{' '}
                        · {hoveredCell.wr}% WR ({hoveredCell.n})
                      </span>
                    ) : (
                      <span className="text-[var(--text-muted)]">Hover any cell to inspect</span>
                    )}
                  </div>
                </div>

                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 overflow-x-auto">
                  <div className="min-w-[420px] space-y-1.5">
                    <div className="grid gap-1" style={{ gridTemplateColumns: '38px repeat(12, minmax(0, 1fr))' }}>
                      <span />
                      {HEATMAP_HOURS.map((h) => (
                        <span key={h} className="text-center text-[10px] font-mono text-[var(--text-muted)]">
                          {String(h).padStart(2, '0')}h
                        </span>
                      ))}
                    </div>
                    {HEATMAP_DAYS.map((day) => (
                      <div
                        key={day}
                        className="grid gap-1 items-center"
                        style={{ gridTemplateColumns: '38px repeat(12, minmax(0, 1fr))' }}
                      >
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">{day}</span>
                        {HEATMAP_HOURS.map((h) => {
                          const cell = HEATMAP_MOCK[`${day}-${h}`];
                          if (!cell) {
                            return <div key={h} className="h-8 rounded bg-[var(--surface-100)] border border-[var(--border)]/40" />;
                          }
                          const alpha = Math.max(0.28, Math.min(0.92, Math.abs(cell.pnl) / 640));
                          const bg = cell.pnl >= 0
                            ? `rgba(34, 197, 94, ${alpha.toFixed(2)})`
                            : `rgba(239, 68, 68, ${alpha.toFixed(2)})`;
                          return (
                            <button
                              key={h}
                              type="button"
                              onMouseEnter={() => setHoveredCell({ day, h, ...cell })}
                              onMouseLeave={() => setHoveredCell(null)}
                              className="h-8 rounded text-[10px] font-mono font-bold text-white transition-transform hover:scale-110"
                              style={{ backgroundColor: bg }}
                            >
                              {cell.n}
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 4: Execution, Overtrading, Hold Time & Fee Drag ── */}
          {activeTab === 'execution' && (
            <div className="grid lg:grid-cols-2">
              <div className="p-7 sm:p-10 flex flex-col justify-center">
                <span className="text-xs font-bold uppercase tracking-widest text-[var(--brand-cyan)] mb-2">
                  Behavioral &amp; Execution Edge
                </span>
                <h3 className="text-2xl font-bold text-[var(--text)] mb-3 leading-snug">
                  Expose overtrading, directional bias, and fee drag in seconds.
                </h3>
                <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
                  Compare Long vs. Short performance, see whether your 3rd+ trade of the day bleeds
                  your morning profits, check if you hold losers longer than winners, and measure
                  exact commissions &amp; swaps against gross P&amp;L.
                </p>

                {/* Long vs Short mini split */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-indigo)]">
                        <TrendingUp size={12} /> LONG
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">31 trades</span>
                    </div>
                    <p className="text-lg font-bold font-mono text-[var(--gain-text)]">+$4,620</p>
                    <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">71.0% WR · PF 2.64</p>
                  </div>
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="inline-flex items-center gap-1 font-semibold text-[var(--brand-cyan)]">
                        <TrendingDown size={12} /> SHORT
                      </span>
                      <span className="font-mono text-[var(--text-muted)]">22 trades</span>
                    </div>
                    <p className="text-lg font-bold font-mono text-[var(--gain-text)]">+$1,220</p>
                    <p className="text-[11px] font-mono text-[var(--text-muted)] mt-0.5">54.5% WR · PF 1.48</p>
                  </div>
                </div>
              </div>

              <div className="p-7 sm:p-10 border-t lg:border-t-0 lg:border-l border-[var(--border)] space-y-4 bg-[var(--surface)]/40 flex flex-col justify-center">
                {/* Overtrading Nth trade of day */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-[var(--text)]">Overtrading — Nth Trade of Day</span>
                    <span className="text-[10px] font-semibold text-[var(--warning)] bg-[var(--warning-subtle)] px-2 py-0.5 rounded-full">
                      Stop after 2nd trade
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 items-end h-24 pt-2">
                    {[
                      { label: '1st',  pnl: '+$3,920', h: 86, pos: true  },
                      { label: '2nd',  pnl: '+$2,740', h: 64, pos: true  },
                      { label: '3rd',  pnl: '-$280',   h: 24, pos: false },
                      { label: '4th+', pnl: '-$540',   h: 38, pos: false },
                    ].map((b) => (
                      <div key={b.label} className="flex flex-col items-center justify-end h-full gap-1">
                        <span className={`text-[10px] font-mono font-bold ${b.pos ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'}`}>
                          {b.pnl}
                        </span>
                        <div
                          className="w-full max-w-[44px] rounded-t-md"
                          style={{
                            height: `${b.h}%`,
                            background: b.pos ? 'var(--gain)' : 'var(--loss)',
                            opacity: 0.88,
                          }}
                        />
                        <span className="text-[10px] text-[var(--text-muted)]">{b.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Hold time + Fee drag row */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <Clock size={11} /> Avg Hold Time
                    </span>
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[var(--text-muted)]">Winners</span>
                      <strong className="text-[var(--gain-text)]">42m</strong>
                    </div>
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[var(--text-muted)]">Losers</span>
                      <strong className="text-[var(--loss-text)]">18m</strong>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 space-y-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                      <Receipt size={11} /> Fee Drag (4.1%)
                    </span>
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[var(--text-muted)]">Gross</span>
                      <strong className="text-[var(--gain-text)]">+$6,090</strong>
                    </div>
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-[var(--text-muted)]">Fees</span>
                      <strong className="text-[var(--text)]">-$250</strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Supporting capability strip (4 compact cards) */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon:  ShieldAlert,
              title: 'Mistake-Free Equity',
              desc:  'Overlay what your P&L would look like without tagged FOMO or revenge trades.',
              color: 'var(--brand-cyan)',
            },
            {
              icon:  Activity,
              title: 'Emotion, Grade & Playbook',
              desc:  'Filter the entire dashboard by Playbook and break down P&L by mindset & A–F grade.',
              color: 'var(--brand-indigo)',
            },
            {
              icon:  TrendingUp,
              title: 'USD & % Account Growth',
              desc:  'Toggle between currency and percentage return/drawdown across funded & live accounts.',
              color: 'var(--brand-cyan)',
            },
            {
              icon:  Mail,
              title: 'Sunday Weekly Digest',
              desc:  'Automated Sunday 08:00 UTC recap delivered both in-app and straight to your inbox.',
              color: 'var(--brand-indigo)',
            },
          ].map(({ icon: Icon, title, desc, color }) => (
            <div
              key={title}
              className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-5 transition-all duration-200 hover:border-[var(--brand-indigo)]/35 hover:shadow-card-hover"
            >
              <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--surface-100)]">
                <Icon size={16} style={{ color }} />
              </div>
              <h3 className="text-sm font-semibold text-[var(--text)] mb-1">{title}</h3>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// 3. Actually Playable Trade Replay Preview (Live HUD, Levels, Vol, EMA 9/20)
// ═══════════════════════════════════════════════════════════════════════════════

// Sample XAUUSD 5m LONG trade: entry at idx 11 (2648.50), SL 2642.00, TP 2664.00, exit at idx 22 (2661.40)
const DEMO_CANDLES = [
  { t: '12:35', o: 2647.2, h: 2648.4, l: 2645.8, c: 2646.4, v: 42 },
  { t: '12:40', o: 2646.4, h: 2647.1, l: 2644.6, c: 2645.1, v: 55 },
  { t: '12:45', o: 2645.1, h: 2646.8, l: 2644.2, c: 2646.2, v: 38 },
  { t: '12:50', o: 2646.2, h: 2647.0, l: 2644.8, c: 2645.4, v: 35 },
  { t: '12:55', o: 2645.4, h: 2646.3, l: 2643.9, c: 2644.5, v: 49 },
  { t: '13:00', o: 2644.5, h: 2646.0, l: 2643.6, c: 2645.6, v: 62 },
  { t: '13:05', o: 2645.6, h: 2647.2, l: 2645.1, c: 2646.8, v: 58 },
  { t: '13:10', o: 2646.8, h: 2647.5, l: 2645.5, c: 2646.0, v: 44 },
  { t: '13:15', o: 2646.0, h: 2647.9, l: 2645.7, c: 2647.4, v: 64 },
  { t: '13:20', o: 2647.4, h: 2648.2, l: 2646.5, c: 2647.1, v: 50 },
  { t: '13:25', o: 2647.1, h: 2648.8, l: 2646.8, c: 2648.5, v: 76 }, // idx 10 (Entry!)
  { t: '13:30', o: 2648.5, h: 2650.2, l: 2647.4, c: 2649.8, v: 84 },
  { t: '13:35', o: 2649.8, h: 2651.0, l: 2648.2, c: 2648.9, v: 61 },
  { t: '13:40', o: 2648.9, h: 2652.4, l: 2648.6, c: 2652.0, v: 92 },
  { t: '13:45', o: 2652.0, h: 2654.6, l: 2651.3, c: 2654.1, v: 88 },
  { t: '13:50', o: 2654.1, h: 2655.2, l: 2652.4, c: 2653.2, v: 67 },
  { t: '13:55', o: 2653.2, h: 2656.8, l: 2653.0, c: 2656.4, v: 95 },
  { t: '14:00', o: 2656.4, h: 2658.9, l: 2655.6, c: 2658.2, v: 100 },
  { t: '14:05', o: 2658.2, h: 2659.4, l: 2656.8, c: 2657.6, v: 74 },
  { t: '14:10', o: 2657.6, h: 2660.8, l: 2657.2, c: 2660.2, v: 91 },
  { t: '14:15', o: 2660.2, h: 2662.5, l: 2659.6, c: 2661.4, v: 86 }, // idx 20 (Exit!)
  { t: '14:20', o: 2661.4, h: 2662.2, l: 2659.2, c: 2659.8, v: 58 },
  { t: '14:25', o: 2659.8, h: 2660.6, l: 2658.1, c: 2658.9, v: 52 },
  { t: '14:30', o: 2658.9, h: 2659.8, l: 2657.4, c: 2658.0, v: 46 },
];

const DEMO_ENTRY_IDX = 10;
const DEMO_EXIT_IDX  = 20;
const DEMO_ENTRY_PX  = 2648.5;
const DEMO_EXIT_PX   = 2661.4;
const DEMO_SL_PX     = 2642.5;
const DEMO_TP_PX     = 2663.5;
const DEMO_QTY       = 25; // $25 per $1 move → +$322.50 realized (+2.15R)

function calcDemoEma(period) {
  const k = 2 / (period + 1);
  let prev = DEMO_CANDLES[0].c;
  return DEMO_CANDLES.map((c, i) => {
    const val = i === 0 ? c.c : c.c * k + prev * (1 - k);
    prev = val;
    return val;
  });
}
const DEMO_EMA9  = calcDemoEma(9);
const DEMO_EMA20 = calcDemoEma(20);

export function InteractiveReplayPreview() {
  const [revealed, setRevealed]     = useState(18);
  const [playing, setPlaying]       = useState(false);
  const [showLevels, setShowLevels] = useState(true);
  const [showVol, setShowVol]       = useState(true);
  const [showEma, setShowEma]       = useState(true);
  const timerRef = useRef(null);

  useEffect(() => {
    if (!playing) {
      if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
      return;
    }
    timerRef.current = setInterval(() => {
      setRevealed((r) => {
        if (r >= DEMO_CANDLES.length) {
          setPlaying(false);
          return DEMO_CANDLES.length;
        }
        return r + 1;
      });
    }, 240);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [playing]);

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
    } else {
      if (revealed >= DEMO_CANDLES.length) setRevealed(DEMO_ENTRY_IDX + 1);
      setPlaying(true);
    }
  };

  const minPx = 2641.5;
  const maxPx = 2665.0;
  const mapY  = (px) => +(168 - ((px - minPx) / (maxPx - minPx)) * 150).toFixed(1);
  const stepX = 368 / DEMO_CANDLES.length;

  const curIdx    = Math.max(0, revealed - 1);
  const curCandle = DEMO_CANDLES[curIdx];
  const phase     = curIdx >= DEMO_EXIT_IDX ? 'closed' : curIdx >= DEMO_ENTRY_IDX ? 'in' : 'pre';

  const livePnl = useMemo(() => {
    if (phase === 'pre') return null;
    const refPx = phase === 'closed' ? DEMO_EXIT_PX : curCandle.c;
    return (refPx - DEMO_ENTRY_PX) * DEMO_QTY;
  }, [phase, curCandle]);

  const liveR = livePnl != null ? livePnl / ((DEMO_ENTRY_PX - DEMO_SL_PX) * DEMO_QTY) : null;

  const { runMfe, runMae } = useMemo(() => {
    if (curIdx < DEMO_ENTRY_IDX) return { runMfe: null, runMae: null };
    const end = Math.min(curIdx, DEMO_EXIT_IDX);
    let hi = DEMO_ENTRY_PX;
    let lo = DEMO_ENTRY_PX;
    for (let i = DEMO_ENTRY_IDX; i <= end; i++) {
      if (DEMO_CANDLES[i].h > hi) hi = DEMO_CANDLES[i].h;
      if (DEMO_CANDLES[i].l < lo) lo = DEMO_CANDLES[i].l;
    }
    return {
      runMfe: (hi - DEMO_ENTRY_PX) * DEMO_QTY,
      runMae: (lo - DEMO_ENTRY_PX) * DEMO_QTY,
    };
  }, [curIdx]);

  const emaPath = (arr) =>
    arr
      .slice(0, revealed)
      .map((v, i) => `${i ? 'L' : 'M'}${(10 + i * stepX + stepX / 2).toFixed(1)},${mapY(v)}`)
      .join(' ');

  return (
    <div
      className="relative flex flex-col justify-start p-5 sm:p-7 border-t lg:border-t-0 lg:border-l gap-2.5"
      style={{
        borderColor: 'rgba(91,108,255,0.2)',
        background:  'linear-gradient(135deg, rgba(91,108,255,0.04), rgba(34,211,238,0.04))',
      }}
    >
      {/* Topbar: symbol + overlay toggles */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text)]">
            XAUUSD · 5m
          </span>
          <span className="rounded-full bg-[var(--brand-indigo-subtle)] px-2 py-0.5 text-[9px] font-semibold text-[var(--brand-indigo)]">
            INTERACTIVE DEMO
          </span>
        </div>

        <div className="flex items-center gap-1">
          {[
            { active: showLevels, toggle: () => setShowLevels((v) => !v), label: 'Levels'   },
            { active: showVol,    toggle: () => setShowVol((v) => !v),    label: 'Vol'      },
            { active: showEma,    toggle: () => setShowEma((v) => !v),    label: 'EMA 9/20' },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.toggle}
              className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold transition-colors ${
                btn.active
                  ? 'border-[var(--brand-indigo)]/50 bg-[var(--brand-indigo-subtle)] text-[var(--brand-indigo)]'
                  : 'border-[var(--border)] text-[var(--text-muted)]'
              }`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Replay HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-[11px]">
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-bold uppercase ${
              phase === 'in'
                ? 'bg-[var(--brand-indigo-subtle)] text-[var(--brand-indigo)]'
                : phase === 'closed'
                  ? 'bg-[var(--gain-subtle)] text-[var(--gain-text)]'
                  : 'bg-[var(--surface-100)] text-[var(--text-muted)]'
            }`}
          >
            {phase === 'pre' ? 'Pre-Entry' : phase === 'in' ? 'In Trade' : 'Closed'}
          </span>
          <span className="font-mono text-[var(--text-muted)]">{curCandle.t}</span>
          <span className="font-mono font-semibold text-[var(--text)]">{curCandle.c.toFixed(1)}</span>
        </div>

        <div className="flex items-center gap-2.5 font-mono">
          {livePnl != null && (
            <span className={`font-bold ${livePnl >= 0 ? 'text-[var(--gain-text)]' : 'text-[var(--loss-text)]'}`}>
              {livePnl >= 0 ? '+' : '-'}${Math.abs(livePnl).toFixed(0)}{' '}
              <span className="text-[10px] font-normal text-[var(--text-muted)]">
                ({liveR >= 0 ? '+' : ''}{liveR.toFixed(2)}R)
              </span>
            </span>
          )}
          {runMfe != null && (
            <span className="hidden sm:inline text-[10px] text-[var(--text-muted)]">
              MFE <strong className="text-[var(--gain-text)]">+${runMfe.toFixed(0)}</strong>
              {' · '}
              MAE <strong className="text-[var(--loss-text)]">-${Math.abs(runMae || 0).toFixed(0)}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Candlestick SVG */}
      <div className="rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
        <svg viewBox="0 0 388 202" className="w-full" role="img" aria-label="Playable Trade Replay preview">
          {/* Horizontal grid */}
          {[38, 78, 118, 158].map((y) => (
            <line key={y} x1="0" y1={y} x2="388" y2={y} stroke="var(--border)" strokeWidth="0.5" strokeDasharray="2 4" opacity="0.7" />
          ))}

          {/* Levels: Entry / SL / TP / Exit (exit spoiler-free!) */}
          {showLevels && (
            <>
              {/* TP */}
              <line x1="0" y1={mapY(DEMO_TP_PX)} x2="388" y2={mapY(DEMO_TP_PX)} stroke="#22C55E" strokeWidth="1" strokeDasharray="4 3" opacity="0.85" />
              <text x="384" y={mapY(DEMO_TP_PX) - 3} textAnchor="end" fontSize="7.5" fontFamily="monospace" fill="#22C55E">
                TP {DEMO_TP_PX.toFixed(1)}
              </text>
              {/* Entry */}
              <line x1="0" y1={mapY(DEMO_ENTRY_PX)} x2="388" y2={mapY(DEMO_ENTRY_PX)} stroke="#5B6CFF" strokeWidth="1" strokeDasharray="4 3" opacity="0.8" />
              <text x="384" y={mapY(DEMO_ENTRY_PX) - 3} textAnchor="end" fontSize="7.5" fontFamily="monospace" fill="#5B6CFF">
                Entry {DEMO_ENTRY_PX.toFixed(1)}
              </text>
              {/* SL */}
              <line x1="0" y1={mapY(DEMO_SL_PX)} x2="388" y2={mapY(DEMO_SL_PX)} stroke="#EF4444" strokeWidth="1" strokeDasharray="4 3" opacity="0.85" />
              <text x="384" y={mapY(DEMO_SL_PX) - 3} textAnchor="end" fontSize="7.5" fontFamily="monospace" fill="#EF4444">
                SL {DEMO_SL_PX.toFixed(1)}
              </text>
              {/* Exit (only once revealed past exitIdx!) */}
              {revealed > DEMO_EXIT_IDX && (
                <>
                  <line x1="0" y1={mapY(DEMO_EXIT_PX)} x2="388" y2={mapY(DEMO_EXIT_PX)} stroke="#22D3EE" strokeWidth="1" strokeDasharray="2 2" opacity="0.9" />
                  <text x="384" y={mapY(DEMO_EXIT_PX) + 9} textAnchor="end" fontSize="7.5" fontFamily="monospace" fill="#22D3EE">
                    Exit {DEMO_EXIT_PX.toFixed(1)}
                  </text>
                </>
              )}
            </>
          )}

          {/* Volume histogram at bottom */}
          {showVol &&
            DEMO_CANDLES.slice(0, revealed).map((c, i) => {
              const x = 10 + i * stepX;
              const vh = (c.v / 100) * 26;
              return (
                <rect
                  key={`v-${i}`}
                  x={x + 2}
                  y={198 - vh}
                  width={Math.max(stepX - 4, 4)}
                  height={vh}
                  rx="1"
                  fill={c.c >= c.o ? 'rgba(34,197,94,0.28)' : 'rgba(239,68,68,0.28)'}
                />
              );
            })}

          {/* EMA 9 & EMA 20 */}
          {showEma && revealed > 1 && (
            <>
              <path d={emaPath(DEMO_EMA20)} fill="none" stroke="#F59E0B" strokeWidth="1.2" opacity="0.85" />
              <path d={emaPath(DEMO_EMA9)}  fill="none" stroke="#22D3EE" strokeWidth="1.3" opacity="0.9" />
            </>
          )}

          {/* Candles */}
          {DEMO_CANDLES.slice(0, revealed).map((c, i) => {
            const x       = 10 + i * stepX;
            const cx      = x + stepX / 2;
            const isGreen = c.c >= c.o;
            const color   = isGreen ? '#22C55E' : '#EF4444';
            const yTop    = mapY(Math.max(c.o, c.c));
            const yBot    = mapY(Math.min(c.o, c.c));
            const bodyH   = Math.max(yBot - yTop, 1.5);
            return (
              <g key={i}>
                <line x1={cx} y1={mapY(c.h)} x2={cx} y2={mapY(c.l)} stroke={color} strokeWidth="1.1" />
                <rect x={x + 2.5} y={yTop} width={Math.max(stepX - 5, 5)} height={bodyH} rx="1" fill={color} />
              </g>
            );
          })}

          {/* Progressive Entry marker */}
          {revealed > DEMO_ENTRY_IDX && (() => {
            const cx = 10 + DEMO_ENTRY_IDX * stepX + stepX / 2;
            const y  = mapY(DEMO_CANDLES[DEMO_ENTRY_IDX].l) + 6;
            return (
              <g>
                <polygon points={`${cx - 4},${y + 7} ${cx},${y} ${cx + 4},${y + 7}`} fill="#5B6CFF" />
                <text x={cx} y={y + 16} textAnchor="middle" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="#5B6CFF">
                  Long
                </text>
              </g>
            );
          })()}

          {/* Progressive Exit marker (spoiler-free!) */}
          {revealed > DEMO_EXIT_IDX && (() => {
            const cx = 10 + DEMO_EXIT_IDX * stepX + stepX / 2;
            const y  = mapY(DEMO_CANDLES[DEMO_EXIT_IDX].h) - 6;
            return (
              <g>
                <polygon points={`${cx - 4},${y - 7} ${cx},${y} ${cx + 4},${y - 7}`} fill="#22D3EE" />
                <text x={cx} y={y - 10} textAnchor="middle" fontSize="7.5" fontFamily="monospace" fontWeight="700" fill="#22D3EE">
                  Exit
                </text>
              </g>
            );
          })()}
        </svg>
      </div>

      {/* Real interactive playback controls */}
      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5 space-y-2">
        <div className="flex items-center gap-2.5">
          <span className="text-[10px] font-mono text-[var(--text-muted)] w-6 text-right">{revealed}</span>
          <input
            type="range"
            min={1}
            max={DEMO_CANDLES.length}
            value={revealed}
            onChange={(e) => { setPlaying(false); setRevealed(Number(e.target.value)); }}
            aria-label="Replay scrubber"
            className="flex-1 h-1.5 cursor-pointer"
            style={{ accentColor: 'var(--brand-indigo)' }}
          />
          <span className="text-[10px] font-mono text-[var(--text-muted)] w-6">{DEMO_CANDLES.length}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => { setPlaying(false); setRevealed((r) => Math.max(1, r - 1)); }}
            disabled={revealed <= 1}
            aria-label="Step back"
            className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-35"
          >
            <ChevronLeft size={13} />
          </button>

          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1 rounded-lg bg-[var(--brand-indigo)] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90"
          >
            {playing ? <><Pause size={11} /> Pause</> : <><Play size={11} /> {revealed >= DEMO_CANDLES.length ? 'Replay' : 'Play'}</>}
          </button>

          <button
            type="button"
            onClick={() => { setPlaying(false); setRevealed((r) => Math.min(DEMO_CANDLES.length, r + 1)); }}
            disabled={revealed >= DEMO_CANDLES.length}
            aria-label="Step forward"
            className="rounded-lg border border-[var(--border)] p-1.5 text-[var(--text-muted)] hover:text-[var(--text)] disabled:opacity-35"
          >
            <ChevronRight size={13} />
          </button>

          <div className="flex-1" />

          <button
            type="button"
            onClick={() => { setPlaying(false); setRevealed(DEMO_ENTRY_IDX + 1); }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-indigo)] hover:bg-[var(--surface-100)]"
          >
            <SkipBack size={10} /> Entry
          </button>
          <button
            type="button"
            onClick={() => { setPlaying(false); setRevealed(DEMO_EXIT_IDX + 1); }}
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] px-2.5 py-1 text-[11px] font-medium text-[var(--brand-cyan)] hover:bg-[var(--surface-100)]"
          >
            Exit <SkipForward size={10} />
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--text-muted)]">
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-[#5B6CFF]" /> Entry</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-[#EF4444]" /> SL</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-[#22C55E]" /> TP</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-[#22D3EE]" /> EMA 9</span>
        <span className="inline-flex items-center gap-1"><span className="h-0.5 w-3 bg-[#F59E0B]" /> EMA 20</span>
        <span className="ml-auto font-mono">Try Play / Scrub!</span>
      </div>
    </div>
  );
}
