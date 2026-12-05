import React, { useState, useMemo } from 'react';
import {
  GameMode,
  RadarDimension,
  PatternMotif,
  RunSegment,
  RunLengthTrend,
} from '../types';

/* ============================================================================
 * 1. Five-Axis Randomness Profile Radar Chart
 * ==========================================================================*/

interface RandomnessRadarChartProps {
  dimensions: RadarDimension[];
}

export const RandomnessRadarChart: React.FC<RandomnessRadarChartProps> = ({ dimensions }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const size = 320;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 104;
  const count = dimensions.length;

  const angleFor = (i: number) => (Math.PI * 2 * i) / count - Math.PI / 2;
  const pointFor = (i: number, pct: number) => {
    const angle = angleFor(i);
    const r = (pct / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const ringLevels = [25, 50, 75, 100];

  const polygonPath = (values: number[]) =>
    values
      .map((val, i) => {
        const pt = pointFor(i, val);
        return `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
      })
      .join(' ') + ' Z';

  const userPoly = polygonPath(dimensions.map((d) => Math.max(8, d.score)));
  const targetPoly = polygonPath(dimensions.map(() => 75));

  const activeDim = hoveredIdx !== null ? dimensions[hoveredIdx] : null;

  return (
    <div className="flex flex-col items-center">
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full max-w-[320px] h-auto overflow-visible"
        role="img"
        aria-label="5-axis randomness profile radar chart"
      >
        <defs>
          <radialGradient id="radarFill" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#2DD4BF" stopOpacity="0.38" />
            <stop offset="100%" stopColor="#A855F7" stopOpacity="0.16" />
          </radialGradient>
        </defs>

        {/* Concentric grid polygons */}
        {ringLevels.map((lvl) => (
          <path
            key={lvl}
            d={polygonPath(dimensions.map(() => lvl))}
            fill="none"
            className={lvl === 100 ? 'stroke-white/15' : 'stroke-white/8'}
            strokeWidth={1}
          />
        ))}

        {/* Radial spokes */}
        {dimensions.map((dim, i) => {
          const outer = pointFor(i, 100);
          return (
            <line
              key={dim.key}
              x1={cx}
              y1={cy}
              x2={outer.x}
              y2={outer.y}
              className="stroke-white/10"
              strokeWidth={1}
            />
          );
        })}

        {/* True Randomness Target Threshold (75%) */}
        <path
          d={targetPoly}
          fill="none"
          className="stroke-teal-400/35"
          strokeWidth={1.25}
          strokeDasharray="4 4"
        />

        {/* User Sequence Polygon */}
        <path
          d={userPoly}
          fill="url(#radarFill)"
          className="stroke-purple-400 transition-all duration-300"
          strokeWidth={2.2}
          strokeLinejoin="round"
        />

        {/* Vertices and Labels */}
        {dimensions.map((dim, i) => {
          const pt = pointFor(i, Math.max(8, dim.score));
          const labelPt = pointFor(i, 126);
          const isHovered = hoveredIdx === i;
          const isLow = dim.score < 50;

          const textAnchor =
            Math.abs(labelPt.x - cx) < 12 ? 'middle' : labelPt.x > cx ? 'start' : 'end';

          return (
            <g
              key={dim.key}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6 : 4.2}
                className={`${
                  isLow ? 'fill-amber-400 stroke-slate-950' : 'fill-teal-300 stroke-slate-950'
                } transition-all duration-150`}
                strokeWidth={2}
              />
              {/* Larger invisible hit area */}
              <circle cx={pt.x} cy={pt.y} r={14} fill="transparent" />

              <text
                x={labelPt.x}
                y={labelPt.y - 3}
                textAnchor={textAnchor}
                className={`text-[11px] font-medium transition-colors ${
                  isHovered ? 'fill-white' : 'fill-slate-300'
                }`}
              >
                {dim.label}
              </text>
              <text
                x={labelPt.x}
                y={labelPt.y + 12}
                textAnchor={textAnchor}
                className={`text-[11px] font-mono font-semibold tabular-nums ${
                  isLow ? 'fill-amber-400' : 'fill-teal-400'
                }`}
              >
                {dim.score}
              </text>
            </g>
          );
        })}
      </svg>

      {/* Active Dimension Readout */}
      <div className="mt-2 min-h-[38px] text-center px-3">
        {activeDim ? (
          <p className="text-xs text-slate-300">
            <span className="font-semibold text-white">{activeDim.label}</span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span className="font-mono text-teal-300 tabular-nums">{activeDim.score}/100</span>
            <span className="text-slate-500 mx-1.5">·</span>
            <span className="text-slate-400">{activeDim.summary}</span>
          </p>
        ) : (
          <p className="text-xs text-slate-500">
            Dashed ring marks typical true-random threshold (75+). Hover any axis for details.
          </p>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 2. Interactive Forensic Sequence Tape & Motif Spotlight
 * ==========================================================================*/

interface SequenceRibbonProps {
  sequence: number[];
  labels: string[];
  mode: GameMode;
  maxStreakRange: [number, number];
  alternationZones: [number, number][];
  topMotifs: PatternMotif[];
}

type HighlightMode = 'streak' | 'alternation' | 'motif' | 'none';

export const SequenceRibbon: React.FC<SequenceRibbonProps> = ({
  sequence,
  labels,
  mode,
  maxStreakRange,
  alternationZones,
  topMotifs,
}) => {
  const [highlightMode, setHighlightMode] = useState<HighlightMode>('streak');
  const [selectedMotifIdx, setSelectedMotifIdx] = useState(0);
  const [showAll, setShowAll] = useState(false);

  const isDice = mode === 'dice';
  const offset = isDice ? 1 : 0;
  const maxVisible = showAll ? sequence.length : Math.min(sequence.length, 160);

  const activeMotif = topMotifs[selectedMotifIdx] || null;

  const highlightedIndices = useMemo(() => {
    const set = new Set<number>();
    if (highlightMode === 'streak') {
      for (let i = maxStreakRange[0]; i <= maxStreakRange[1]; i++) set.add(i);
    } else if (highlightMode === 'alternation') {
      for (const [start, end] of alternationZones) {
        for (let i = start; i <= end; i++) set.add(i);
      }
    } else if (highlightMode === 'motif' && activeMotif) {
      const mLen = activeMotif.pattern.length;
      for (const start of activeMotif.indices) {
        for (let i = start; i < start + mLen; i++) set.add(i);
      }
    }
    return set;
  }, [highlightMode, maxStreakRange, alternationZones, activeMotif]);

  const getTokenStyle = (val: number, isHighlighted: boolean, anyHighlight: boolean) => {
    const dimClass = anyHighlight && !isHighlighted ? 'opacity-30' : 'opacity-100';
    const ringClass = isHighlighted
      ? highlightMode === 'streak'
        ? 'ring-2 ring-teal-300 scale-105 z-10'
        : highlightMode === 'alternation'
          ? 'ring-2 ring-amber-400 scale-105 z-10'
          : 'ring-2 ring-rose-400 scale-105 z-10'
      : '';

    if (!isDice) {
      return val === 0
        ? `bg-indigo-500/25 text-indigo-200 border-indigo-400/30 ${dimClass} ${ringClass}`
        : `bg-teal-500/25 text-teal-200 border-teal-400/30 ${dimClass} ${ringClass}`;
    }

    const diceStyles: Record<number, string> = {
      1: 'bg-sky-500/20 text-sky-200 border-sky-400/30',
      2: 'bg-teal-500/20 text-teal-200 border-teal-400/30',
      3: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30',
      4: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
      5: 'bg-purple-500/20 text-purple-200 border-purple-400/30',
      6: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    };
    return `${diceStyles[val] || 'bg-slate-800 text-slate-200 border-white/10'} ${dimClass} ${ringClass}`;
  };

  const hasHighlight = highlightMode !== 'none' && highlightedIndices.size > 0;

  return (
    <div className="space-y-5">
      {/* Interactive Highlight Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-950/70 rounded-xl border border-white/8">
          <button
            type="button"
            onClick={() => setHighlightMode('streak')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              highlightMode === 'streak'
                ? 'bg-teal-500/20 text-teal-200 border border-teal-400/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Longest Streak ({maxStreakRange[1] - maxStreakRange[0] + 1})
          </button>
          <button
            type="button"
            onClick={() => setHighlightMode('alternation')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              highlightMode === 'alternation'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Rapid Switches ({alternationZones.length})
          </button>
          {topMotifs.length > 0 && (
            <button
              type="button"
              onClick={() => setHighlightMode('motif')}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                highlightMode === 'motif'
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/30'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Repeated Motifs ({topMotifs.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setHighlightMode('none')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
              highlightMode === 'none'
                ? 'bg-white/10 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Plain View
          </button>
        </div>

        <div className="text-xs font-mono text-slate-400 tabular-nums">
          {sequence.length} valid entries
        </div>
      </div>

      {/* Motif Picker Row when inspecting repeated motifs */}
      {highlightMode === 'motif' && topMotifs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400 mr-1">Most recycled patterns:</span>
          {topMotifs.map((motif, idx) => (
            <button
              key={motif.pattern}
              type="button"
              onClick={() => setSelectedMotifIdx(idx)}
              className={`px-2.5 py-1 rounded-lg font-mono transition-colors border ${
                selectedMotifIdx === idx
                  ? 'bg-rose-500/20 border-rose-400/40 text-rose-200'
                  : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-slate-200'
              }`}
            >
              {motif.pattern} <span className="opacity-70">×{motif.count}</span>
            </button>
          ))}
          {activeMotif && (
            <span className="text-slate-500 font-mono ml-1 tabular-nums">
              (expected ~{activeMotif.expected.toFixed(1)})
            </span>
          )}
        </div>
      )}

      {highlightMode === 'alternation' && alternationZones.length === 0 && (
        <p className="text-xs text-slate-400">
          No abnormally long uninterrupted switch chains detected ({isDice ? '12+' : '5+'} switches in a row).
        </p>
      )}

      {/* Sequence Tape */}
      <div className="p-4 bg-slate-950/60 rounded-2xl border border-white/8">
        <div className="flex flex-wrap gap-1.5">
          {sequence.slice(0, maxVisible).map((val, idx) => {
            const label = labels[val - offset] ?? String(val);
            const isHighlighted = highlightedIndices.has(idx);
            return (
              <span
                key={idx}
                title={`Index #${idx + 1}: ${label}`}
                className={`inline-flex items-center justify-center w-7 h-7 rounded-md text-xs font-mono font-semibold border transition-all duration-150 tabular-nums ${getTokenStyle(
                  val,
                  isHighlighted,
                  hasHighlight
                )}`}
              >
                {label}
              </span>
            );
          })}
        </div>

        {sequence.length > 160 && (
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="text-xs font-medium text-purple-300 hover:text-purple-200 underline underline-offset-4"
            >
              {showAll ? 'Show first 160 entries' : `Show all ${sequence.length} entries`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 3. Markov Transition Probability Heatmap
 * ==========================================================================*/

interface TransitionMatrixChartProps {
  counts: number[][];
  probs: number[][];
  labels: string[];
  mode: GameMode;
}

export const TransitionMatrixChart: React.FC<TransitionMatrixChartProps> = ({
  counts,
  probs,
  labels,
  mode,
}) => {
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number } | null>(null);
  const k = labels.length;
  const expectedProb = 1 / k;

  const getCellBg = (prob: number, count: number) => {
    if (count === 0) return 'bg-slate-950/80 text-slate-600 border-white/5';
    const ratio = prob / expectedProb; // 1.0 = exact expectation
    if (ratio < 0.55) {
      return 'bg-rose-950/50 text-rose-300 border-rose-500/25';
    }
    if (ratio < 0.82) {
      return 'bg-amber-950/35 text-amber-200 border-amber-500/20';
    }
    if (ratio <= 1.25) {
      return 'bg-indigo-950/55 text-slate-200 border-indigo-400/25';
    }
    if (ratio <= 1.65) {
      return 'bg-purple-600/35 text-purple-100 border-purple-400/40';
    }
    return 'bg-teal-500/35 text-teal-100 border-teal-400/50';
  };

  const activeInfo = hoveredCell
    ? {
        from: labels[hoveredCell.r],
        to: labels[hoveredCell.c],
        prob: probs[hoveredCell.r][hoveredCell.c],
        count: counts[hoveredCell.r][hoveredCell.c],
        isDiag: hoveredCell.r === hoveredCell.c,
      }
    : null;

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto">
        <div
          className="grid gap-1.5 min-w-[260px]"
          style={{
            gridTemplateColumns: `44px repeat(${k}, minmax(0, 1fr))`,
          }}
        >
          {/* Corner label */}
          <div className="flex items-end justify-end pr-2 pb-1 text-[10px] font-mono text-slate-500">
            From\To
          </div>

          {/* Column Headers */}
          {labels.map((lbl, c) => (
            <div
              key={`col-${c}`}
              className="text-center text-xs font-mono font-semibold text-slate-300 pb-1"
            >
              {mode === 'dice' ? `${lbl}` : lbl}
            </div>
          ))}

          {/* Matrix Rows */}
          {labels.map((rowLbl, r) => (
            <React.Fragment key={`row-${r}`}>
              <div className="flex items-center justify-end pr-2.5 text-xs font-mono font-semibold text-slate-300">
                {rowLbl}
              </div>
              {labels.map((_, c) => {
                const prob = probs[r]?.[c] ?? 0;
                const count = counts[r]?.[c] ?? 0;
                const isDiag = r === c;
                const isHovered = hoveredCell?.r === r && hoveredCell?.c === c;

                return (
                  <button
                    key={`${r}-${c}`}
                    type="button"
                    onMouseEnter={() => setHoveredCell({ r, c })}
                    onMouseLeave={() => setHoveredCell(null)}
                    onFocus={() => setHoveredCell({ r, c })}
                    onBlur={() => setHoveredCell(null)}
                    className={`relative flex flex-col items-center justify-center rounded-xl border transition-all duration-150 tabular-nums font-mono ${
                      mode === 'coin' ? 'py-5' : 'py-2.5'
                    } ${getCellBg(prob, count)} ${
                      isHovered ? 'ring-2 ring-white/60 scale-[1.03] z-10' : ''
                    } ${isDiag ? 'outline outline-1 outline-dashed outline-white/25 -outline-offset-2' : ''}`}
                  >
                    <span className={`${mode === 'coin' ? 'text-lg' : 'text-xs'} font-bold`}>
                      {(prob * 100).toFixed(0)}%
                    </span>
                    <span className="text-[10px] opacity-70 mt-0.5">n={count}</span>
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* Legend + Dynamic Hover Readout */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-slate-400">
        <div>
          {activeInfo ? (
            <span>
              After <strong className="text-white font-mono">{activeInfo.from}</strong>, you chose{' '}
              <strong className="text-white font-mono">{activeInfo.to}</strong>{' '}
              <strong className="text-teal-300 font-mono tabular-nums">
                {(activeInfo.prob * 100).toFixed(1)}%
              </strong>{' '}
              of the time ({activeInfo.count}×; expected {(expectedProb * 100).toFixed(1)}%).
              {activeInfo.isDiag ? ' (Diagonal = repeat)' : ''}
            </span>
          ) : (
            <span>
              Dashed cells mark consecutive repeats (expected {(expectedProb * 100).toFixed(1)}%).
            </span>
          )}
        </div>
        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-950/80 border border-rose-500/40" />
            Avoided
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-indigo-950/80 border border-indigo-400/40" />
            Expected
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-teal-500/40 border border-teal-400/60" />
            Favored
          </span>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
 * 4. Multi-Lag Autocorrelation Correlogram (Lags 1 - 6)
 * ==========================================================================*/

interface AutocorrelationChartProps {
  autocorrelations: number[];
  sequenceLength: number;
}

export const AutocorrelationChart: React.FC<AutocorrelationChartProps> = ({
  autocorrelations,
  sequenceLength,
}) => {
  const [hoveredLag, setHoveredLag] = useState<number | null>(null);

  const width = 560;
  const height = 240;
  const padding = { top: 32, right: 24, bottom: 38, left: 46 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const ciBound = 1.96 / Math.sqrt(Math.max(1, sequenceLength));
  const maxAbs = Math.max(
    0.45,
    ciBound * 1.35,
    ...autocorrelations.map((v) => Math.abs(v) * 1.18)
  );
  const yLimit = Math.min(1, Number(maxAbs.toFixed(2)));

  const yScale = (val: number) =>
    padding.top + innerHeight / 2 - (val / yLimit) * (innerHeight / 2);
  const zeroY = yScale(0);
  const upperCiY = yScale(Math.min(yLimit, ciBound));
  const lowerCiY = yScale(Math.max(-yLimit, -ciBound));

  const slotWidth = innerWidth / autocorrelations.length;
  const barWidth = Math.min(44, slotWidth * 0.48);

  const hoveredVal = hoveredLag !== null ? autocorrelations[hoveredLag - 1] : null;

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Autocorrelation correlogram across lags 1 to 6"
      >
        {/* 95% White-Noise Confidence Band */}
        <rect
          x={padding.left}
          y={upperCiY}
          width={innerWidth}
          height={Math.max(0, lowerCiY - upperCiY)}
          className="fill-purple-500/10"
        />
        <line
          x1={padding.left}
          y1={upperCiY}
          x2={width - padding.right}
          y2={upperCiY}
          className="stroke-purple-400/40"
          strokeDasharray="4 4"
          strokeWidth={1}
        />
        <line
          x1={padding.left}
          y1={lowerCiY}
          x2={width - padding.right}
          y2={lowerCiY}
          className="stroke-purple-400/40"
          strokeDasharray="4 4"
          strokeWidth={1}
        />

        {/* Zero Axis */}
        <line
          x1={padding.left}
          y1={zeroY}
          x2={width - padding.right}
          y2={zeroY}
          className="stroke-white/25"
          strokeWidth={1.2}
        />

        {/* Y Axis labels */}
        <text
          x={padding.left - 8}
          y={padding.top + 4}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          +{yLimit.toFixed(2)}
        </text>
        <text
          x={padding.left - 8}
          y={zeroY + 3}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-400 tabular-nums"
        >
          0.00
        </text>
        <text
          x={padding.left - 8}
          y={padding.top + innerHeight}
          textAnchor="end"
          className="text-[10px] font-mono fill-slate-500 tabular-nums"
        >
          -{yLimit.toFixed(2)}
        </text>

        {/* Confidence label */}
        <text
          x={width - padding.right}
          y={upperCiY - 5}
          textAnchor="end"
          className="text-[10px] font-mono fill-purple-300/70 tabular-nums"
        >
          95% band (±{ciBound.toFixed(2)})
        </text>

        {/* Bars */}
        {autocorrelations.map((val, idx) => {
          const lag = idx + 1;
          const cx = padding.left + idx * slotWidth + slotWidth / 2;
          const yVal = yScale(val);
          const barTop = Math.min(zeroY, yVal);
          const barH = Math.max(2, Math.abs(yVal - zeroY));
          const isSignificant = Math.abs(val) > ciBound;
          const isHovered = hoveredLag === lag;

          const fillClass = isSignificant
            ? val < 0
              ? 'fill-amber-400'
              : 'fill-rose-400'
            : 'fill-indigo-400/80';

          return (
            <g
              key={lag}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredLag(lag)}
              onMouseLeave={() => setHoveredLag(null)}
            >
              <rect
                x={cx - barWidth / 2}
                y={barTop}
                width={barWidth}
                height={barH}
                rx={4}
                className={`${fillClass} transition-opacity duration-150 ${
                  hoveredLag !== null && !isHovered ? 'opacity-45' : 'opacity-100'
                }`}
              />
              {/* Value label */}
              <text
                x={cx}
                y={val >= 0 ? barTop - 7 : barTop + barH + 13}
                textAnchor="middle"
                className={`text-[10px] font-mono font-semibold tabular-nums ${
                  isSignificant ? 'fill-white' : 'fill-slate-400'
                }`}
              >
                {val >= 0 ? '+' : ''}
                {val.toFixed(2)}
              </text>
              {/* X-axis label */}
              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                className={`text-xs font-mono ${isHovered ? 'fill-white' : 'fill-slate-400'}`}
              >
                Lag {lag}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="min-h-[20px] text-xs text-slate-400">
        {hoveredLag !== null && hoveredVal !== null ? (
          <span>
            <strong className="text-white font-mono">Lag {hoveredLag}</strong> (r ={' '}
            <span className="font-mono text-slate-200 tabular-nums">
              {hoveredVal >= 0 ? '+' : ''}
              {hoveredVal.toFixed(3)}
            </span>
            ):{' '}
            {Math.abs(hoveredVal) > ciBound
              ? hoveredVal < 0
                ? 'Significant negative correlation — you systematically reversed choices at this step interval.'
                : 'Significant positive echo — your sequence repeats itself at this rhythm.'
              : 'Within expected 95% white-noise bounds.'}
          </span>
        ) : (
          <span>
            Bars escaping the purple 95% band reveal alternation habits (negative) or rhythmic mental loops (positive).
          </span>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
 * 5. Chronological Streak Evolution Chart (Run-Length Drift / Stationarity)
 * ==========================================================================*/

interface RunLengthTrendChartProps {
  runs: RunSegment[];
  trend: RunLengthTrend;
  labels: string[];
  mode: GameMode;
}

export const RunLengthTrendChart: React.FC<RunLengthTrendChartProps> = ({
  runs,
  trend,
  labels,
  mode,
}) => {
  const [hoveredRun, setHoveredRun] = useState<RunSegment | null>(null);

  const width = 680;
  const height = 240;
  const padding = { top: 34, right: 24, bottom: 38, left: 42 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const isDice = mode === 'dice';
  const offset = isDice ? 1 : 0;
  const m = runs.length;

  const maxY = Math.max(
    3,
    Math.ceil(trend.expectedMeanRun + 1),
    ...runs.map((r) => r.length)
  );

  const xScale = (idx: number) =>
    m <= 1 ? padding.left + innerWidth / 2 : padding.left + (idx / (m - 1)) * innerWidth;
  const yScale = (val: number) =>
    padding.top + innerHeight - (Math.max(0, Math.min(maxY, val)) / maxY) * innerHeight;

  const slotWidth = innerWidth / Math.max(1, m);
  const barWidth = Math.max(3, Math.min(20, slotWidth * 0.65));

  // Trend line endpoints (clamped into plot box)
  const yStartRaw = trend.intercept;
  const yEndRaw = trend.intercept + trend.slope * Math.max(0, m - 1);
  const trendStroke =
    trend.direction === 'increasing'
      ? 'stroke-amber-400'
      : trend.direction === 'decreasing'
        ? 'stroke-rose-400'
        : 'stroke-teal-300';

  const midX = padding.left + innerWidth / 2;

  const getBarFill = (val: number) => {
    if (!isDice) {
      return val === 0 ? 'fill-indigo-400/75' : 'fill-teal-400/75';
    }
    const palette: Record<number, string> = {
      1: 'fill-sky-400/75',
      2: 'fill-teal-400/75',
      3: 'fill-indigo-400/75',
      4: 'fill-violet-400/75',
      5: 'fill-purple-400/75',
      6: 'fill-rose-400/75',
    };
    return palette[val] || 'fill-purple-400/75';
  };

  const yTicks = maxY <= 6 ? Array.from({ length: maxY }, (_, i) => i + 1) : [1, Math.round(maxY / 2), maxY];

  return (
    <div className="space-y-3">
      {/* Early vs Late Half Quick Comparison */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-400">
          <span>
            Early half avg:{' '}
            <strong className="text-slate-100">{trend.earlyMean.toFixed(2)}</strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            →
          </span>
          <span>
            Late half avg:{' '}
            <strong
              className={
                trend.direction === 'increasing'
                  ? 'text-amber-300'
                  : trend.direction === 'decreasing'
                    ? 'text-rose-300'
                    : 'text-teal-300'
              }
            >
              {trend.lateMean.toFixed(2)}
            </strong>
          </span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>
            Stationary ideal: <strong className="text-slate-300">{trend.expectedMeanRun.toFixed(2)}</strong>
          </span>
        </div>

        <span className="text-slate-400">
          {m} total runs
        </span>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full min-w-[480px] h-auto overflow-visible"
          role="img"
          aria-label="Chronological run length evolution chart"
        >
          {/* Legend */}
          <g transform={`translate(${width - 255}, 10)`}>
            <line x1="0" y1="5" x2="16" y2="5" className={`${trendStroke} stroke-[2.5px]`} />
            <text x="22" y="9" className="text-[11px] fill-slate-300">
              Trend Line
            </text>
            <line
              x1="100"
              y1="5"
              x2="116"
              y2="5"
              className="stroke-white/30 stroke-1"
              strokeDasharray="4 4"
            />
            <text x="122" y="9" className="text-[11px] fill-slate-400">
              Expected Avg ({trend.expectedMeanRun.toFixed(1)})
            </text>
          </g>

          {/* Midpoint Divider (Early vs Late Half) */}
          <line
            x1={midX}
            y1={padding.top}
            x2={midX}
            y2={padding.top + innerHeight}
            className="stroke-white/10"
            strokeDasharray="3 3"
          />

          {/* Horizontal Gridlines & Y Ticks */}
          {yTicks.map((tick) => {
            const y = yScale(tick);
            return (
              <g key={tick}>
                <line
                  x1={padding.left}
                  y1={y}
                  x2={width - padding.right}
                  y2={y}
                  className="stroke-white/8"
                  strokeWidth={1}
                />
                <text
                  x={padding.left - 8}
                  y={y + 3}
                  textAnchor="end"
                  className="text-[10px] font-mono fill-slate-500 tabular-nums"
                >
                  {tick}
                </text>
              </g>
            );
          })}

          {/* Baseline */}
          <line
            x1={padding.left}
            y1={padding.top + innerHeight}
            x2={width - padding.right}
            y2={padding.top + innerHeight}
            className="stroke-white/20"
            strokeWidth={1}
          />

          {/* Expected Stationary Mean Run Length Line */}
          <line
            x1={padding.left}
            y1={yScale(trend.expectedMeanRun)}
            x2={width - padding.right}
            y2={yScale(trend.expectedMeanRun)}
            className="stroke-white/30"
            strokeDasharray="4 4"
            strokeWidth={1.2}
          />

          {/* Chronological Run Bars */}
          {runs.map((run) => {
            const cx = xScale(run.runIndex);
            const yTop = yScale(run.length);
            const barH = Math.max(2, padding.top + innerHeight - yTop);
            const isHovered = hoveredRun?.runIndex === run.runIndex;

            return (
              <rect
                key={run.runIndex}
                x={cx - barWidth / 2}
                y={yTop}
                width={barWidth}
                height={barH}
                rx={2.5}
                className={`${getBarFill(run.value)} cursor-pointer transition-opacity duration-150 ${
                  hoveredRun && !isHovered ? 'opacity-40' : 'opacity-100'
                }`}
                onMouseEnter={() => setHoveredRun(run)}
                onMouseLeave={() => setHoveredRun(null)}
              />
            );
          })}

          {/* OLS Trend Line Overlay */}
          {m >= 2 && (
            <line
              x1={xScale(0)}
              y1={yScale(yStartRaw)}
              x2={xScale(m - 1)}
              y2={yScale(yEndRaw)}
              className={`${trendStroke} stroke-[2.5px]`}
              strokeLinecap="round"
              pointerEvents="none"
            />
          )}

          {/* X Axis Labels */}
          <text
            x={padding.left}
            y={height - 10}
            textAnchor="start"
            className="text-[11px] font-mono fill-slate-500"
          >
            Run 1 (Start)
          </text>
          <text
            x={midX}
            y={height - 10}
            textAnchor="middle"
            className="text-[11px] font-mono fill-slate-500"
          >
            Midpoint
          </text>
          <text
            x={width - padding.right}
            y={height - 10}
            textAnchor="end"
            className="text-[11px] font-mono fill-slate-500"
          >
            Run {m} (End)
          </text>
        </svg>
      </div>

      {/* Hover Readout */}
      <div className="min-h-[18px] text-[11px] font-mono text-slate-400 tabular-nums">
        {hoveredRun ? (
          <span>
            Run <strong className="text-white">#{hoveredRun.runIndex + 1}</strong> · Symbol{' '}
            <strong className="text-teal-300">
              {labels[hoveredRun.value - offset] ?? hoveredRun.value}
            </strong>{' '}
            · Length <strong className="text-white">{hoveredRun.length}</strong> (entries #
            {hoveredRun.startIdx + 1}–#{hoveredRun.endIdx + 1})
          </span>
        ) : (
          <span className="text-slate-500">
            In true randomness the trend line stays flat. A rising slope exposes cognitive fatigue or late-stage streak compensation.
          </span>
        )}
      </div>
    </div>
  );
};
