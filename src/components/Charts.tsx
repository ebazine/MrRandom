import React, { useMemo } from 'react';
import { GameMode } from '../types';

interface ChartProps {
  data: number[];
  userValue: number;
  expectedValue: string | number;
  color: string;
  lineColor: string;
  heightOverride?: number;
}

export const HistogramChart: React.FC<ChartProps> = ({ data, userValue, expectedValue, color, lineColor, heightOverride }) => {
  const width = 600;
  const height = heightOverride || 220;
  const padding = { top: 45, right: 35, bottom: 40, left: 35 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const chartData = useMemo(() => {
    if (!data || data.length === 0) return null;
    
    const min = data[0];
    const max = data[data.length - 1];
    
    // Create bins for integer values
    const bins: Record<number, number> = {};
    for (let i = min; i <= max; i++) bins[i] = 0;
    data.forEach(val => bins[val]++);

    const binArray = Object.keys(bins).map(k => ({
      val: parseInt(k),
      count: bins[parseInt(k)]
    }));

    const maxCount = Math.max(...binArray.map(b => b.count));
    
    // Percentiles for outliers
    const sortedVals = [...data].sort((a, b) => a - b);
    const p05 = sortedVals[Math.floor(sortedVals.length * 0.05)];
    const p95 = sortedVals[Math.floor(sortedVals.length * 0.95)];

    // Scale functions
    const xScale = (val: number) => padding.left + ((val - min) / (max - min || 1)) * innerWidth;
    const yScale = (count: number) => padding.top + innerHeight - (count / maxCount) * innerHeight;
    const barWidth = Math.max(1, (innerWidth / binArray.length) - 1);

    return { min, max, binArray, xScale, yScale, barWidth, p05, p95 };
  }, [data, innerWidth, innerHeight, padding]);

  if (!chartData) return null;

  const avgValNum = Number(expectedValue);

  return (
    <div className="w-full overflow-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible text-slate-200">
        {/* Bars */}
        {chartData.binArray.map(bin => (
          <rect
            key={bin.val}
            x={chartData.xScale(bin.val) - chartData.barWidth / 2}
            y={chartData.yScale(bin.count)}
            width={chartData.barWidth}
            height={padding.top + innerHeight - chartData.yScale(bin.count)}
            className={`${color} transition-all duration-500`}
            rx={2}
          />
        ))}

        {/* Expected/Average Line */}
        {!isNaN(avgValNum) && (
          <g transform={`translate(${chartData.xScale(avgValNum)}, 0)`}>
            <line
              x1="0" y1={padding.top - 20}
              x2="0" y2={padding.top + innerHeight + 15}
              className="stroke-white/20 stroke-2"
              strokeDasharray="4 4"
            />
            <text x="0" y={padding.top - 25} textAnchor="middle" className="text-[11px] font-semibold fill-slate-500">
              Avg
            </text>
          </g>
        )}

        {/* Outlier Shading */}
        {chartData.p05 > chartData.min && (
          <rect
            x={chartData.xScale(chartData.min) - chartData.barWidth / 2}
            y={padding.top}
            width={chartData.xScale(chartData.p05) - chartData.xScale(chartData.min)}
            height={innerHeight}
            className="fill-rose-900/20"
          />
        )}
        {chartData.p95 < chartData.max && (
          <rect
            x={chartData.xScale(chartData.p95) + chartData.barWidth / 2}
            y={padding.top}
            width={chartData.xScale(chartData.max) - chartData.xScale(chartData.p95)}
            height={innerHeight}
            className="fill-rose-900/20"
          />
        )}

        {/* User Line */}
        <g transform={`translate(${chartData.xScale(userValue)}, 0)`}>
          <line
            x1="0" y1={padding.top - 20}
            x2="0" y2={padding.top + innerHeight + 15}
            className={`${userValue <= chartData.p05 || userValue >= chartData.p95 ? 'stroke-rose-500' : lineColor} stroke-[2.5px] drop-shadow-[0_0_8px_rgba(255,255,255,0.2)]`}
          />
          <circle cx="0" cy={padding.top - 20} r="4.5" className={userValue <= chartData.p05 || userValue >= chartData.p95 ? 'fill-rose-500 drop-shadow-[0_0_8px_rgba(244,63,94,0.8)]' : lineColor.replace('stroke-', 'fill-')} />
          <text x="0" y={padding.top - 30} textAnchor="middle" className={`text-xs font-bold ${userValue <= chartData.p05 || userValue >= chartData.p95 ? 'fill-rose-400' : 'fill-slate-200'}`}>
            {userValue <= chartData.p05 || userValue >= chartData.p95 ? 'Outlier' : 'You'}
          </text>
        </g>

        {/* X Axis Labels */}
        <text x={padding.left} y={height - 10} textAnchor="middle" className="text-xs fill-slate-400">
          {chartData.min}
        </text>
        <text x={width - padding.right} y={height - 10} textAnchor="middle" className="text-xs fill-slate-400">
          {chartData.max}
        </text>
      </svg>
    </div>
  );
};

interface DiceBarChartProps {
  userFreq: Record<string, number | string>;
  simFreq: Record<string, number | string>;
}

export const DiceBarChart: React.FC<DiceBarChartProps> = ({ userFreq, simFreq }) => {
  const width = 600;
  const height = 240;
  const padding = { top: 40, right: 30, bottom: 45, left: 30 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const maxFreq = Math.max(
    1,
    ...Object.values(userFreq || {}).map(Number).filter(n => !isNaN(n)),
    ...Object.values(simFreq || {}).map(Number).filter(n => !isNaN(n))
  );

  const groupWidth = innerWidth / 6;
  const barWidth = groupWidth * 0.35;

  return (
    <div className="w-full overflow-x-auto overflow-y-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[500px] h-auto">
        {/* Legend */}
        <g transform={`translate(${width - 150}, 15)`}>
          <rect x="0" y="0" width="12" height="12" rx="2" className="fill-purple-500" />
          <text x="18" y="10" className="text-xs fill-slate-300">Your Data</text>
          <rect x="80" y="0" width="12" height="12" rx="2" className="fill-white/10" />
          <text x="98" y="10" className="text-xs fill-slate-400">Expected</text>
        </g>

        {/* Grid lines */}
        {[0, 0.5, 1].map(ratio => (
          <line
            key={ratio}
            x1={padding.left} y1={padding.top + innerHeight * ratio}
            x2={width - padding.right} y2={padding.top + innerHeight * ratio}
            className="stroke-white/10 stroke-1"
          />
        ))}

        {/* Bars */}
        {[1, 2, 3, 4, 5, 6].map((num, i) => {
          const groupCenter = padding.left + i * groupWidth + groupWidth / 2;
          
          const uVal = Number(userFreq[num]) || 0;
          const sVal = Number(simFreq[num]) || 0;

          const uHeight = (uVal / maxFreq) * innerHeight;
          const uY = padding.top + innerHeight - uHeight;
          
          const sHeight = (sVal / maxFreq) * innerHeight;
          const sY = padding.top + innerHeight - sHeight;

          return (
            <g key={num}>
              {/* Simulation Bar */}
              <rect
                x={groupCenter + 2}
                y={sY}
                width={barWidth}
                height={sHeight}
                rx="3"
                className="fill-white/10"
              />
              
              {/* User Bar */}
              <rect
                x={groupCenter - barWidth - 2}
                y={uY}
                width={barWidth}
                height={uHeight}
                rx="3"
                className="fill-purple-500"
              />

              {/* X Axis Label */}
              <text
                x={groupCenter}
                y={height - 15}
                textAnchor="middle"
                className="text-sm font-semibold fill-slate-400"
              >
                Face {num}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface RunLengthChartProps {
  userRuns: Record<string, number>;
  expectedRuns: Record<string, number>;
}

export const RunLengthChart: React.FC<RunLengthChartProps> = ({ userRuns, expectedRuns }) => {
  const width = 800;
  const height = 270;
  const padding = { top: 45, right: 30, bottom: 45, left: 30 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  // Capping visualization to max streak length of 12 so chart doesn't squish too much for huge anomalies
  const maxLen = Math.min(12, Math.max(
    ...Object.keys(userRuns).map(Number),
    ...Object.keys(expectedRuns).map(Number),
    1
  ));

  const lengths = Array.from({length: maxLen}, (_, i) => i + 1);

  const maxCount = Math.max(
    1,
    ...lengths.map(l => Number(userRuns[l]) || 0),
    ...lengths.map(l => Number(expectedRuns[l]) || 0)
  );

  const groupWidth = innerWidth / maxLen;
  const barWidth = groupWidth * 0.35;

  return (
    <div className="w-full overflow-x-auto overflow-y-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-auto">
        {/* Legend */}
        <g transform={`translate(${width - 150}, 15)`}>
          <rect x="0" y="0" width="12" height="12" rx="2" className="fill-teal-400" />
          <text x="18" y="10" className="text-xs fill-slate-300">Your Streaks</text>
          <rect x="100" y="0" width="12" height="12" rx="2" className="fill-white/10" />
          <text x="118" y="10" className="text-xs fill-slate-400">Expected</text>
        </g>

        {/* Grid lines */}
        {[0, 0.5, 1].map(ratio => (
          <line
            key={ratio}
            x1={padding.left} y1={padding.top + innerHeight * ratio}
            x2={width - padding.right} y2={padding.top + innerHeight * ratio}
            className="stroke-white/10 stroke-1"
          />
        ))}

        {/* Bars */}
        {lengths.map((len, i) => {
          const groupCenter = padding.left + i * groupWidth + groupWidth / 2;
          
          const uCount = Number(userRuns[len]) || 0;
          const uHeight = (uCount / maxCount) * innerHeight;
          const uY = padding.top + innerHeight - uHeight;
          
          const sCount = Number(expectedRuns[len]) || 0;
          const sHeight = (sCount / maxCount) * innerHeight;
          const sY = padding.top + innerHeight - sHeight;

          return (
            <g key={len}>
              {/* Expected Bar */}
              <rect
                x={groupCenter + 2}
                y={sY}
                width={barWidth}
                height={sHeight}
                rx="3"
                className="fill-white/10 transition-all duration-500"
              />
              
              {/* User Bar */}
              <rect
                x={groupCenter - barWidth - 2}
                y={uY}
                width={barWidth}
                height={uHeight}
                rx="3"
                className="fill-teal-400 drop-shadow-[0_0_5px_rgba(45,212,191,0.5)] transition-all duration-500"
              />

              {/* X Axis Label */}
              <text
                x={groupCenter}
                y={height - 15}
                textAnchor="middle"
                className="text-sm font-semibold fill-slate-400"
              >
                Len {len}{len === 12 ? '+' : ''}
              </text>
              
              {/* Tooltip counts (static on top of user bar if > 0) */}
              {uCount > 0 && (
                <text
                  x={groupCenter - barWidth/2 - 2}
                  y={uY - 8}
                  textAnchor="middle"
                  className="text-[10px] font-bold fill-teal-300"
                >
                  {uCount}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface RunningMeanChartProps {
  data: number[];
  mode: GameMode;
}

export const RunningMeanChart: React.FC<RunningMeanChartProps> = ({ data, mode }) => {
  const width = 800;
  const height = 270;
  const padding = { top: 40, right: 40, bottom: 45, left: 50 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;

  const n = data.length;
  const isCoin = mode === 'coin';
  const expected = isCoin ? 0.5 : 3.5;
  
  // Constrain Y bounds so the funnel is dynamically visible
  const allVals = data.filter(d => !isNaN(d));
  const minVal = Math.min(...allVals);
  const maxVal = Math.max(...allVals);
  
  const maxDeviation = Math.max(expected - minVal, maxVal - expected, isCoin ? 0.15 : 0.8);
  const yMin = Math.max(isCoin ? 0 : 1, expected - maxDeviation * 1.3);
  const yMax = Math.min(isCoin ? 1 : 6, expected + maxDeviation * 1.3);

  const xScale = (i: number) => padding.left + (i / Math.max(1, n - 1)) * innerWidth;
  const yScale = (val: number) => padding.top + innerHeight - ((val - yMin) / (yMax - yMin)) * innerHeight;

  // Calculate the 95% CI funnel points
  // Standard Error for Coins: sqrt(p(1-p)/n), for Dice: sqrt(variance/n) (variance of discrete uniform 1-6 is 35/12 approx 2.916)
  const funnelPointsUpper = [];
  const funnelPointsLower = [];
  const outlierPoints = [];
  for (let i = 2; i < n; i++) {
    const standardError = isCoin ? Math.sqrt(0.25 / (i + 1)) : Math.sqrt(2.9166 / (i + 1));
    const margin = 1.96 * standardError;
    funnelPointsUpper.push({ x: xScale(i), y: yScale(expected + margin) });
    funnelPointsLower.push({ x: xScale(i), y: yScale(expected - margin) });
    
    if (data[i] > expected + margin || data[i] < expected - margin) {
      outlierPoints.push({ x: xScale(i), y: yScale(data[i]) });
    }
  }

  // Create Path string for User Line
  let userPath = `M ${xScale(0)} ${yScale(data[0])}`;
  for (let i = 1; i < n; i++) {
    userPath += ` L ${xScale(i)} ${yScale(data[i])}`;
  }

  // Create Path string for Funnel Shading
  let funnelPath = '';
  if (funnelPointsUpper.length > 0) {
    funnelPath = `M ${funnelPointsUpper[0].x} ${funnelPointsUpper[0].y}`;
    for (let i = 1; i < funnelPointsUpper.length; i++) {
      funnelPath += ` L ${funnelPointsUpper[i].x} ${funnelPointsUpper[i].y}`;
    }
    for (let i = funnelPointsLower.length - 1; i >= 0; i--) {
      funnelPath += ` L ${funnelPointsLower[i].x} ${funnelPointsLower[i].y}`;
    }
    funnelPath += ' Z';
  }

  return (
    <div className="w-full overflow-x-auto overflow-y-hidden">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full min-w-[600px] h-auto text-slate-200">
        {/* Legend */}
        <g transform={`translate(${width - 270}, 15)`}>
          <line x1="0" y1="5" x2="15" y2="5" className="stroke-indigo-400 stroke-[3px]" />
          <text x="22" y="9" className="text-xs fill-slate-300">Your Average</text>
          
          <rect x="110" y="0" width="15" height="10" className="fill-purple-900/20" />
          <line x1="110" y1="0" x2="125" y2="0" strokeDasharray="2,2" className="stroke-purple-500/30 stroke-1" />
          <line x1="110" y1="10" x2="125" y2="10" strokeDasharray="2,2" className="stroke-purple-500/30 stroke-1" />
          <text x="132" y="9" className="text-xs fill-slate-400">95% Expected Range</text>
        </g>

        {/* Y Axis bounds */}
        <text x={padding.left - 10} y={padding.top + 5} textAnchor="end" className="text-[10px] fill-slate-500">
          {yMax.toFixed(2)}
        </text>
        <text x={padding.left - 10} y={padding.top + innerHeight} textAnchor="end" className="text-[10px] fill-slate-500">
          {yMin.toFixed(2)}
        </text>
        <text x={padding.left - 10} y={yScale(expected) + 4} textAnchor="end" className="text-[10px] font-bold fill-slate-400">
          {expected.toFixed(1)}
        </text>

        {/* Expected Center Line */}
        <line
          x1={padding.left} y1={yScale(expected)}
          x2={width - padding.right} y2={yScale(expected)}
          className="stroke-white/20 stroke-1"
        />

        {/* Funnel Area */}
        {funnelPath && (
          <path d={funnelPath} className="fill-purple-900/20 stroke-purple-500/30 stroke-1" strokeDasharray="4,4" />
        )}

        {/* User Path */}
        <path 
          d={userPath} 
          className="fill-none stroke-indigo-400 stroke-[2px] drop-shadow-[0_0_5px_rgba(129,140,248,0.5)]" 
          strokeLinejoin="round" 
          strokeLinecap="round" 
        />
        
        {/* Outlier Dots */}
        {outlierPoints.map((pt, idx) => (
          <circle key={idx} cx={pt.x} cy={pt.y} r="2.5" className="fill-rose-500 drop-shadow-[0_0_5px_rgba(244,63,94,0.8)]" />
        ))}

        {/* X Axis label (Start and End) */}
        <text x={padding.left} y={height - 15} textAnchor="start" className="text-xs fill-slate-500">Start (Index 0)</text>
        <text x={width - padding.right} y={height - 15} textAnchor="end" className="text-xs fill-slate-500">End (Index {n})</text>
      </svg>
    </div>
  );
};
