import React, { useState } from 'react';
import {
  GameMode,
  MindReaderStats,
  LocalBalanceStats,
  GapCoverageStats,
  SerialPatternStats,
  SpectralStats,
  DiceStepStats,
  EdgeBiasStats,
  KeystrokeTimingStats,
} from '../types';

/* ============================================================================
 * 1. Online Adaptive Predictor ("Shannon's Mind-Reader") Chart
 * ==========================================================================*/

interface MindReaderChartProps {
  stats: MindReaderStats;
}

export const MindReaderChart: React.FC<MindReaderChartProps> = ({ stats }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 680;
  const height = 235;
  const padding = { top: 32, right: 24, bottom: 44, left: 46 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const n = stats.runningAccuracy.length;
  if (n < 2) {
    return (
      <p className="text-xs text-slate-500 font-mono">
        Enter a slightly longer sequence to trace the online predictor curve.
      </p>
    );
  }

  const p0 = stats.chanceBaseline;
  const yMin = 0;
  const yMax = Math.min(1, Math.max(p0 * 2, ...stats.runningAccuracy, 0.75));

  const xScale = (i: number) => padding.left + (i / Math.max(1, n - 1)) * innerWidth;
  const yScale = (v: number) =>
    padding.top + innerHeight - ((Math.max(yMin, Math.min(yMax, v)) - yMin) / (yMax - yMin)) * innerHeight;

  // Build 95% chance envelope path
  let upperPath = '';
  const lowers: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    const t = i + 1;
    const margin = 1.96 * Math.sqrt((p0 * (1 - p0)) / t);
    const x = xScale(i);
    const yUp = yScale(Math.min(yMax, p0 + margin));
    const yLo = yScale(Math.max(yMin, p0 - margin));
    upperPath += `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${yUp.toFixed(1)} `;
    lowers.push({ x, y: yLo });
  }
  const envelopePath =
    upperPath +
    lowers
      .reverse()
      .map((pt) => `L ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ') +
    ' Z';

  const linePath = stats.runningAccuracy
    .map((acc, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(acc).toFixed(1)}`)
    .join(' ');

  const lineStroke =
    stats.status === 'predictable' ? 'stroke-rose-400' : 'stroke-teal-300';

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padding.left, Math.min(width - padding.right, relX));
    const idx = Math.round(((clamped - padding.left) / innerWidth) * (n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, idx)));
  };

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[460px] h-auto overflow-visible cursor-crosshair"
          onMouseMove={handleMove}
          onMouseLeave={() => setHoverIdx(null)}
          role="img"
          aria-label="Online Mind-Reader cumulative prediction accuracy"
        >
          {/* Legend */}
          <g transform={`translate(${width - 255}, 10)`}>
            <line x1="0" y1="5" x2="16" y2="5" className={`${lineStroke} stroke-[2.5px]`} />
            <text x="22" y="9" className="text-[11px] fill-slate-300">
              Mr. Random Hit Rate
            </text>
            <line
              x1="145"
              y1="5"
              x2="161"
              y2="5"
              className="stroke-white/35 stroke-1"
              strokeDasharray="4 4"
            />
            <text x="167" y="9" className="text-[11px] fill-slate-400">
              Chance ({(p0 * 100).toFixed(0)}%)
            </text>
          </g>

          {/* Y-Axis Ticks */}
          {[0, p0, yMax].map((tick, idx) => (
            <g key={idx}>
              <line
                x1={padding.left}
                y1={yScale(tick)}
                x2={width - padding.right}
                y2={yScale(tick)}
                className={idx === 1 ? 'stroke-white/30' : 'stroke-white/8'}
                strokeDasharray={idx === 1 ? '4 4' : undefined}
              />
              <text
                x={padding.left - 8}
                y={yScale(tick) + 3}
                textAnchor="end"
                className={`text-[10px] font-mono tabular-nums ${
                  idx === 1 ? 'fill-slate-300 font-semibold' : 'fill-slate-500'
                }`}
              >
                {(tick * 100).toFixed(0)}%
              </text>
            </g>
          ))}

          {/* 95% Chance Envelope */}
          <path d={envelopePath} className="fill-purple-500/12 stroke-purple-400/25 stroke-1" />

          {/* Running Accuracy Curve */}
          <path
            d={linePath}
            fill="none"
            className={`${lineStroke} stroke-[2.3px]`}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {/* Hit/Miss Barcode Strip along Bottom */}
          {stats.hits.map((isHit, i) => {
            const x = xScale(i);
            const w = Math.max(1.5, innerWidth / n - 0.8);
            return (
              <rect
                key={i}
                x={x - w / 2}
                y={padding.top + innerHeight + 8}
                width={w}
                height={7}
                rx={1}
                className={isHit ? 'fill-rose-400/80' : 'fill-slate-700/70'}
              />
            );
          })}

          {/* Interactive Crosshair */}
          {hoverIdx !== null && (
            <g pointerEvents="none">
              <line
                x1={xScale(hoverIdx)}
                y1={padding.top}
                x2={xScale(hoverIdx)}
                y2={padding.top + innerHeight}
                className="stroke-white/25"
                strokeDasharray="3 3"
              />
              <circle
                cx={xScale(hoverIdx)}
                cy={yScale(stats.runningAccuracy[hoverIdx])}
                r={4.5}
                className="fill-white stroke-slate-950"
                strokeWidth={2}
              />
            </g>
          )}

          {/* X Axis Labels */}
          <text x={padding.left} y={height - 6} className="text-[10px] font-mono fill-slate-500">
            Guess 1
          </text>
          <text
            x={width - padding.right}
            y={height - 6}
            textAnchor="end"
            className="text-[10px] font-mono fill-slate-500"
          >
            Guess {n}
          </text>
        </svg>
      </div>

      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoverIdx !== null ? (
          <span>
            Guess <strong className="text-white">#{hoverIdx + 1}</strong>:{' '}
            <strong className={stats.hits[hoverIdx] ? 'text-rose-300' : 'text-teal-300'}>
              {stats.hits[hoverIdx] ? 'Mr. Random guessed right' : 'You fooled Mr. Random'}
            </strong>{' '}
            · Cumulative accuracy{' '}
            <strong className="text-white">
              {(stats.runningAccuracy[hoverIdx] * 100).toFixed(1)}%
            </strong>
          </span>
        ) : (
          <span className="text-slate-500">
            Rose ticks along the bottom mark correct predictions. Escaping above the purple 95% band reveals learnable habits.
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Local Representativeness (Sliding-Window Balance) Chart
 * ==========================================================================*/

interface LocalBalanceChartProps {
  stats: LocalBalanceStats;
  mode: GameMode;
}

export const LocalBalanceChart: React.FC<LocalBalanceChartProps> = ({ stats, mode }) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 620;
  const height = 225;
  const padding = { top: 32, right: 24, bottom: 36, left: 46 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const isCoin = mode === 'coin';
  const expected = isCoin ? 0.5 : 3.5;
  const n = stats.windowMeans.length;

  const band95 = 1.96 * stats.expectedStd;
  const maxDev = Math.max(
    band95 * 1.25,
    ...stats.windowMeans.map((m) => Math.abs(m - expected) * 1.15)
  );
  const yMin = Math.max(isCoin ? 0 : 1, expected - maxDev);
  const yMax = Math.min(isCoin ? 1 : 6, expected + maxDev);

  const xScale = (i: number) =>
    n <= 1 ? padding.left + innerWidth / 2 : padding.left + (i / (n - 1)) * innerWidth;
  const yScale = (v: number) =>
    padding.top + innerHeight - ((v - yMin) / Math.max(1e-6, yMax - yMin)) * innerHeight;

  const path = stats.windowMeans
    .map((v, i) => `${i === 0 ? 'M' : 'L'} ${xScale(i).toFixed(1)} ${yScale(v).toFixed(1)}`)
    .join(' ');

  const upperBandY = yScale(Math.min(yMax, expected + band95));
  const lowerBandY = yScale(Math.max(yMin, expected - band95));
  const upper1SD = yScale(Math.min(yMax, expected + stats.expectedStd));
  const lower1SD = yScale(Math.max(yMin, expected - stats.expectedStd));

  const handleMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (n < 2) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padding.left, Math.min(width - padding.right, relX));
    const idx = Math.round(((clamped - padding.left) / innerWidth) * (n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, idx)));
  };

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible cursor-crosshair"
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIdx(null)}
        role="img"
        aria-label="Sliding window local balance chart"
      >
        {/* 95% Expected Spread Band */}
        <rect
          x={padding.left}
          y={upperBandY}
          width={innerWidth}
          height={Math.max(0, lowerBandY - upperBandY)}
          className="fill-purple-500/10"
        />
        {/* Inner +-1 SD Expected Natural Swing Band */}
        <rect
          x={padding.left}
          y={upper1SD}
          width={innerWidth}
          height={Math.max(0, lower1SD - upper1SD)}
          className="fill-indigo-500/12"
        />

        {/* Center Line */}
        <line
          x1={padding.left}
          y1={yScale(expected)}
          x2={width - padding.right}
          y2={yScale(expected)}
          className="stroke-white/25"
          strokeDasharray="4 4"
        />

        {/* Y Axis Labels */}
        <text
          x={padding.left - 8}
          y={padding.top + 4}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          {yMax.toFixed(2)}
        </text>
        <text
          x={padding.left - 8}
          y={yScale(expected) + 3}
          textAnchor="end"
          className="text-[10px] font-mono font-bold fill-slate-300 tabular-nums"
        >
          {expected.toFixed(1)}
        </text>
        <text
          x={padding.left - 8}
          y={padding.top + innerHeight}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          {yMin.toFixed(2)}
        </text>

        {/* Window Mean Trace */}
        <path
          d={path}
          fill="none"
          className={`${
            stats.status === 'over-balanced' ? 'stroke-amber-400' : 'stroke-indigo-400'
          } stroke-[2.2px]`}
          strokeLinejoin="round"
        />

        {hoverIdx !== null && (
          <g pointerEvents="none">
            <line
              x1={xScale(hoverIdx)}
              y1={padding.top}
              x2={xScale(hoverIdx)}
              y2={padding.top + innerHeight}
              className="stroke-white/25"
              strokeDasharray="3 3"
            />
            <circle
              cx={xScale(hoverIdx)}
              cy={yScale(stats.windowMeans[hoverIdx])}
              r={4.5}
              className="fill-teal-300 stroke-slate-950"
              strokeWidth={2}
            />
          </g>
        )}

        <text x={padding.left} y={height - 10} className="text-[10px] font-mono fill-slate-500">
          Window 1 (1–{stats.windowSize})
        </text>
        <text
          x={width - padding.right}
          y={height - 10}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500"
        >
          Window {n}
        </text>
      </svg>

      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoverIdx !== null ? (
          <span>
            Entries <strong className="text-white">#{hoverIdx + 1}–#{hoverIdx + stats.windowSize}</strong> ·
            Window avg <strong className="text-teal-300">{stats.windowMeans[hoverIdx].toFixed(3)}</strong> (ideal{' '}
            {expected.toFixed(1)})
          </span>
        ) : (
          <span className="text-slate-500">
            Observed spread σ = {stats.observedStd.toFixed(3)} vs simulated σ = {stats.expectedStd.toFixed(3)}. Hugging the center too tightly exposes local over-balancing.
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. Forced Coverage: Return-Gap Distribution & Coupon-Collector Chart
 * ==========================================================================*/

interface GapCoverageChartProps {
  stats: GapCoverageStats;
  mode: GameMode;
}

export const GapCoverageChart: React.FC<GapCoverageChartProps> = ({ stats, mode }) => {
  const [hoveredGap, setHoveredGap] = useState<number | null>(null);

  const width = 620;
  const height = 210;
  const padding = { top: 30, right: 20, bottom: 36, left: 38 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const bins = stats.gapHistogram;
  const maxVal = Math.max(1, ...bins.map((b) => Math.max(b.observed, b.expected)));
  const slotW = innerWidth / bins.length;
  const barW = Math.min(28, slotW * 0.62);

  const curvePath = bins
    .map((b, i) => {
      const cx = padding.left + i * slotW + slotW / 2;
      const y = padding.top + innerHeight - (b.expected / maxVal) * innerHeight;
      return `${i === 0 ? 'M' : 'L'} ${cx.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const hoveredBin = hoveredGap !== null ? bins.find((b) => b.gap === hoveredGap) : null;

  return (
    <div className="space-y-4">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Symbol return gap distribution versus geometric expectation"
      >
        {/* Legend */}
        <g transform={`translate(${width - 235}, 8)`}>
          <rect x="0" y="0" width="10" height="10" rx="2" className="fill-teal-400/75" />
          <text x="15" y="9" className="text-[11px] fill-slate-300">
            Your Return Gaps
          </text>
          <line
            x1="122"
            y1="5"
            x2="138"
            y2="5"
            className="stroke-purple-300 stroke-2"
            strokeDasharray="4 3"
          />
          <text x="144" y="9" className="text-[11px] fill-slate-400">
            Geometric Exp.
          </text>
        </g>

        {/* Baseline */}
        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          className="stroke-white/15"
        />

        {/* Bars */}
        {bins.map((b, i) => {
          const cx = padding.left + i * slotW + slotW / 2;
          const h = (b.observed / maxVal) * innerHeight;
          const y = padding.top + innerHeight - h;
          const isLast = i === bins.length - 1;
          const isHovered = hoveredGap === b.gap;

          return (
            <g
              key={b.gap}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredGap(b.gap)}
              onMouseLeave={() => setHoveredGap(null)}
            >
              <rect
                x={cx - barW / 2}
                y={y}
                width={barW}
                height={Math.max(1.5, h)}
                rx={3}
                className={`fill-teal-400/70 transition-opacity ${
                  hoveredGap !== null && !isHovered ? 'opacity-45' : 'opacity-100'
                }`}
              />
              <text
                x={cx}
                y={height - 12}
                textAnchor="middle"
                className="text-[10px] font-mono fill-slate-400 tabular-nums"
              >
                {b.gap}
                {isLast ? '+' : ''}
              </text>
            </g>
          );
        })}

        {/* Geometric Expected Curve */}
        <path
          d={curvePath}
          fill="none"
          className="stroke-purple-300 stroke-[2px]"
          strokeDasharray="5 3"
          pointerEvents="none"
        />
      </svg>

      {/* Per-Symbol Longest Dry Spell & Coupon Collector Strip */}
      <div className="pt-2 border-t border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
          <span>Max drought per symbol:</span>
          {stats.perSymbolMaxGap.map((item) => (
            <span key={item.label} className="text-slate-300">
              {item.label}: <strong className="text-teal-300">{item.maxGap}</strong>
            </span>
          ))}
        </div>

        <div className="text-slate-400">
          Full-set cycle:{' '}
          <strong className="text-slate-100">
            {stats.meanCouponTime !== null ? `${stats.meanCouponTime.toFixed(1)} steps` : '—'}
          </strong>{' '}
          <span className="text-slate-500">
            (exp {stats.expectedCouponTime.toFixed(1)}
            {mode === 'dice' ? ' for all 6 faces' : ''})
          </span>
        </div>
      </div>

      <div className="min-h-[16px] text-[11px] font-mono text-slate-500 tabular-nums">
        {hoveredBin ? (
          <span className="text-slate-300">
            Gap length <strong className="text-white">{hoveredBin.gap}</strong>: observed{' '}
            <strong className="text-teal-300">{hoveredBin.observed}</strong> vs theoretical{' '}
            <strong className="text-purple-300">{hoveredBin.expected.toFixed(1)}</strong>
          </span>
        ) : (
          <span>
            Missing bars on the right tail reveal "forced coverage"—bringing back absent symbols too early.
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. Higher-Order Motif Balance (NIST Coin Trigrams / Dice Poker Hands)
 * ==========================================================================*/

interface SerialPatternChartProps {
  stats: SerialPatternStats;
}

export const SerialPatternChart: React.FC<SerialPatternChartProps> = ({ stats }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 620;
  const height = 220;
  const padding = { top: 34, right: 20, bottom: 42, left: 36 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const items = stats.items;
  const maxVal = Math.max(
    1,
    ...items.map((it) => Math.max(it.observed, it.expected))
  );
  const groupW = innerWidth / items.length;
  const barW = Math.min(44, groupW * 0.36);

  return (
    <div className="space-y-2.5">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <g transform={`translate(${width - 175}, 10)`}>
          <rect x="0" y="0" width="10" height="10" rx="2" className="fill-indigo-400" />
          <text x="15" y="9" className="text-[11px] fill-slate-300">
            Observed
          </text>
          <rect x="85" y="0" width="10" height="10" rx="2" className="fill-white/15" />
          <text x="100" y="9" className="text-[11px] fill-slate-400">
            Expected
          </text>
        </g>

        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          className="stroke-white/15"
        />

        {items.map((item, idx) => {
          const cx = padding.left + idx * groupW + groupW / 2;
          const uH = (item.observed / maxVal) * innerHeight;
          const eH = (item.expected / maxVal) * innerHeight;
          const uY = padding.top + innerHeight - uH;
          const eY = padding.top + innerHeight - eH;
          const isHovered = hoveredIdx === idx;
          const isExtreme =
            item.expected >= 1 && Math.abs(item.observed - item.expected) / Math.sqrt(item.expected) > 1.8;

          return (
            <g
              key={item.label}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <rect
                x={cx + 2}
                y={eY}
                width={barW}
                height={Math.max(1, eH)}
                rx={3}
                className="fill-white/15"
              />
              <rect
                x={cx - barW - 2}
                y={uY}
                width={barW}
                height={Math.max(1.5, uH)}
                rx={3}
                className={`${isExtreme ? 'fill-amber-400' : 'fill-indigo-400'} transition-opacity ${
                  hoveredIdx !== null && !isHovered ? 'opacity-50' : 'opacity-100'
                }`}
              />
              <text
                x={cx - barW / 2 - 2}
                y={uY - 6}
                textAnchor="middle"
                className="text-[10px] font-mono font-semibold fill-slate-200 tabular-nums"
              >
                {item.observed}
              </text>
              <text
                x={cx}
                y={height - 14}
                textAnchor="middle"
                className="text-[11px] font-mono fill-slate-300"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoveredIdx !== null ? (
          <span>
            <strong className="text-white">{items[hoveredIdx].label}</strong>: observed{' '}
            <strong className="text-indigo-300">{items[hoveredIdx].observed}</strong> vs expected{' '}
            <strong className="text-slate-200">{items[hoveredIdx].expected.toFixed(1)}</strong>
          </span>
        ) : (
          <span className="text-slate-500">
            {stats.kind === 'coin-trigrams'
              ? `NIST Serial Δψ² = ${stats.stat.toFixed(2)} (p = ${stats.pValue.toFixed(3)}). Humans overuse alternating triplets and starve HHH/TTT clumps.`
              : `Knuth 3-Roll Poker χ² = ${stats.stat.toFixed(2)} (p = ${stats.pValue.toFixed(3)}). Humans overuse All-Different hands and avoid pairs/triples.`}
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. Hidden Periodic Rhythms (Discrete Fourier Transform Spectrum)
 * ==========================================================================*/

interface SpectralChartProps {
  stats: SpectralStats;
}

export const SpectralChart: React.FC<SpectralChartProps> = ({ stats }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 620;
  const height = 220;
  const padding = { top: 30, right: 24, bottom: 38, left: 42 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const pts = stats.spectrum;
  const maxY = Math.max(stats.threshold95 * 1.25, stats.peakPower * 1.15, 3);
  const slotW = innerWidth / Math.max(1, pts.length);
  const barW = Math.max(2.5, Math.min(18, slotW * 0.65));

  const yScale = (v: number) => padding.top + innerHeight - (v / maxY) * innerHeight;
  const threshY = yScale(stats.threshold95);

  const hovered = hoveredIdx !== null ? pts[hoveredIdx] : null;

  return (
    <div className="space-y-2.5">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Discrete Fourier Transform spectral power chart"
      >
        {/* 95% White-Noise Ceiling */}
        <line
          x1={padding.left}
          y1={threshY}
          x2={width - padding.right}
          y2={threshY}
          className="stroke-amber-400/60"
          strokeDasharray="4 4"
          strokeWidth={1.2}
        />
        <text
          x={width - padding.right}
          y={threshY - 6}
          textAnchor="end"
          className="text-[10px] font-mono fill-amber-300/80 tabular-nums"
        >
          95% White-Noise Ceiling ({stats.threshold95.toFixed(1)}×)
        </text>

        {/* Baseline */}
        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          className="stroke-white/15"
        />

        {/* Y Ticks */}
        <text
          x={padding.left - 8}
          y={padding.top + 4}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          {maxY.toFixed(1)}×
        </text>
        <text
          x={padding.left - 8}
          y={yScale(1) + 3}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-400 tabular-nums"
        >
          1.0×
        </text>

        {/* Spectrum Stems/Bars */}
        {pts.map((pt, idx) => {
          const cx = padding.left + idx * slotW + slotW / 2;
          const y = yScale(pt.power);
          const h = Math.max(1.5, padding.top + innerHeight - y);
          const isOver = pt.power >= stats.threshold95;
          const isHovered = hoveredIdx === idx;

          return (
            <rect
              key={pt.freqIndex}
              x={cx - barW / 2}
              y={y}
              width={barW}
              height={h}
              rx={2}
              className={`cursor-pointer transition-opacity ${
                isOver ? 'fill-rose-400' : 'fill-purple-400/70'
              } ${hoveredIdx !== null && !isHovered ? 'opacity-40' : 'opacity-100'}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            />
          );
        })}

        <text x={padding.left} y={height - 10} className="text-[10px] font-mono fill-slate-500">
          Slow Cycles (Long Period)
        </text>
        <text
          x={width - padding.right}
          y={height - 10}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500"
        >
          Fast Alternation (2-Step Period)
        </text>
      </svg>

      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hovered ? (
          <span>
            Cycle Period <strong className="text-white">~{hovered.period.toFixed(1)} steps</strong> ·
            Spectral Power <strong className="text-purple-300">{hovered.power.toFixed(2)}×</strong> average
            white noise
          </span>
        ) : (
          <span className="text-slate-500">
            Strongest cadence: ~{stats.peakPeriod.toFixed(1)}-step period ({stats.peakPower.toFixed(1)}× noise, Fisher p ={' '}
            {stats.pValue.toFixed(3)}).
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 6. Dice Counting Step-Size & Endpoint/Edge Avoidance Chart (Dice Mode)
 * ==========================================================================*/

interface DiceStepAndEdgeChartProps {
  stepStats: DiceStepStats;
  edgeStats: EdgeBiasStats;
}

export const DiceStepAndEdgeChart: React.FC<DiceStepAndEdgeChartProps> = ({
  stepStats,
  edgeStats,
}) => {
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);

  const width = 620;
  const height = 210;
  const padding = { top: 32, right: 20, bottom: 38, left: 36 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const items = stepStats.stepCounts;
  const maxVal = Math.max(1, ...items.map((it) => Math.max(it.observed, it.expected)));
  const groupW = innerWidth / items.length;
  const barW = Math.min(36, groupW * 0.35);

  const edgePct = edgeStats.edgeRate * 100;
  const centerPct = 100 - edgePct;

  return (
    <div className="space-y-5">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <g transform={`translate(${width - 210}, 10)`}>
          <rect x="0" y="0" width="10" height="10" rx="2" className="fill-purple-400" />
          <text x="15" y="9" className="text-[11px] fill-slate-300">
            Your Jumps
          </text>
          <rect x="92" y="0" width="10" height="10" rx="2" className="fill-white/15" />
          <text x="107" y="9" className="text-[11px] fill-slate-400">
            Triangular Exp.
          </text>
        </g>

        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          className="stroke-white/15"
        />

        {items.map((item, idx) => {
          const cx = padding.left + idx * groupW + groupW / 2;
          const uH = (item.observed / maxVal) * innerHeight;
          const eH = (item.expected / maxVal) * innerHeight;
          const uY = padding.top + innerHeight - uH;
          const eY = padding.top + innerHeight - eH;
          const isHovered = hoveredStep === item.step;

          return (
            <g
              key={item.step}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredStep(item.step)}
              onMouseLeave={() => setHoveredStep(null)}
            >
              <rect
                x={cx + 2}
                y={eY}
                width={barW}
                height={Math.max(1, eH)}
                rx={3}
                className="fill-white/15"
              />
              <rect
                x={cx - barW - 2}
                y={uY}
                width={barW}
                height={Math.max(1.5, uH)}
                rx={3}
                className={`${
                  item.step === 1 && stepStats.status !== 'natural'
                    ? 'fill-amber-400'
                    : 'fill-purple-400'
                } transition-opacity ${
                  hoveredStep !== null && !isHovered ? 'opacity-50' : 'opacity-100'
                }`}
              />
              <text
                x={cx - barW / 2 - 2}
                y={uY - 6}
                textAnchor="middle"
                className="text-[10px] font-mono font-semibold fill-slate-200 tabular-nums"
              >
                {item.observed}
              </text>
              <text
                x={cx}
                y={height - 12}
                textAnchor="middle"
                className="text-[11px] font-mono fill-slate-300"
              >
                |Δ|={item.step}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Edge Avoidance vs Interior Center Bar */}
      <div className="space-y-2 pt-3 border-t border-white/8">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
          <span className="text-slate-300">
            Endpoints (1 &amp; 6):{' '}
            <strong
              className={
                edgeStats.status === 'edge-avoidance' ? 'text-amber-300' : 'text-teal-300'
              }
            >
              {edgePct.toFixed(1)}%
            </strong>{' '}
            <span className="text-slate-500">(expected 33.3%)</span>
          </span>
          <span className="text-slate-400">
            Turning points: <strong className="text-slate-200">{stepStats.turningPoints}</strong> vs{' '}
            {stepStats.expectedTurningPoints.toFixed(1)} · Counting triples:{' '}
            <strong className="text-slate-200">{stepStats.countingTriples}</strong>
          </span>
        </div>

        <div className="relative h-2.5 w-full rounded-full overflow-hidden bg-slate-950/80 flex">
          <div
            className={
              edgeStats.status === 'edge-avoidance' ? 'bg-amber-400/80' : 'bg-teal-400/80'
            }
            style={{ width: `${edgePct}%` }}
            title={`Edges (1 & 6): ${edgePct.toFixed(1)}%`}
          />
          <div
            className="bg-indigo-500/60"
            style={{ width: `${centerPct}%` }}
            title={`Interior (2–5): ${centerPct.toFixed(1)}%`}
          />
          {/* Expected 33.3% Marker */}
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-white/80"
            style={{ left: '33.33%' }}
            title="Expected 33.3% edge boundary"
          />
        </div>
      </div>

      <div className="min-h-[16px] text-[11px] font-mono text-slate-500 tabular-nums">
        {hoveredStep !== null ? (
          <span className="text-slate-300">
            Jump size <strong className="text-white">|Δ| = {hoveredStep}</strong>: observed{' '}
            <strong className="text-purple-300">{items[hoveredStep].observed}</strong> vs expected{' '}
            <strong className="text-slate-200">{items[hoveredStep].expected.toFixed(1)}</strong>
          </span>
        ) : (
          <span>
            Step χ² = {stepStats.chi2Stat.toFixed(2)} (p = {stepStats.pValue.toFixed(3)}) · Excess kurtosis{' '}
            {edgeStats.excessKurtosis.toFixed(2)} (fair die = {edgeStats.expectedKurtosis.toFixed(2)}).
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 7. Keystroke Hesitation Timing Chart (Live Input Behavioral Forensics)
 * ==========================================================================*/

interface KeystrokeTimingChartProps {
  stats: KeystrokeTimingStats;
}

export const KeystrokeTimingChart: React.FC<KeystrokeTimingChartProps> = ({ stats }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (!stats.available) {
    return (
      <div className="p-6 rounded-2xl bg-slate-950/60 border border-white/8 text-center space-y-2">
        <p className="text-sm font-medium text-slate-200">
          Live Keystroke Timing Not Captured For This Run
        </p>
        <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
          Type or tap your sequence live in the input studio (instead of pasting or generating a True Crypto RNG sample) to unlock millisecond hesitation forensics comparing repeat pauses against switches.
        </p>
      </div>
    );
  }

  const width = 620;
  const height = 200;
  const padding = { top: 26, right: 20, bottom: 32, left: 48 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const samples = stats.samples;
  const maxMs = Math.max(300, ...samples.map((s) => s.ms * 1.15));
  const xScale = (i: number) =>
    samples.length <= 1
      ? padding.left + innerWidth / 2
      : padding.left + (i / (samples.length - 1)) * innerWidth;
  const yScale = (ms: number) =>
    padding.top + innerHeight - (Math.min(maxMs, ms) / maxMs) * innerHeight;

  const maxBar = Math.max(stats.repeatAvgMs, stats.switchAvgMs, 1);

  return (
    <div className="space-y-4">
      {/* Repeat vs Switch Comparison Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono tabular-nums">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-amber-300">Before Repeat ({stats.repeatCount}×)</span>
            <strong className="text-slate-100">{Math.round(stats.repeatAvgMs)} ms</strong>
          </div>
          <div className="h-2 rounded-full bg-slate-950/80 overflow-hidden">
            <div
              className="h-full bg-amber-400/85 rounded-full"
              style={{ width: `${(stats.repeatAvgMs / maxBar) * 100}%` }}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-indigo-300">Before Switch ({stats.switchCount}×)</span>
            <strong className="text-slate-100">{Math.round(stats.switchAvgMs)} ms</strong>
          </div>
          <div className="h-2 rounded-full bg-slate-950/80 overflow-hidden">
            <div
              className="h-full bg-indigo-400/85 rounded-full"
              style={{ width: `${(stats.switchAvgMs / maxBar) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Latency Timeline */}
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          className="stroke-white/15"
        />
        <line
          x1={padding.left}
          y1={yScale(stats.switchAvgMs)}
          x2={width - padding.right}
          y2={yScale(stats.switchAvgMs)}
          className="stroke-indigo-400/35"
          strokeDasharray="4 4"
        />
        <line
          x1={padding.left}
          y1={yScale(stats.repeatAvgMs)}
          x2={width - padding.right}
          y2={yScale(stats.repeatAvgMs)}
          className="stroke-amber-400/35"
          strokeDasharray="4 4"
        />

        <text
          x={padding.left - 8}
          y={padding.top + 4}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          {Math.round(maxMs)}ms
        </text>
        <text
          x={padding.left - 8}
          y={padding.top + innerHeight}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          0ms
        </text>

        {samples.map((s, idx) => {
          const cx = xScale(idx);
          const cy = yScale(s.ms);
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={idx}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <line
                x1={cx}
                y1={padding.top + innerHeight}
                x2={cx}
                y2={cy}
                className={s.isRepeat ? 'stroke-amber-400/40' : 'stroke-indigo-400/30'}
                strokeWidth={1.5}
              />
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5.5 : 3.5}
                className={s.isRepeat ? 'fill-amber-400' : 'fill-indigo-400'}
              />
            </g>
          );
        })}

        <text x={padding.left} y={height - 8} className="text-[10px] font-mono fill-slate-500">
          Tap 1
        </text>
        <text
          x={width - padding.right}
          y={height - 8}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500"
        >
          Tap {samples.length}
        </text>
      </svg>

      <div className="min-h-[16px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoveredIdx !== null ? (
          <span>
            Step <strong className="text-white">#{samples[hoveredIdx].step}</strong> ·{' '}
            <strong className={samples[hoveredIdx].isRepeat ? 'text-amber-300' : 'text-indigo-300'}>
              {samples[hoveredIdx].isRepeat ? 'Repeat' : 'Switch'} ({samples[hoveredIdx].symbol})
            </strong>{' '}
            · <strong className="text-white">{Math.round(samples[hoveredIdx].ms)} ms</strong>
          </span>
        ) : (
          <span className="text-slate-500">
            Repeat vs. switch difference: {stats.diffMs >= 0 ? '+' : ''}
            {Math.round(stats.diffMs)} ms (p = {stats.pValue.toFixed(3)}).
          </span>
        )}
      </div>
    </div>
  );
};
