import React, { useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Settings,
  Dices,
  Coins,
  BarChart2,
  RefreshCw,
  AlertCircle,
  Trash2,
  Shuffle,
  Delete,
} from 'lucide-react';
import { GameMode } from '../types';
import { parseInput } from '../lib/analyzer';

interface SequenceInputStudioProps {
  mode: GameMode;
  onModeChange: (mode: GameMode) => void;
  inputString: string;
  onInputChange: (val: string, fromRng?: boolean) => void;
  simRuns: number;
  onSimRunsChange: (runs: number) => void;
  isAnalyzing: boolean;
  onAnalyze: () => void;
  onGenerateTrueRng: () => void;
  wasTrueRng: boolean;
  liveTimingCount: number;
  error: string;
}

const SIM_PRESETS = [1000, 2500, 5000, 10000];

export const SequenceInputStudio: React.FC<SequenceInputStudioProps> = ({
  mode,
  onModeChange,
  inputString,
  onInputChange,
  simRuns,
  onSimRunsChange,
  isAnalyzing,
  onAnalyze,
  onGenerateTrueRng,
  wasTrueRng,
  liveTimingCount,
  error,
}) => {
  const parsed = useMemo(() => parseInput(inputString, mode), [inputString, mode]);
  const validCount = parsed.sequence.length;
  const minRequired = 15;
  const recommendedTarget = 50;
  const progressPct = Math.min(100, Math.round((validCount / recommendedTarget) * 100));

  const canAnalyze =
    !isAnalyzing &&
    validCount >= minRequired &&
    (mode === 'dice' || parsed.labels[1] !== '?');

  const appendSymbol = (sym: string) => {
    onInputChange(inputString + sym, false);
  };

  const handleBackspace = () => {
    if (inputString.length > 0) {
      onInputChange(inputString.slice(0, -1), false);
    }
  };

  const quickButtons = mode === 'coin' ? ['H', 'T'] : ['1', '2', '3', '4', '5', '6'];

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ delay: 0.15 }}
      className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
    >
      {/* Left Column: Game Controls */}
      <div className="lg:col-span-4 space-y-6 bg-slate-900/45 backdrop-blur-md p-6 md:p-7 rounded-3xl border border-white/10 flex flex-col relative overflow-hidden">
        <div
          className="absolute top-0 right-0 w-36 h-36 bg-purple-500/10 rounded-full blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Mode Selector */}
        <div>
          <label className="block text-sm font-medium text-slate-200 font-display mb-2.5">
            Challenge Mode
          </label>
          <div className="flex bg-slate-950/70 p-1 rounded-xl border border-white/8">
            <button
              type="button"
              onClick={() => onModeChange('coin')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                mode === 'coin'
                  ? 'bg-purple-600/30 text-purple-100 border border-purple-400/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Coins className="w-4 h-4 shrink-0" />
              <span>Coin Flip</span>
            </button>
            <button
              type="button"
              onClick={() => onModeChange('dice')}
              className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-sm font-semibold transition-all whitespace-nowrap ${
                mode === 'dice'
                  ? 'bg-purple-600/30 text-purple-100 border border-purple-400/30 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Dices className="w-4 h-4 shrink-0" />
              <span>6-Sided Die</span>
            </button>
          </div>
        </div>

        {/* Monte Carlo Simulation Runs */}
        <div>
          <div className="flex items-center justify-between mb-2.5">
            <label
              htmlFor="sim-runs-input"
              className="text-sm font-medium text-slate-200 font-display"
            >
              Monte Carlo Runs
            </label>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {simRuns.toLocaleString()} trials
            </span>
          </div>
          <div className="grid grid-cols-4 gap-1.5 mb-2.5">
            {SIM_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onSimRunsChange(preset)}
                className={`py-1.5 rounded-lg text-xs font-mono transition-colors border tabular-nums ${
                  simRuns === preset
                    ? 'bg-indigo-500/25 text-indigo-200 border-indigo-400/35'
                    : 'bg-slate-950/60 text-slate-400 border-white/8 hover:text-slate-200'
                }`}
              >
                {preset >= 1000 ? `${preset / 1000}k` : preset}
              </button>
            ))}
          </div>
          <div className="relative group">
            <Settings className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-purple-400 transition-colors" />
            <input
              id="sim-runs-input"
              type="number"
              min="100"
              max="10000"
              step="100"
              value={simRuns}
              onChange={(e) =>
                onSimRunsChange(
                  Math.min(10000, Math.max(100, parseInt(e.target.value, 10) || 1000))
                )
              }
              className="w-full pl-10 pr-4 py-2.5 bg-slate-950/60 border border-white/10 rounded-xl focus:ring-2 focus:ring-purple-500/40 focus:border-purple-400/50 outline-none transition-all font-mono text-sm text-slate-200 tabular-nums"
            />
          </div>
          <p className="text-xs text-slate-500 mt-2 leading-relaxed">
            Simulates fair random sequences of your exact length to compute empirical percentiles.
          </p>
        </div>

        {/* Actions */}
        <div className="mt-auto pt-4 space-y-2.5">
          <button
            type="button"
            onClick={onAnalyze}
            disabled={!canAnalyze}
            className="w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white py-3.5 px-5 rounded-xl font-semibold transition-all shadow-[0_0_24px_rgba(147,51,234,0.18)] hover:shadow-[0_0_28px_rgba(147,51,234,0.32)] active:scale-[0.99] border border-white/10 whitespace-nowrap"
          >
            {isAnalyzing ? (
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 1, ease: 'linear' }}
              >
                <RefreshCw className="w-4 h-4" />
              </motion.div>
            ) : (
              <BarChart2 className="w-4 h-4" />
            )}
            <span>{isAnalyzing ? 'Analyzing Sequence...' : 'Test Against Mr. Random'}</span>
          </button>

          <button
            type="button"
            onClick={onGenerateTrueRng}
            disabled={isAnalyzing}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-medium text-slate-300 bg-slate-950/60 hover:bg-slate-800/70 border border-white/10 transition-colors whitespace-nowrap"
          >
            <Shuffle className="w-3.5 h-3.5 text-teal-400" />
            <span>Compare with True Crypto RNG (60 entries)</span>
          </button>
        </div>

        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              className="p-3.5 bg-rose-950/45 text-rose-200 text-xs rounded-xl border border-rose-500/30 flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
              <p className="leading-relaxed">{error}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Right Column: Interactive Sequence Studio */}
      <div className="lg:col-span-8 flex flex-col group relative">
        <div
          className="absolute -inset-0.5 bg-gradient-to-r from-purple-500/20 to-teal-500/15 rounded-[1.75rem] blur-lg opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 pointer-events-none"
          aria-hidden="true"
        />
        <div className="flex-1 bg-slate-900/45 backdrop-blur-md p-6 md:p-7 rounded-3xl border border-white/10 flex flex-col focus-within:border-purple-400/45 transition-colors relative">
          {/* Top Metadata Bar (Clean unboxed typography, zero pills) */}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <label
              htmlFor="sequence-textarea"
              className="text-sm font-medium font-display text-slate-200"
            >
              Your Sequence
            </label>

            <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
              <span className={validCount >= minRequired ? 'text-teal-300' : 'text-amber-300'}>
                {validCount} valid
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span className="text-slate-400">
                {validCount < minRequired
                  ? `${minRequired - validCount} more to run`
                  : validCount < recommendedTarget
                    ? `${recommendedTarget}+ ideal`
                    : 'Strong statistical power'}
              </span>
              {mode === 'coin' && validCount > 0 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-400">
                    Symbols: <strong className="text-slate-200">{parsed.labels[0]}</strong> /{' '}
                    <strong className="text-slate-200">{parsed.labels[1]}</strong>
                  </span>
                </>
              )}
              {wasTrueRng && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-teal-300">True RNG sample</span>
                </>
              )}
              {!wasTrueRng && liveTimingCount >= 2 && (
                <>
                  <span className="text-slate-600" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-purple-300/90">
                    Timing: {liveTimingCount} live taps
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Subtle Statistical Power Progress Bar */}
          <div className="w-full h-1 bg-slate-950/80 rounded-full overflow-hidden mb-4">
            <div
              className={`h-full transition-all duration-200 ${
                validCount >= recommendedTarget
                  ? 'bg-gradient-to-r from-indigo-400 to-teal-400'
                  : validCount >= minRequired
                    ? 'bg-purple-400'
                    : 'bg-amber-400/80'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Textarea */}
          <textarea
            id="sequence-textarea"
            value={inputString}
            onChange={(e) => onInputChange(e.target.value, false)}
            placeholder={
              mode === 'coin'
                ? 'Type or tap H and T (or any two characters like 0 and 1). Aim for 50+ flips without overthinking...'
                : 'Type or tap numbers 1 through 6. Aim for 50+ rolls and try to mimic a fair physical die...'
            }
            className="flex-1 w-full min-h-[185px] p-4 bg-slate-950/60 border border-white/6 rounded-2xl focus:ring-1 focus:ring-purple-400/45 focus:bg-slate-950/80 outline-none transition-all font-mono text-slate-100 resize-none text-base md:text-lg leading-relaxed tracking-wider placeholder:text-slate-600 placeholder:tracking-normal placeholder:font-sans placeholder:text-sm"
            spellCheck={false}
          />

          {/* Interactive Quick-Tap Pad & Clear Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-500 mr-1 hidden sm:inline">Quick tap:</span>
              {quickButtons.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => appendSymbol(sym)}
                  className="min-w-[42px] h-10 px-3.5 rounded-xl bg-slate-950/80 hover:bg-purple-500/20 active:scale-95 border border-white/10 hover:border-purple-400/40 text-sm font-mono font-bold text-slate-100 transition-all"
                >
                  {sym}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleBackspace}
                disabled={inputString.length === 0}
                title="Remove last character"
                className="h-10 px-3 rounded-xl bg-slate-950/60 hover:bg-slate-800/80 disabled:opacity-35 border border-white/8 text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Delete className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                type="button"
                onClick={() => onInputChange('', false)}
                disabled={inputString.length === 0}
                title="Clear sequence"
                className="h-10 px-3 rounded-xl bg-slate-950/60 hover:bg-rose-950/50 hover:text-rose-200 hover:border-rose-500/30 disabled:opacity-35 border border-white/8 text-xs font-medium text-slate-300 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear</span>
              </button>
            </div>
          </div>

          {parsed.droppedCount > 0 && (
            <p className="mt-2.5 text-xs text-amber-300/80 font-mono">
              Note: {parsed.droppedCount} unrecognized character{parsed.droppedCount > 1 ? 's' : ''}{' '}
              will be ignored during analysis.
            </p>
          )}
        </div>
      </div>
    </motion.div>
  );
};
