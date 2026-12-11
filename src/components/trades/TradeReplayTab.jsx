/**
 * components/trades/TradeReplayTab.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Professional Trade Replay player powered by lightweight-charts v5.
 *
 * Features
 * ─────────
 * • Timeframe switcher (1m 5m 15m 30m 1h 1d) with Yahoo intraday age guards
 * • Live Replay HUD: timestamp (user timezone), OHLC, trade state
 *   (Pre-Entry / In Trade / Closed), live floating P&L + R-Multiple, running MFE/MAE
 * • Horizontal price lines: Entry, Stop Loss, Take Profit, and Exit (revealed on exit)
 * • Basis-spread detection & optional Basis-Aligned overlay for futures proxies (e.g. XAUUSD → GC=F)
 * • Direction-aware, spoiler-free progressive Entry/Exit markers (v5 createSeriesMarkers)
 * • Streaming O(1) playback via series.update() — preserves pan/zoom while playing
 * • Toggleable overlays: Levels, Volume histogram, EMA 9 & EMA 20
 * • Dynamic price precision for Forex (5d / JPY 3d), Crypto, Metals & Stocks
 * • Live Dark / Light theme syncing via Redux without rebuilding the chart
 * • Step Back / Step Forward 1-candle buttons, 5 speeds, Jump to Entry/Exit,
 *   Fit View, Fullscreen mode, and keyboard shortcuts (Space, ←, →, E, X, F, Esc)
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  createChart,
  CandlestickSeries,
  HistogramSeries,
  LineSeries,
  CrosshairMode,
  LineStyle,
  createSeriesMarkers,
} from 'lightweight-charts';
import {
  Play, Pause, SkipBack, SkipForward, ChevronLeft, ChevronRight,
  AlertTriangle, Film, Info, Maximize2, Minimize2, Focus,
  SlidersHorizontal, BarChart2, TrendingUp,
} from 'lucide-react';
import { apiGetReplayData } from '@/api/trades';
import { selectTheme } from '@/features/ui/uiSlice';
import { selectCurrentUser } from '@/features/auth/authSlice';
import { formatPnL } from '@/utils/format';

// ─── Constants ────────────────────────────────────────────────────────────────

const SPEEDS = [
  { label: '0.5×', ms: 320 },
  { label: '1×',   ms: 160 },
  { label: '2×',   ms: 80  },
  { label: '4×',   ms: 35  },
  { label: '8×',   ms: 15  },
];

const TF_LABELS = ['1m', '5m', '15m', '30m', '1h', '1d'];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function inferPriceFormat(trade, candles) {
  const sym   = String(trade?.symbol || '').toUpperCase();
  const cls   = trade?.assetClass;
  const refPx = Number(trade?.entryPrice || candles?.[0]?.close || 1);

  if (cls === 'forex') {
    if (/JPY/.test(sym)) return { type: 'price', precision: 3, minMove: 0.001 };
    if (/^(XAU|XAG|XPT|XPD)/.test(sym)) return { type: 'price', precision: 2, minMove: 0.01 };
    return { type: 'price', precision: 5, minMove: 0.00001 };
  }
  if (refPx > 0 && refPx < 0.01) return { type: 'price', precision: 6, minMove: 0.000001 };
  if (refPx > 0 && refPx < 1)    return { type: 'price', precision: 4, minMove: 0.0001 };
  return { type: 'price', precision: 2, minMove: 0.01 };
}

function fmtPx(val, precision = 2) {
  if (val == null || Number.isNaN(Number(val))) return '—';
  return Number(val).toFixed(precision);
}

function formatTs(unixSec, timezone, includeDate = true) {
  if (!unixSec) return '—';
  try {
    const opts = includeDate
      ? { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timezone }
      : { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: timezone };
    return new Intl.DateTimeFormat('en-US', opts).format(new Date(unixSec * 1000));
  } catch {
    return new Date(unixSec * 1000).toISOString().slice(0, 16).replace('T', ' ');
  }
}

function computeEMA(candles, period) {
  if (!candles?.length) return [];
  const k = 2 / (period + 1);
  const out = [];
  let prev = candles[0].close;
  for (let i = 0; i < candles.length; i++) {
    const val = i === 0 ? candles[i].close : candles[i].close * k + prev * (1 - k);
    prev = val;
    out.push({ time: candles[i].time, value: Number(val.toFixed(6)) });
  }
  return out;
}

function chartThemeOptions(dark) {
  return {
    layout: {
      background: { color: dark ? '#0B1220' : '#FFFFFF' },
      textColor:  dark ? '#8A97B2' : '#5B6784',
      fontSize:   11,
      fontFamily: "'Inter', system-ui, sans-serif",
    },
    grid: {
      vertLines: { color: dark ? '#1E2A44' : '#E8EEF6', style: LineStyle.Dotted },
      horzLines: { color: dark ? '#1E2A44' : '#E8EEF6', style: LineStyle.Dotted },
    },
    rightPriceScale: {
      borderColor: dark ? '#1E2A44' : '#E2E8F0',
    },
    timeScale: {
      borderColor: dark ? '#1E2A44' : '#E2E8F0',
    },
  };
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function TradeReplayTab({ trade }) {
  const theme    = useSelector(selectTheme);
  const user     = useSelector(selectCurrentUser);
  const dark     = theme !== 'light';
  const timezone = user?.timezone || 'UTC';
  const currency = user?.baseCurrency || 'USD';

  // ── Data state ─────────────────────────────────────────────────────────────
  const [replayData,   setReplayData]   = useState(null);
  const [availableTfs, setAvailableTfs] = useState([]);
  const [selectedTf,   setSelectedTf]   = useState(null);
  const [loading,      setLoading]      = useState(true);
  const [unavailable,  setUnavailable]  = useState(null);

  // ── Playback & UI toggles ──────────────────────────────────────────────────
  const [playing,       setPlaying]       = useState(false);
  const [speedIdx,      setSpeedIdx]      = useState(1);      // default 1×
  const [revealed,      setRevealed]      = useState(0);
  const [total,         setTotal]         = useState(0);
  const [showLevels,    setShowLevels]    = useState(true);
  const [showVolume,    setShowVolume]    = useState(true);
  const [showEma,       setShowEma]       = useState(false);
  const [basisAdjusted, setBasisAdjusted] = useState(true);
  const [fullscreen,    setFullscreen]    = useState(false);

  // ── Refs ───────────────────────────────────────────────────────────────────
  const containerRef  = useRef(null);
  const chartRef      = useRef(null);
  const seriesRef     = useRef(null);
  const volSeriesRef  = useRef(null);
  const ema9Ref       = useRef(null);
  const ema20Ref      = useRef(null);
  const markersRef    = useRef(null);
  const priceLinesRef = useRef([]);
  const timerRef      = useRef(null);
  const revealedRef   = useRef(0);
  const replayDataRef = useRef(null);
  const overlaysRef   = useRef({ volume: [], ema9: [], ema20: [] });

  // ── Derived price precision & overlays ─────────────────────────────────────
  const priceFormat = useMemo(
    () => inferPriceFormat(trade, replayData?.candles),
    [trade, replayData?.candles]
  );
  const precision = priceFormat.precision;
  const isShort   = trade?.direction === 'short';

  const hasVolume      = Boolean(replayData?.meta?.hasVolume);
  const hasBasisSpread = Boolean(replayData?.meta?.hasBasisSpread);
  const activeOffset   = hasBasisSpread && basisAdjusted ? (replayData?.meta?.basisOffset || 0) : 0;

  // ── Stop playback ──────────────────────────────────────────────────────────
  const stopPlayback = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
  }, []);

  // ── Helper: build progressive, direction-aware markers ─────────────────────
  const buildMarkers = useCallback((data, revealedCount) => {
    if (!data?.markers) return [];
    const defs = [];
    const eIdx = data.entryIdx ?? 0;
    const xIdx = data.exitIdx  ?? data.candles.length - 1;
    const sameBar = eIdx === xIdx;

    if (data.markers.entry && revealedCount > eIdx) {
      defs.push({
        time:     data.markers.entry.time,
        position: isShort ? 'aboveBar' : 'belowBar',
        color:    '#5B6CFF',
        shape:    isShort ? 'arrowDown' : 'arrowUp',
        text:     `${isShort ? 'Short' : 'Long'} @ ${fmtPx(data.markers.entry.price, precision)}`,
        size:     1.2,
      });
    }
    if (data.markers.exit && revealedCount > xIdx) {
      // If entry and exit share the same bar, place exit on the opposite side so labels don't collide
      const exitPos = sameBar
        ? (isShort ? 'belowBar' : 'aboveBar')
        : (isShort ? 'belowBar' : 'aboveBar');
      defs.push({
        time:     data.markers.exit.time,
        position: exitPos,
        color:    '#22D3EE',
        shape:    isShort ? 'arrowUp' : 'arrowDown',
        text:     `Exit @ ${fmtPx(data.markers.exit.price, precision)}`,
        size:     1.2,
      });
    }
    return defs;
  }, [isShort, precision]);

  // ── Helper: render candles + overlays up to `n` (full setData) ─────────────
  const renderUpTo = useCallback((n) => {
    const data = replayDataRef.current;
    if (!data || !seriesRef.current) return;
    const clamped = Math.max(1, Math.min(n, data.candles.length));
    revealedRef.current = clamped;
    setRevealed(clamped);

    seriesRef.current.setData(data.candles.slice(0, clamped));
    volSeriesRef.current?.setData(overlaysRef.current.volume.slice(0, clamped));
    ema9Ref.current?.setData(overlaysRef.current.ema9.slice(0, clamped));
    ema20Ref.current?.setData(overlaysRef.current.ema20.slice(0, clamped));
    markersRef.current?.setMarkers(buildMarkers(data, clamped));
  }, [buildMarkers]);

  // ── Helper: stream exactly 1 next candle (O(1) smooth update) ──────────────
  const stepForwardOne = useCallback(() => {
    const data = replayDataRef.current;
    if (!data || !seriesRef.current) return false;
    const next = revealedRef.current + 1;
    if (next > data.candles.length) return false;

    const idx = next - 1;
    revealedRef.current = next;
    setRevealed(next);

    seriesRef.current.update(data.candles[idx]);
    if (overlaysRef.current.volume[idx]) volSeriesRef.current?.update(overlaysRef.current.volume[idx]);
    if (overlaysRef.current.ema9[idx])   ema9Ref.current?.update(overlaysRef.current.ema9[idx]);
    if (overlaysRef.current.ema20[idx])  ema20Ref.current?.update(overlaysRef.current.ema20[idx]);

    // Update progressive markers only when crossing entryIdx or exitIdx
    if (idx === (data.entryIdx ?? 0) || idx === (data.exitIdx ?? data.candles.length - 1)) {
      markersRef.current?.setMarkers(buildMarkers(data, next));
    }
    return true;
  }, [buildMarkers]);

  // ── Fetch replay data ──────────────────────────────────────────────────────
  const fetchData = useCallback(async (tf = null) => {
    if (!trade?._id) return;
    stopPlayback();
    setLoading(true);
    setUnavailable(null);
    setReplayData(null);
    setRevealed(0);
    revealedRef.current   = 0;
    replayDataRef.current = null;

    try {
      const params = tf ? { timeframe: tf } : {};
      const res    = await apiGetReplayData(trade._id, params);
      const data   = res.data;

      if (data.availableTimeframes) setAvailableTfs(data.availableTimeframes);

      if (!data.available) {
        setUnavailable(data.reason || 'Replay not available for this trade.');
      } else {
        replayDataRef.current = data;
        overlaysRef.current = {
          volume: data.candles.map((c) => ({
            time:  c.time,
            value: c.volume || 0,
            color: c.close >= c.open ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.28)',
          })),
          ema9:  computeEMA(data.candles, 9),
          ema20: computeEMA(data.candles, 20),
        };
        setReplayData(data);
        setSelectedTf(data.timeframe);
        setTotal(data.candles.length);

        // Start right at the entry candle so trader sees pre-entry context immediately
        const start = (data.entryIdx ?? 0) + 1;
        revealedRef.current = Math.min(start, data.candles.length);
        setRevealed(revealedRef.current);
      }
    } catch (err) {
      setUnavailable(err?.response?.data?.reason || err.message || 'Failed to load replay data.');
    } finally {
      setLoading(false);
    }
  }, [trade?._id, stopPlayback]);

  // ── Initial load ───────────────────────────────────────────────────────────
  useEffect(() => {
    fetchData(null);
    return () => stopPlayback();
  }, [trade?._id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTfClick = (tf) => {
    if (tf === selectedTf) return;
    fetchData(tf);
  };

  // ── Build chart when replayData changes ────────────────────────────────────
  useEffect(() => {
    if (!replayData || !containerRef.current) return;

    const chart = createChart(containerRef.current, {
      width:  containerRef.current.clientWidth,
      height: fullscreen ? Math.max(420, window.innerHeight - 235) : 480,
      ...chartThemeOptions(dark),
      localization: {
        timeFormatter: (ts) => formatTs(ts, timezone, true),
      },
      crosshair: {
        mode: CrosshairMode.Normal,
        vertLine: { color: '#5B6CFF', labelBackgroundColor: '#5B6CFF', width: 1, style: LineStyle.Dashed },
        horzLine: { color: '#5B6CFF', labelBackgroundColor: '#5B6CFF', width: 1, style: LineStyle.Dashed },
      },
      rightPriceScale: {
        borderColor:  dark ? '#1E2A44' : '#E2E8F0',
        scaleMargins: { top: 0.1, bottom: 0.2 },
      },
      timeScale: {
        borderColor:    dark ? '#1E2A44' : '#E2E8F0',
        timeVisible:    true,
        secondsVisible: false,
        rightOffset:    6,
        fixLeftEdge:    false,
        tickMarkFormatter: (ts) => formatTs(ts, timezone, replayData.timeframe === '1d'),
      },
    });

    // Main candlesticks
    const series = chart.addSeries(CandlestickSeries, {
      upColor:         '#22C55E',
      downColor:       '#EF4444',
      borderUpColor:   '#22C55E',
      borderDownColor: '#EF4444',
      wickUpColor:     '#4ADE80',
      wickDownColor:   '#F87171',
      priceFormat,
    });

    // Volume histogram on separate bottom overlay scale
    const volSeries = chart.addSeries(HistogramSeries, {
      priceFormat:  { type: 'volume' },
      priceScaleId: 'volume',
      visible:      showVolume && hasVolume,
      lastValueVisible: false,
      priceLineVisible: false,
    });
    chart.priceScale('volume').applyOptions({
      scaleMargins: { top: 0.82, bottom: 0 },
    });

    // EMA 9 & EMA 20 overlays
    const ema9Series = chart.addSeries(LineSeries, {
      color:            '#22D3EE',
      lineWidth:        1.5,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible:          showEma,
    });
    const ema20Series = chart.addSeries(LineSeries, {
      color:            '#F59E0B',
      lineWidth:        1.5,
      priceLineVisible: false,
      lastValueVisible: false,
      crosshairMarkerVisible: false,
      visible:          showEma,
    });

    const n = revealedRef.current;
    series.setData(replayData.candles.slice(0, n));
    volSeries.setData(overlaysRef.current.volume.slice(0, n));
    ema9Series.setData(overlaysRef.current.ema9.slice(0, n));
    ema20Series.setData(overlaysRef.current.ema20.slice(0, n));

    const markersHandle = createSeriesMarkers(series, buildMarkers(replayData, n));
    chart.timeScale().fitContent();

    chartRef.current     = chart;
    seriesRef.current    = series;
    volSeriesRef.current = volSeries;
    ema9Ref.current      = ema9Series;
    ema20Ref.current     = ema20Series;
    markersRef.current   = markersHandle;
    priceLinesRef.current = [];

    const ro = new ResizeObserver(() => {
      if (containerRef.current && chartRef.current) {
        chartRef.current.applyOptions({
          width: containerRef.current.clientWidth,
        });
      }
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      try { markersHandle?.detach?.(); } catch (_) {}
      chart.remove();
      chartRef.current      = null;
      seriesRef.current     = null;
      volSeriesRef.current  = null;
      ema9Ref.current       = null;
      ema20Ref.current      = null;
      markersRef.current    = null;
      priceLinesRef.current = [];
    };
  }, [replayData, priceFormat, timezone]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Live theme sync (no chart rebuild) ─────────────────────────────────────
  useEffect(() => {
    if (!chartRef.current) return;
    chartRef.current.applyOptions(chartThemeOptions(dark));
  }, [dark]);

  // ── Live resize on fullscreen toggle ───────────────────────────────────────
  useEffect(() => {
    if (!chartRef.current || !containerRef.current) return;
    const h = fullscreen ? Math.max(420, window.innerHeight - 235) : 480;
    chartRef.current.applyOptions({
      width:  containerRef.current.clientWidth,
      height: h,
    });
    const onWinResize = () => {
      if (!chartRef.current || !containerRef.current) return;
      chartRef.current.applyOptions({
        width:  containerRef.current.clientWidth,
        height: fullscreen ? Math.max(420, window.innerHeight - 235) : 480,
      });
    };
    window.addEventListener('resize', onWinResize);
    return () => window.removeEventListener('resize', onWinResize);
  }, [fullscreen]);

  // ── Live overlay visibility toggles ────────────────────────────────────────
  useEffect(() => {
    volSeriesRef.current?.applyOptions({ visible: showVolume && hasVolume });
  }, [showVolume, hasVolume]);

  useEffect(() => {
    ema9Ref.current?.applyOptions({ visible: showEma });
    ema20Ref.current?.applyOptions({ visible: showEma });
  }, [showEma]);

  // ── Horizontal Price Lines (Entry / SL / TP / Exit) ────────────────────────
  const exitRevealed = Boolean(replayData && revealed > (replayData.exitIdx ?? total - 1));

  useEffect(() => {
    const series = seriesRef.current;
    if (!series || !replayData?.markers) return;

    // Clear previous price lines
    for (const pl of priceLinesRef.current) {
      try { series.removePriceLine(pl); } catch (_) {}
    }
    priceLinesRef.current = [];

    if (!showLevels) return;

    const { entry, exit, stopLoss, takeProfit } = replayData.markers;
    const adj = (p) => Number(p) + activeOffset;

    if (entry?.price != null) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price:            adj(entry.price),
          color:            '#5B6CFF',
          lineWidth:        1,
          lineStyle:        LineStyle.Dashed,
          axisLabelVisible: true,
          title:            `Entry ${fmtPx(entry.price, precision)}`,
        })
      );
    }

    if (stopLoss != null) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price:            adj(stopLoss),
          color:            '#EF4444',
          lineWidth:        1,
          lineStyle:        LineStyle.Dashed,
          axisLabelVisible: true,
          title:            `SL ${fmtPx(stopLoss, precision)}`,
        })
      );
    }

    if (takeProfit != null) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price:            adj(takeProfit),
          color:            '#22C55E',
          lineWidth:        1,
          lineStyle:        LineStyle.Dashed,
          axisLabelVisible: true,
          title:            `TP ${fmtPx(takeProfit, precision)}`,
        })
      );
    }

    if (exitRevealed && exit?.price != null) {
      priceLinesRef.current.push(
        series.createPriceLine({
          price:            adj(exit.price),
          color:            '#22D3EE',
          lineWidth:        1,
          lineStyle:        LineStyle.Dotted,
          axisLabelVisible: true,
          title:            `Exit ${fmtPx(exit.price, precision)}`,
        })
      );
    }
  }, [replayData, showLevels, activeOffset, exitRevealed, precision]);

  // ── Playback engine (streaming update) ─────────────────────────────────────
  const startPlayback = useCallback(() => {
    const data = replayDataRef.current;
    if (!data || !seriesRef.current) return;

    if (revealedRef.current >= data.candles.length) {
      renderUpTo(1);
    }

    setPlaying(true);
    timerRef.current = setInterval(() => {
      if (!stepForwardOne()) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setPlaying(false);
      }
    }, SPEEDS[speedIdx].ms);
  }, [speedIdx, renderUpTo, stepForwardOne]);

  useEffect(() => {
    if (!playing) return;
    if (timerRef.current) { clearInterval(timerRef.current); timerRef.current = null; }
    timerRef.current = setInterval(() => {
      if (!stepForwardOne()) {
        clearInterval(timerRef.current);
        timerRef.current = null;
        setPlaying(false);
      }
    }, SPEEDS[speedIdx].ms);
  }, [speedIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => stopPlayback(), [stopPlayback]);

  const handlePlayPause = useCallback(() => {
    if (playing) stopPlayback();
    else startPlayback();
  }, [playing, stopPlayback, startPlayback]);

  const handleStepBack = useCallback(() => {
    stopPlayback();
    renderUpTo(revealedRef.current - 1);
  }, [stopPlayback, renderUpTo]);

  const handleStepForward = useCallback(() => {
    stopPlayback();
    stepForwardOne();
  }, [stopPlayback, stepForwardOne]);

  const handleScrub = (e) => {
    stopPlayback();
    renderUpTo(Number(e.target.value));
  };

  const jumpTo = useCallback((idx) => {
    stopPlayback();
    renderUpTo(idx + 1);
  }, [stopPlayback, renderUpTo]);

  const handleFitView = useCallback(() => {
    chartRef.current?.timeScale().fitContent();
  }, []);

  // ── Keyboard shortcuts (Space, ←, →, E, X, F, Esc) ─────────────────────────
  useEffect(() => {
    if (!replayData) return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || e.target?.isContentEditable) return;

      if (e.code === 'Space') {
        e.preventDefault();
        handlePlayPause();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.key.toLowerCase() === 'e') {
        jumpTo(replayData.entryIdx ?? 0);
      } else if (e.key.toLowerCase() === 'x') {
        jumpTo(replayData.exitIdx ?? replayData.candles.length - 1);
      } else if (e.key.toLowerCase() === 'f') {
        setFullscreen((v) => !v);
      } else if (e.key === 'Escape' && fullscreen) {
        setFullscreen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [replayData, fullscreen, handlePlayPause, handleStepBack, handleStepForward, jumpTo]);

  // ── Live HUD calculations (current candle OHLC, floating P&L, running MFE/MAE) ─
  const entryIdx = replayData?.entryIdx ?? 0;
  const exitIdx  = replayData?.exitIdx  ?? Math.max(total - 1, 0);
  const pct      = total > 0 ? (revealed / total) * 100 : 0;
  const atEnd    = revealed >= total;

  const hud = useMemo(() => {
    if (!replayData?.candles?.length || revealed < 1) return null;
    const curIdx    = Math.min(revealed - 1, replayData.candles.length - 1);
    const curCandle = replayData.candles[curIdx];
    const entryPx   = Number(trade.entryPrice);
    const qty       = Number(trade.quantity || 0);
    const fees      = Number(trade.fees || 0);
    const sl        = trade.stopLoss != null ? Number(trade.stopLoss) : null;
    const totalRisk = sl != null ? Math.abs(entryPx - sl) * qty : 0;

    let phase = 'pre'; // 'pre' | 'in' | 'closed'
    if (curIdx > exitIdx || (curIdx === exitIdx && revealed > exitIdx)) {
      phase = 'closed';
    } else if (curIdx >= entryIdx) {
      phase = 'in';
    }

    let livePnl = null;
    let liveR   = null;
    let runMfe  = null;
    let runMae  = null;

    if (phase === 'closed') {
      livePnl = trade.pnl;
      liveR   = trade.rMultiple;
    } else if (phase === 'in') {
      // Adjust mark price back by activeOffset so basis spread doesn't distort live P&L
      const markPx = curCandle.close - activeOffset;
      const raw    = isShort ? (entryPx - markPx) * qty : (markPx - entryPx) * qty;
      livePnl = raw - fees;
      liveR   = totalRisk > 0 ? livePnl / totalRisk : null;
    }

    if (curIdx >= entryIdx) {
      const endScan = Math.min(curIdx, exitIdx);
      let hi = entryPx;
      let lo = entryPx;
      for (let i = entryIdx; i <= endScan; i++) {
        const c = replayData.candles[i];
        const adjH = c.high - activeOffset;
        const adjL = c.low  - activeOffset;
        if (adjH > hi) hi = adjH;
        if (adjL < lo) lo = adjL;
      }
      runMfe = Math.max(0, isShort ? (entryPx - lo) * qty : (hi - entryPx) * qty);
      runMae = Math.min(0, isShort ? (entryPx - hi) * qty : (lo - entryPx) * qty);
    }

    return { curCandle, phase, livePnl, liveR, runMfe, runMae };
  }, [replayData, revealed, entryIdx, exitIdx, trade, isShort, activeOffset]);

  // ── Loading ────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="space-y-3 mt-4">
        <div className="flex items-center gap-2">
          <span className="text-xs text-[var(--color-text-muted)]">Timeframe</span>
          {TF_LABELS.map((tf) => (
            <div key={tf} className="skeleton h-7 w-10 rounded-md" />
          ))}
        </div>
        <div className="skeleton h-12 w-full rounded-xl" />
        <div className="skeleton h-[480px] w-full rounded-xl" />
        <div className="skeleton h-16 w-full rounded-xl" />
      </div>
    );
  }

  // ── Unavailable ────────────────────────────────────────────────────────────
  if (unavailable) {
    return (
      <div className="mt-4 space-y-3">
        {availableTfs.length > 0 && (
          <TfBar tfs={availableTfs} selected={selectedTf} onSelect={handleTfClick} />
        )}
        <div className="flex flex-col items-center justify-center rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-100)] py-14 px-6 text-center gap-4">
          <div className="w-14 h-14 rounded-full bg-[var(--color-surface-200)] flex items-center justify-center">
            <Film size={28} className="text-[var(--color-text-muted)]" />
          </div>
          <div>
            <p className="text-base font-semibold text-[var(--color-text-primary)] mb-1">Replay not available</p>
            <p className="text-sm text-[var(--color-text-muted)] max-w-md leading-relaxed">{unavailable}</p>
          </div>
          <div className="flex items-start gap-1.5 text-xs text-amber-400 bg-amber-400/10 rounded-lg px-3 py-2 max-w-sm">
            <AlertTriangle size={13} className="mt-0.5 shrink-0" />
            <span>
              Yahoo Finance intraday data: 1m candles are only available for the last 7 days;
              5m / 15m / 30m for the last 60 days. For older trades try switching to <strong>1h</strong> or <strong>1d</strong>.
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (!replayData) return null;

  const meta = replayData.meta || {};
  const wrapperClass = fullscreen
    ? 'fixed inset-0 z-50 bg-[var(--bg)] p-4 flex flex-col gap-3 overflow-hidden'
    : 'mt-4 space-y-3';

  return (
    <div className={wrapperClass}>
      {/* ── Top bar: TF switcher + overlay toggles + fullscreen ─────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <TfBar tfs={availableTfs} selected={selectedTf} onSelect={handleTfClick} />

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Overlay toggles */}
          <TogglePill
            active={showLevels}
            onClick={() => setShowLevels((v) => !v)}
            icon={SlidersHorizontal}
            label="Levels"
          />
          {hasVolume && (
            <TogglePill
              active={showVolume}
              onClick={() => setShowVolume((v) => !v)}
              icon={BarChart2}
              label="Vol"
            />
          )}
          <TogglePill
            active={showEma}
            onClick={() => setShowEma((v) => !v)}
            icon={TrendingUp}
            label="EMA 9/20"
          />
          {hasBasisSpread && (
            <button
              type="button"
              onClick={() => setBasisAdjusted((v) => !v)}
              title={`Chart contract (${meta.providerSymbol}) differs from broker fill by ${meta.basisOffset >= 0 ? '+' : ''}${fmtPx(meta.basisOffset, precision)}. Toggle to align SL/TP/Entry lines with the chart candles.`}
              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                basisAdjusted
                  ? 'border-[var(--brand-cyan)]/50 bg-[var(--brand-cyan-subtle)] text-[var(--brand-cyan)]'
                  : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              Basis {basisAdjusted ? 'Aligned' : 'Raw'} ({meta.basisOffset >= 0 ? '+' : ''}{fmtPx(meta.basisOffset, precision)})
            </button>
          )}

          <button
            type="button"
            onClick={handleFitView}
            title="Fit chart to view"
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-200)] transition-colors"
          >
            <Focus size={12} />
          </button>
          <button
            type="button"
            onClick={() => setFullscreen((v) => !v)}
            title={fullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen (F)'}
            className="inline-flex items-center gap-1 rounded-md border border-[var(--color-border)] px-2 py-1 text-[11px] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-200)] transition-colors"
          >
            {fullscreen ? <Minimize2 size={12} /> : <Maximize2 size={12} />}
          </button>
        </div>
      </div>

      {/* ── Live Replay HUD Strip ───────────────────────────────────────────── */}
      {hud && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-100)] px-3.5 py-2 text-xs">
          {/* Left: state + timestamp + OHLC */}
          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                hud.phase === 'in'
                  ? 'bg-[var(--brand-indigo-subtle)] text-[var(--brand-indigo)]'
                  : hud.phase === 'closed'
                    ? (trade.pnl >= 0
                        ? 'bg-[var(--gain-subtle)] text-[var(--gain-text)]'
                        : 'bg-[var(--loss-subtle)] text-[var(--loss-text)]')
                    : 'bg-[var(--surface-200)] text-[var(--text-muted)]'
              }`}
            >
              {hud.phase === 'in' && <span className="h-1.5 w-1.5 rounded-full bg-[var(--brand-indigo)] animate-pulse" />}
              {hud.phase === 'pre' ? 'Pre-Entry' : hud.phase === 'in' ? 'In Trade' : 'Closed'}
            </span>

            <span className="font-num font-medium text-[var(--color-text-primary)]">
              {formatTs(hud.curCandle.time, timezone, true)}
            </span>

            <div className="hidden sm:flex items-center gap-2 font-num text-[11px] text-[var(--color-text-muted)]">
              <span>O <strong className="text-[var(--color-text-primary)]">{fmtPx(hud.curCandle.open, precision)}</strong></span>
              <span>H <strong className="text-[var(--color-text-primary)]">{fmtPx(hud.curCandle.high, precision)}</strong></span>
              <span>L <strong className="text-[var(--color-text-primary)]">{fmtPx(hud.curCandle.low, precision)}</strong></span>
              <span>C <strong className="text-[var(--color-text-primary)]">{fmtPx(hud.curCandle.close, precision)}</strong></span>
            </div>
          </div>

          {/* Right: Live Floating / Realized P&L + Running MFE / MAE */}
          <div className="flex flex-wrap items-center gap-3 font-num">
            {hud.livePnl != null && (
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-sans uppercase text-[var(--color-text-muted)]">
                  {hud.phase === 'closed' ? 'Realized' : 'Floating'}
                </span>
                <span
                  className={`font-bold ${
                    hud.livePnl >= 0 ? 'text-[var(--color-gain-text)]' : 'text-[var(--color-loss-text)]'
                  }`}
                >
                  {formatPnL(hud.livePnl, currency)}
                </span>
                {hud.liveR != null && (
                  <span className="text-[11px] text-[var(--color-text-muted)]">
                    ({hud.liveR >= 0 ? '+' : ''}{hud.liveR.toFixed(2)}R)
                  </span>
                )}
              </div>
            )}

            {hud.runMfe != null && (
              <div className="hidden md:flex items-center gap-2 text-[11px] border-l border-[var(--color-border)] pl-3">
                <span className="text-[var(--color-text-muted)]">
                  MFE <strong className="text-[var(--color-gain-text)]">{formatPnL(hud.runMfe, currency)}</strong>
                </span>
                <span className="text-[var(--color-text-muted)]">
                  MAE <strong className="text-[var(--color-loss-text)]">{formatPnL(hud.runMae, currency)}</strong>
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Chart ───────────────────────────────────────────────────────────── */}
      <div
        ref={containerRef}
        className={`w-full rounded-xl overflow-hidden border border-[var(--color-border)] ${fullscreen ? 'flex-1' : ''}`}
        style={fullscreen ? { minHeight: 360 } : { minHeight: 480 }}
      />

      {/* ── Playback controls ───────────────────────────────────────────────── */}
      <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface-100)] px-4 py-3 space-y-2">
        {/* Progress bar */}
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-num text-[var(--color-text-muted)] w-10 text-right shrink-0 tabular-nums">
            {revealed}
          </span>
          <input
            id="replay-scrubber"
            type="range"
            min={1}
            max={total || 1}
            value={revealed}
            onChange={handleScrub}
            className="flex-1 h-1.5 cursor-pointer"
            style={{ accentColor: '#5B6CFF' }}
          />
          <span className="text-[11px] font-num text-[var(--color-text-muted)] w-10 shrink-0 tabular-nums">
            {total}
          </span>
        </div>

        {/* Filled progress strip */}
        <div className="h-0.5 rounded-full overflow-hidden bg-[var(--color-surface-200)]">
          <div
            className="h-full rounded-full transition-[width] duration-75"
            style={{
              width:      `${pct}%`,
              background: 'linear-gradient(90deg, #5B6CFF, #22D3EE)',
            }}
          />
        </div>

        {/* Buttons row */}
        <div className="flex flex-wrap items-center gap-2 pt-0.5">
          {/* Step Back + Play/Pause + Step Forward */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              id="replay-step-back"
              onClick={handleStepBack}
              disabled={revealed <= 1}
              title="Step back 1 candle (←)"
              className="flex items-center justify-center rounded-lg border border-[var(--color-border)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-200)] disabled:opacity-35 transition-colors"
            >
              <ChevronLeft size={16} />
            </button>

            <button
              type="button"
              id="replay-play-pause"
              onClick={handlePlayPause}
              title="Play / Pause (Space)"
              className="flex items-center gap-1.5 rounded-lg bg-[var(--color-brand)] px-4 py-1.5 text-sm font-semibold text-white hover:opacity-90 active:scale-95 transition-all"
            >
              {playing
                ? <><Pause size={14} /> Pause</>
                : <><Play  size={14} /> {atEnd ? 'Replay' : (revealed <= 1 ? 'Play' : 'Resume')}</>
              }
            </button>

            <button
              type="button"
              id="replay-step-forward"
              onClick={handleStepForward}
              disabled={atEnd}
              title="Step forward 1 candle (→)"
              className="flex items-center justify-center rounded-lg border border-[var(--color-border)] p-1.5 text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-200)] disabled:opacity-35 transition-colors"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {/* Speed selector */}
          <div className="flex items-center rounded-lg border border-[var(--color-border)] overflow-hidden">
            {SPEEDS.map((s, i) => (
              <button
                key={s.label}
                type="button"
                id={`replay-speed-${s.label.replace('×', 'x')}`}
                onClick={() => setSpeedIdx(i)}
                className={[
                  'px-2.5 py-1.5 text-xs font-medium transition-colors',
                  speedIdx === i
                    ? 'bg-[var(--color-brand)] text-white'
                    : 'text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)] hover:bg-[var(--color-surface-200)]',
                ].join(' ')}
              >
                {s.label}
              </button>
            ))}
          </div>

          <div className="flex-1" />

          {/* Jump buttons */}
          <button
            type="button"
            id="replay-jump-entry"
            onClick={() => jumpTo(entryIdx)}
            title="Jump to Entry (E)"
            className="flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-surface-200)] transition-colors"
            style={{ color: '#5B6CFF' }}
          >
            <SkipBack size={13} /> Entry
          </button>
          <button
            type="button"
            id="replay-jump-exit"
            onClick={() => jumpTo(exitIdx)}
            title="Jump to Exit (X)"
            className="flex items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium hover:bg-[var(--color-surface-200)] transition-colors"
            style={{ color: '#22D3EE' }}
          >
            Exit <SkipForward size={13} />
          </button>
        </div>
      </div>

      {/* ── Attribution & shortcut hint ─────────────────────────────────────── */}
      {!fullscreen && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--color-text-muted)] opacity-75">
          <div className="flex items-start gap-1.5">
            <Info size={11} className="mt-0.5 shrink-0" />
            <span>
              Data via {meta.provider === 'binance' ? 'Binance' : 'Yahoo Finance'}
              {meta.providerSymbol ? ` (${meta.providerSymbol})` : ''}.
              {meta.isFuturesProxy
                ? ' Futures contract prices may carry a spread vs. spot broker quotes.'
                : ' Prices may differ slightly from broker-specific feeds.'}
            </span>
          </div>
          <span className="hidden md:inline font-num">
            Space: Play · ←/→: Step · E: Entry · X: Exit · F: Fullscreen
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function TogglePill({ active, onClick, icon: Icon, label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
        active
          ? 'border-[var(--brand-indigo)]/50 bg-[var(--brand-indigo-subtle)] text-[var(--brand-indigo)]'
          : 'border-[var(--color-border)] text-[var(--color-text-muted)] hover:text-[var(--color-text-primary)]'
      }`}
    >
      <Icon size={11} />
      {label}
    </button>
  );
}

function TfBar({ tfs, selected, onSelect }) {
  if (!tfs?.length) {
    return (
      <div className="flex items-center gap-1">
        <span className="text-xs text-[var(--color-text-muted)] mr-1">Timeframe</span>
        {TF_LABELS.map((tf) => (
          <button key={tf} disabled className="px-2 py-1 rounded text-xs font-medium text-[var(--color-text-muted)] bg-[var(--color-surface-200)] opacity-50">
            {tf}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <span className="text-xs text-[var(--color-text-muted)] mr-1">Timeframe</span>
      {tfs.map(({ value, label, available }) => {
        const isActive = value === selected;
        return (
          <button
            key={value}
            type="button"
            id={`replay-tf-${value}`}
            onClick={() => available && onSelect(value)}
            disabled={!available}
            title={!available ? `${value} data not available (too old for Yahoo Finance intraday)` : undefined}
            className={[
              'px-2.5 py-1 rounded text-xs font-semibold transition-all',
              isActive
                ? 'bg-[var(--color-brand)] text-white shadow-sm'
                : available
                  ? 'text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-200)] hover:text-[var(--color-text-primary)]'
                  : 'text-[var(--color-text-muted)] opacity-40 cursor-not-allowed line-through',
            ].join(' ')}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
