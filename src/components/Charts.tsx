import React, { useMemo, useState } from 'react';
import { GameMode } from '../types';

/* ============================================================================
 * 1. Monte Carlo Histogram Chart (with Outlier Domain Clamping & Hover Tooltips)
 * ==========================================================================*/

interface HistogramChartProps {
  data: number[];
  userValue: number;
  expectedValue: string | number;
  color: string;
  lineColor: string;
  heightOverride?: number;
  unitLabel?: string;
}

export const HistogramChart: React.FC<HistogramChartProps> = ({
  data,
  userValue,
  expectedValue,
  color,
  lineColor,
  heightOverride,
  unitLabel = '',
}) => {
  const [hoveredBin, setHoveredBin] = useState<{ val: number; count: number } | null>(null);

  const width = 600;
  const height = heightOverride || 230;
  const padding = { top: 48, right: 36, bottom: 42, left: 36 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return null;

    const sortedVals = [...data].sort((a, b) => a - b);
    const simMin = sortedVals[0];
    const simMax = sortedVals[sortedVals.length - 1];

    // Expand X domain to always include userValue so extreme outliers never clip outside SVG!
    const domainMin = Math.min(simMin, Math.floor(userValue));
    const domainMax = Math.max(simMax, Math.ceil(userValue));

    const bins: Record<number, number> = {};
    for (let i = simMin; i <= simMax; i++) bins[i] = 0;
    sortedVals.forEach((val) => {
      const k = Math.round(val);
      bins[k] = (bins[k] || 0) + 1;
    });

    const binArray = Object.keys(bins)
      .map((k) => ({
        val: parseInt(k, 10),
        count: bins[parseInt(k, 10)],
      }))
      .sort((a, b) => a.val - b.val);

    const maxCount = Math.max(1, ...binArray.map((b) => b.count));

    const p05 = sortedVals[Math.floor(sortedVals.length * 0.05)];
    const p95 = sortedVals[Math.floor(sortedVals.length * 0.95)];

    const span = Math.max(1, domainMax - domainMin);
    const xScale = (val: number) => padding.left + ((val - domainMin) / span) * innerWidth;
    const yScale = (count: number) => padding.top + innerHeight - (count / maxCount) * innerHeight;
    const barWidth = Math.max(3, Math.min(26, innerWidth / (span + 1) - 1.5));

    const midTick = Math.round((domainMin + domainMax) / 2);

    return {
      domainMin,
      domainMax,
      midTick,
      binArray,
      xScale,
      yScale,
      barWidth,
      p05,
      p95,
      totalRuns: sortedVals.length,
    };
  }, [data, userValue, innerWidth, innerHeight, padding.left, padding.top]);

  if (!chartData) return null;

  const avgValNum = Number(expectedValue);
  const isOutlier = userValue <= chartData.p05 || userValue >= chartData.p95;
  const userX = chartData.xScale(userValue);
  const avgX = !isNaN(avgValNum) ? chartData.xScale(avgValNum) : null;
  const labelsClose = avgX !== null && Math.abs(userX - avgX) < 54;

  return (
    <div className="w-full space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible text-slate-200"
      >
        {/* Outlier Tail Shading */}
        {chartData.p05 > chartData.domainMin && (
          <rect
            x={chartData.xScale(chartData.domainMin)}
            y={padding.top}
            width={Math.max(0, chartData.xScale(chartData.p05) - chartData.xScale(chartData.domainMin))}
            height={innerHeight}
            className="fill-rose-500/8"
          />
        )}
        {chartData.p95 < chartData.domainMax && (
          <rect
            x={chartData.xScale(chartData.p95)}
            y={padding.top}
            width={Math.max(0, chartData.xScale(chartData.domainMax) - chartData.xScale(chartData.p95))}
            height={innerHeight}
            className="fill-rose-500/8"
          />
        )}

        {/* Baseline */}
        <line
          x1={padding.left}
          y1={padding.top + innerHeight}
          x2={width - padding.right}
          y2={padding.top + innerHeight}
          className="stroke-white/15"
          strokeWidth={1}
        />

        {/* Histogram Bars */}
        {chartData.binArray.map((bin) => {
          const isHovered = hoveredBin?.val === bin.val;
          return (
            <rect
              key={bin.val}
              x={chartData.xScale(bin.val) - chartData.barWidth / 2}
              y={chartData.yScale(bin.count)}
              width={chartData.barWidth}
              height={Math.max(0, padding.top + innerHeight - chartData.yScale(bin.count))}
              className={`${color} transition-opacity duration-150 cursor-pointer ${
                hoveredBin && !isHovered ? 'opacity-50' : 'opacity-100'
              }`}
              rx={2}
              onMouseEnter={() => setHoveredBin(bin)}
              onMouseLeave={() => setHoveredBin(null)}
            />
          );
        })}

        {/* Expected / Average Line */}
        {avgX !== null && (
          <g transform={`translate(${avgX}, 0)`}>
            <line
              x1="0"
              y1={padding.top - 12}
              x2="0"
              y2={padding.top + innerHeight + 8}
              className="stroke-white/30 stroke-1.5"
              strokeDasharray="4 4"
            />
            <text
              x="0"
              y={labelsClose ? padding.top - 16 : padding.top - 18}
              textAnchor="middle"
              className="text-[10px] font-mono fill-slate-400 tabular-nums"
            >
              Avg {expectedValue}
            </text>
          </g>
        )}

        {/* User Marker Line */}
        <g transform={`translate(${userX}, 0)`}>
          <line
            x1="0"
            y1={padding.top - 24}
            x2="0"
            y2={padding.top + innerHeight + 8}
            className={`${isOutlier ? 'stroke-rose-400' : lineColor} stroke-[2.5px]`}
          />
          <circle
            cx="0"
            cy={padding.top - 24}
            r="4.5"
            className={isOutlier ? 'fill-rose-400' : lineColor.replace('stroke-', 'fill-')}
          />
          <text
            x="0"
            y={padding.top - 33}
            textAnchor="middle"
            className={`text-[11px] font-mono font-bold tabular-nums ${
              isOutlier ? 'fill-rose-300' : 'fill-white'
            }`}
          >
            {isOutlier ? `Outlier (${userValue})` : `You (${userValue})`}
          </text>
        </g>

        {/* X Axis Ticks */}
        <text
          x={padding.left}
          y={height - 10}
          textAnchor="middle"
          className="text-[11px] font-mono fill-slate-400 tabular-nums"
        >
          {chartData.domainMin}
        </text>
        {chartData.midTick !== chartData.domainMin && chartData.midTick !== chartData.domainMax && (
          <text
            x={chartData.xScale(chartData.midTick)}
            y={height - 10}
            textAnchor="middle"
            className="text-[11px] font-mono fill-slate-500 tabular-nums"
          >
            {chartData.midTick}
          </text>
        )}
        <text
          x={width - padding.right}
          y={height - 10}
          textAnchor="middle"
          className="text-[11px] font-mono fill-slate-400 tabular-nums"
        >
          {chartData.domainMax}
        </text>
      </svg>

      {/* Subtle Hover Readout */}
      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums flex items-center justify-between">
        {hoveredBin ? (
          <span>
            Value <strong className="text-slate-200">{hoveredBin.val}{unitLabel}</strong>: occurred in{' '}
            <strong className="text-slate-200">{hoveredBin.count}</strong> of {chartData.totalRuns}{' '}
            simulations ({((hoveredBin.count / chartData.totalRuns) * 100).toFixed(1)}%)
          </span>
        ) : (
          <span className="text-slate-500">
            Shaded rose tails mark extreme 5% Monte Carlo outliers. Hover any bar to inspect.
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Outcome Distribution Chart (Works for BOTH Coin and Dice!)
 * ==========================================================================*/

interface OutcomeDistributionChartProps {
  userFreq: Record<string, number | string>;
  simFreq: Record<string, number | string>;
  labels: string[];
  mode: GameMode;
}

export const OutcomeDistributionChart: React.FC<OutcomeDistributionChartProps> = ({
  userFreq,
  simFreq,
  labels,
  mode,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const isDice = mode === 'dice';
  const keys = isDice ? ['1', '2', '3', '4', '5', '6'] : ['0', '1'];

  const width = 620;
  const height = 240;
  const padding = { top: 42, right: 28, bottom: 44, left: 38 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const totalCount = keys.reduce((acc, k) => acc + (Number(userFreq[k]) || 0), 0) || 1;
  const maxFreq = Math.max(
    1,
    ...keys.map((k) => Number(userFreq[k]) || 0),
    ...keys.map((k) => Number(simFreq[k]) || 0)
  );

  const groupWidth = innerWidth / keys.length;
  const barWidth = Math.min(48, groupWidth * 0.32);

  return (
    <div className="w-full space-y-2">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        {/* Legend */}
        <g transform={`translate(${width - 175}, 12)`}>
          <rect x="0" y="0" width="11" height="11" rx="2" className="fill-purple-400" />
          <text x="16" y="10" className="text-[11px] fill-slate-300">
            Your Counts
          </text>
          <rect x="92" y="0" width="11" height="11" rx="2" className="fill-white/15" />
          <text x="108" y="10" className="text-[11px] fill-slate-400">
            Expected
          </text>
        </g>

        {/* Horizontal Gridlines */}
        {[0, 0.5, 1].map((ratio) => {
          const y = padding.top + innerHeight * ratio;
          const val = Math.round(maxFreq * (1 - ratio));
          return (
            <g key={ratio}>
              <line
                x1={padding.left}
                y1={y}
                x2={width - padding.right}
                y2={y}
                className="stroke-white/10"
                strokeWidth={1}
              />
              <text
                x={padding.left - 8}
                y={y + 3}
                textAnchor="end"
                className="text-[10px] font-mono fill-slate-500 tabular-nums"
              >
                {val}
              </text>
            </g>
          );
        })}

        {/* Grouped Bars */}
        {keys.map((k, i) => {
          const groupCenter = padding.left + i * groupWidth + groupWidth / 2;
          const uVal = Number(userFreq[k]) || 0;
          const sVal = Number(simFreq[k]) || 0;
          const uHeight = (uVal / maxFreq) * innerHeight;
          const sHeight = (sVal / maxFreq) * innerHeight;
          const uY = padding.top + innerHeight - uHeight;
          const sY = padding.top + innerHeight - sHeight;
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={k}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              {/* Expected bar */}
              <rect
                x={groupCenter + 3}
                y={sY}
                width={barWidth}
                height={sHeight}
                rx={4}
                className="fill-white/15"
              />
              {/* User bar */}
              <rect
                x={groupCenter - barWidth - 3}
                y={uY}
                width={barWidth}
                height={uHeight}
                rx={4}
                className={`transition-opacity duration-150 ${
                  isDice ? 'fill-purple-400' : i === 0 ? 'fill-indigo-400' : 'fill-teal-400'
                } ${hoveredIdx !== null && !isHovered ? 'opacity-55' : 'opacity-100'}`}
              />
              {/* Observed count above user bar */}
              <text
                x={groupCenter - barWidth / 2 - 3}
                y={uY - 7}
                textAnchor="middle"
                className="text-[11px] font-mono font-semibold fill-slate-200 tabular-nums"
              >
                {uVal}
              </text>
              {/* X-Axis label */}
              <text
                x={groupCenter}
                y={height - 14}
                textAnchor="middle"
                className="text-xs font-mono font-semibold fill-slate-300"
              >
                {isDice ? `Face ${labels[i]}` : `Symbol ${labels[i]}`}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoveredIdx !== null ? (
          (() => {
            const k = keys[hoveredIdx];
            const uVal = Number(userFreq[k]) || 0;
            const sVal = Number(simFreq[k]) || 0;
            const diff = uVal - sVal;
            return (
              <span>
                {isDice ? `Face ${labels[hoveredIdx]}` : `Symbol "${labels[hoveredIdx]}"`}:{' '}
                <strong className="text-white">{uVal}</strong> ({((uVal / totalCount) * 100).toFixed(1)}%) vs
                expected <strong className="text-slate-300">{sVal.toFixed(1)}</strong> (
                {diff >= 0 ? '+' : ''}
                {diff.toFixed(1)})
              </span>
            );
          })()
        ) : (
          <span className="text-slate-500">
            Hover any outcome to compare observed frequency against fair mathematical expectation.
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. Run Lengths Distribution Chart (with Overflow Bucket & Tooltips)
 * ==========================================================================*/

interface RunLengthChartProps {
  userRuns: Record<string, number>;
  expectedRuns: Record<string, number>;
}

export const RunLengthChart: React.FC<RunLengthChartProps> = ({ userRuns, expectedRuns }) => {
  const [hoveredLen, setHoveredLen] = useState<number | null>(null);

  const width = 780;
  const height = 250;
  const padding = { top: 44, right: 24, bottom: 42, left: 38 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const cap = 10;
  const rawMax = Math.max(
    1,
    ...Object.keys(userRuns).map(Number),
    ...Object.keys(expectedRuns).map(Number)
  );
  const maxLen = Math.min(cap, Math.max(4, rawMax));
  const lengths = Array.from({ length: maxLen }, (_, i) => i + 1);

  const getUserCount = (len: number) => {
    if (len < cap) return Number(userRuns[len]) || 0;
    return Object.entries(userRuns)
      .filter(([k]) => Number(k) >= cap)
      .reduce((acc, [, v]) => acc + Number(v), 0);
  };

  const getExpCount = (len: number) => {
    if (len < cap) return Number(expectedRuns[len]) || 0;
    return Object.entries(expectedRuns)
      .filter(([k]) => Number(k) >= cap)
      .reduce((acc, [, v]) => acc + Number(v), 0);
  };

  const maxCount = Math.max(
    1,
    ...lengths.map((l) => getUserCount(l)),
    ...lengths.map((l) => getExpCount(l))
  );

  const groupWidth = innerWidth / maxLen;
  const barWidth = Math.min(34, groupWidth * 0.34);

  return (
    <div className="w-full space-y-2">
      <div className="overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[540px] h-auto overflow-visible">
          {/* Legend */}
          <g transform={`translate(${width - 190}, 12)`}>
            <rect x="0" y="0" width="11" height="11" rx="2" className="fill-teal-400" />
            <text x="16" y="10" className="text-[11px] fill-slate-300">
              Your Streaks
            </text>
            <rect x="104" y="0" width="11" height="11" rx="2" className="fill-white/15" />
            <text x="120" y="10" className="text-[11px] fill-slate-400">
              Expected
            </text>
          </g>

          {/* Grid lines */}
          {[0, 0.5, 1].map((ratio) => {
            const y = padding.top + innerHeight * ratio;
            const labelVal = Math.round(maxCount * (1 - ratio));
            return (
              <g key={ratio}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  className="stroke-white/10"
                  strokeWidth={1}
                />
                <text
                  x={padding.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[10px] font-mono fill-slate-500 tabular-nums"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {/* Bars */}
          {lengths.map((len, i) => {
            const groupCenter = padding.left + i * groupWidth + groupWidth / 2;
            const uCount = getUserCount(len);
            const sCount = getExpCount(len);
            const uHeight = (uCount / maxCount) * innerHeight;
            const sHeight = (sCount / maxCount) * innerHeight;
            const uY = padding.top + innerHeight - uHeight;
            const sY = padding.top + innerHeight - sHeight;
            const isHovered = hoveredLen === len;

            return (
              <g
                key={len}
                className="cursor-pointer"
                onMouseEnter={() => setHoveredLen(len)}
                onMouseLeave={() => setHoveredLen(null)}
              >
                <rect
                  x={groupCenter + 2}
                  y={sY}
                  width={barWidth}
                  height={sHeight}
                  rx={3}
                  className="fill-white/15"
                />
                <rect
                  x={groupCenter - barWidth - 2}
                  y={uY}
                  width={barWidth}
                  height={uHeight}
                  rx={3}
                  className={`fill-teal-400 transition-opacity duration-150 ${
                    hoveredLen !== null && !isHovered ? 'opacity-50' : 'opacity-100'
                  }`}
                />
                {uCount > 0 && (
                  <text
                    x={groupCenter - barWidth / 2 - 2}
                    y={uY - 7}
                    textAnchor="middle"
                    className="text-[10px] font-mono font-bold fill-teal-300 tabular-nums"
                  >
                    {uCount}
                  </text>
                )}
                <text
                  x={groupCenter}
                  y={height - 14}
                  textAnchor="middle"
                  className="text-xs font-mono fill-slate-400"
                >
                  {len === cap ? `${cap}+` : `Len ${len}`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoveredLen !== null ? (
          <span>
            Streak length <strong className="text-white">{hoveredLen === cap ? `${cap}+` : hoveredLen}</strong>:{' '}
            you had <strong className="text-teal-300">{getUserCount(hoveredLen)}</strong> vs Monte Carlo expected{' '}
            <strong className="text-slate-200">{getExpCount(hoveredLen).toFixed(2)}</strong>
          </span>
        ) : (
          <span className="text-slate-500">
            Humans typically produce too many Length-1 isolated flips and too few Length 3+ streaks.
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. Interactive Cumulative Drift / Standardized Random Walk Chart
 * ==========================================================================*/

interface RunningMeanChartProps {
  data: number[];
  cumulativeWalk: number[];
  mode: GameMode;
}

export const RunningMeanChart: React.FC<RunningMeanChartProps> = ({
  data,
  cumulativeWalk,
  mode,
}) => {
  const [viewMode, setViewMode] = useState<'mean' | 'walk'>('mean');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const width = 820;
  const height = 275;
  const padding = { top: 36, right: 32, bottom: 40, left: 52 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const n = data.length;
  const isCoin = mode === 'coin';
  const expected = viewMode === 'mean' ? (isCoin ? 0.5 : 3.5) : 0;
  const series = viewMode === 'mean' ? data : cumulativeWalk;

  const { yMin, yMax, upperBounds, lowerBounds } = useMemo(() => {
    const uppers: number[] = [];
    const lowers: number[] = [];

    for (let i = 0; i < n; i++) {
      if (viewMode === 'mean') {
        const se = isCoin ? Math.sqrt(0.25 / (i + 1)) : Math.sqrt(2.9166 / (i + 1));
        const margin = 1.96 * se;
        uppers.push(expected + margin);
        lowers.push(expected - margin);
      } else {
        const margin = 1.96 * Math.sqrt(i + 1);
        uppers.push(margin);
        lowers.push(-margin);
      }
    }

    const vals = series.filter((d) => !isNaN(d));
    const minSeries = Math.min(...vals);
    const maxSeries = Math.max(...vals);

    if (viewMode === 'mean') {
      const maxDev = Math.max(expected - minSeries, maxSeries - expected, isCoin ? 0.2 : 0.9);
      return {
        yMin: Math.max(isCoin ? 0 : 1, expected - maxDev * 1.25),
        yMax: Math.min(isCoin ? 1 : 6, expected + maxDev * 1.25),
        upperBounds: uppers,
        lowerBounds: lowers,
      };
    } else {
      const maxDev = Math.max(
        Math.abs(minSeries),
        Math.abs(maxSeries),
        uppers[n - 1] || 3,
        3
      );
      return {
        yMin: -maxDev * 1.12,
        yMax: maxDev * 1.12,
        upperBounds: uppers,
        lowerBounds: lowers,
      };
    }
  }, [series, n, viewMode, isCoin, expected]);

  const xScale = (i: number) => padding.left + (i / Math.max(1, n - 1)) * innerWidth;
  const yScale = (val: number) => {
    const clamped = Math.max(yMin, Math.min(yMax, val));
    return padding.top + innerHeight - ((clamped - yMin) / Math.max(1e-6, yMax - yMin)) * innerHeight;
  };

  let userPath = `M ${xScale(0)} ${yScale(series[0])}`;
  for (let i = 1; i < n; i++) {
    userPath += ` L ${xScale(i)} ${yScale(series[i])}`;
  }

  const startIdx = viewMode === 'mean' ? Math.min(2, n - 1) : 0;
  let funnelPath = '';
  const outlierPoints: { x: number; y: number }[] = [];

  if (n > startIdx) {
    funnelPath = `M ${xScale(startIdx)} ${yScale(upperBounds[startIdx])}`;
    for (let i = startIdx + 1; i < n; i++) {
      funnelPath += ` L ${xScale(i)} ${yScale(upperBounds[i])}`;
    }
    for (let i = n - 1; i >= startIdx; i--) {
      funnelPath += ` L ${xScale(i)} ${yScale(lowerBounds[i])}`;
    }
    funnelPath += ' Z';

    for (let i = startIdx; i < n; i++) {
      if (series[i] > upperBounds[i] || series[i] < lowerBounds[i]) {
        outlierPoints.push({ x: xScale(i), y: yScale(series[i]) });
      }
    }
  }

  const handlePointerMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const relX = ((e.clientX - rect.left) / rect.width) * width;
    const clamped = Math.max(padding.left, Math.min(width - padding.right, relX));
    const idx = Math.round(((clamped - padding.left) / innerWidth) * Math.max(1, n - 1));
    setHoverIdx(Math.max(0, Math.min(n - 1, idx)));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-950/70 rounded-xl border border-white/8">
          <button
            type="button"
            onClick={() => setViewMode('mean')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'mean'
                ? 'bg-indigo-500/25 text-indigo-200 border border-indigo-400/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Running Mean (95% Funnel)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('walk')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              viewMode === 'walk'
                ? 'bg-purple-500/25 text-purple-200 border border-purple-400/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Random Walk Drift (±1.96√n)
          </button>
        </div>

        <div className="text-xs font-mono text-slate-400 tabular-nums">
          {hoverIdx !== null ? (
            <span>
              Step <strong className="text-white">#{hoverIdx + 1}</strong> · Value{' '}
              <strong className="text-indigo-300">{series[hoverIdx].toFixed(3)}</strong> · 95% range [
              {lowerBounds[hoverIdx].toFixed(2)}, {upperBounds[hoverIdx].toFixed(2)}]
            </span>
          ) : (
            <span className="text-slate-500">Move cursor across timeline to probe any step</span>
          )}
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[580px] h-auto text-slate-200 cursor-crosshair"
          onMouseMove={handlePointerMove}
          onMouseLeave={() => setHoverIdx(null)}
        >
          {/* Legend */}
          <g transform={`translate(${width - 275}, 12)`}>
            <line x1="0" y1="5" x2="16" y2="5" className="stroke-indigo-400 stroke-[2.5px]" />
            <text x="22" y="9" className="text-[11px] fill-slate-300">
              {viewMode === 'mean' ? 'Your Average' : 'Your Walk'}
            </text>
            <rect x="112" y="0" width="15" height="10" className="fill-purple-500/20" />
            <line
              x1="112"
              y1="0"
              x2="127"
              y2="0"
              strokeDasharray="2,2"
              className="stroke-purple-400/40 stroke-1"
            />
            <line
              x1="112"
              y1="10"
              x2="127"
              y2="10"
              strokeDasharray="2,2"
              className="stroke-purple-400/40 stroke-1"
            />
            <text x="133" y="9" className="text-[11px] fill-slate-400">
              95% Expected Zone
            </text>
          </g>

          {/* Y Axis bounds */}
          <text
            x={padding.left - 10}
            y={padding.top + 4}
            textAnchor="end"
            className="text-[10px] font-mono fill-slate-500 tabular-nums"
          >
            {yMax.toFixed(2)}
          </text>
          <text
            x={padding.left - 10}
            y={padding.top + innerHeight}
            textAnchor="end"
            className="text-[10px] font-mono fill-slate-500 tabular-nums"
          >
            {yMin.toFixed(2)}
          </text>
          <text
            x={padding.left - 10}
            y={yScale(expected) + 4}
            textAnchor="end"
            className="text-[10px] font-mono font-bold fill-slate-300 tabular-nums"
          >
            {expected.toFixed(1)}
          </text>

          {/* Expected Center Line */}
          <line
            x1={padding.left}
            y1={yScale(expected)}
            x2={width - padding.right}
            y2={yScale(expected)}
            className="stroke-white/20 stroke-1"
          />

          {/* 95% Confidence Funnel / Envelope */}
          {funnelPath && (
            <path
              d={funnelPath}
              className="fill-purple-500/12 stroke-purple-400/35 stroke-1"
              strokeDasharray="4,4"
            />
          )}

          {/* User Line */}
          <path
            d={userPath}
            className="fill-none stroke-indigo-400 stroke-[2.2px]"
            strokeLinejoin="round"
            strokeLinecap="round"
          />

          {/* Outlier Dots */}
          {outlierPoints.map((pt, idx) => (
            <circle key={idx} cx={pt.x} cy={pt.y} r="2.6" className="fill-rose-400" />
          ))}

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
                strokeWidth={1}
              />
              <circle
                cx={xScale(hoverIdx)}
                cy={yScale(series[hoverIdx])}
                r={5}
                className="fill-teal-300 stroke-slate-950"
                strokeWidth={2}
              />
            </g>
          )}

          {/* X Axis Labels */}
          <text
            x={padding.left}
            y={height - 12}
            textAnchor="start"
            className="text-[11px] font-mono fill-slate-500 tabular-nums"
          >
            Step 1
          </text>
          <text
            x={padding.left + innerWidth / 2}
            y={height - 12}
            textAnchor="middle"
            className="text-[11px] font-mono fill-slate-500 tabular-nums"
          >
            Step {Math.ceil(n / 2)}
          </text>
          <text
            x={width - padding.right}
            y={height - 12}
            textAnchor="end"
            className="text-[11px] font-mono fill-slate-500 tabular-nums"
          >
            Step {n}
          </text>
        </svg>
      </div>
    </div>
  );
};
