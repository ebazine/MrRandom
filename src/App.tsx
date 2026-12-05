import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Trophy,
  RotateCcw,
} from 'lucide-react';
import {
  GameMode,
  AnalysisResults,
  RoundHistoryEntry,
  KeystrokeSample,
} from './types';
import {
  parseInput,
  calculateStats,
  runSimulations,
  analyzeData,
  generateTrueRandomSequence,
} from './lib/analyzer';
import { MrRandomLogo } from './components/MrRandomLogo';
import { SequenceInputStudio } from './components/SequenceInputStudio';
import { StatCard } from './components/StatCard';
import { TestInfoPopover } from './components/TestInfoPopover';
import {
  HistogramChart,
  OutcomeDistributionChart,
  RunLengthChart,
  RunningMeanChart,
} from './components/Charts';
import {
  RandomnessRadarChart,
  SequenceRibbon,
  TransitionMatrixChart,
  AutocorrelationChart,
  RunLengthTrendChart,
} from './components/ForensicVisuals';
import {
  MindReaderChart,
  LocalBalanceChart,
  GapCoverageChart,
  SerialPatternChart,
  SpectralChart,
  DiceStepAndEdgeChart,
  KeystrokeTimingChart,
} from './components/ExtendedVisuals';

type ForensicTab = 'all' | 'predictability' | 'local' | 'patterns' | 'core';

export default function App() {
  const [mode, setMode] = useState<GameMode>('coin');
  const [inputString, setInputString] = useState('');
  const [simRuns, setSimRuns] = useState(1000);
  const [results, setResults] = useState<AnalysisResults | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [wasTrueRng, setWasTrueRng] = useState(false);
  const [error, setError] = useState('');
  const [history, setHistory] = useState<RoundHistoryEntry[]>([]);
  const [activeTab, setActiveTab] = useState<ForensicTab>('all');
  const [liveTimingCount, setLiveTimingCount] = useState(0);

  const resultsRef = useRef<HTMLDivElement | null>(null);
  const keystrokeLogRef = useRef<{ time: number; char: string }[]>([]);

  const resetTiming = () => {
    keystrokeLogRef.current = [];
    setLiveTimingCount(0);
  };

  const handleModeChange = (nextMode: GameMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setInputString('');
    setResults(null);
    setWasTrueRng(false);
    setError('');
    resetTiming();
  };

  const handleInputChange = (val: string, fromRng = false) => {
    const prev = inputString;
    if (fromRng || val === '') {
      resetTiming();
    } else if (val.length === prev.length + 1 && val.startsWith(prev)) {
      const added = val[val.length - 1];
      if (!/\s/.test(added)) {
        keystrokeLogRef.current.push({ time: performance.now(), char: added.toUpperCase() });
        setLiveTimingCount(keystrokeLogRef.current.length);
      }
    } else if (val.length === prev.length - 1 && prev.startsWith(val)) {
      const removed = prev[prev.length - 1];
      if (!/\s/.test(removed) && keystrokeLogRef.current.length > 0) {
        keystrokeLogRef.current.pop();
        setLiveTimingCount(keystrokeLogRef.current.length);
      }
    } else {
      // Pasted block or mid-string edit: discard timing so behavioral data stays authentic
      resetTiming();
    }

    setInputString(val);
    setWasTrueRng(fromRng);
    if (error) setError('');
  };

  const buildKeystrokeSamples = (activeMode: GameMode, labels: string[]): KeystrokeSample[] => {
    const raw = keystrokeLogRef.current.filter((entry) =>
      activeMode === 'dice'
        ? entry.char >= '1' && entry.char <= '6'
        : labels.includes(entry.char)
    );
    const samples: KeystrokeSample[] = [];
    let streak = 1;
    for (let i = 1; i < raw.length; i++) {
      const isRepeat = raw[i].char === raw[i - 1].char;
      samples.push({
        step: i + 1,
        ms: raw[i].time - raw[i - 1].time,
        isRepeat,
        streakBefore: streak,
        symbol: raw[i].char,
      });
      streak = isRepeat ? streak + 1 : 1;
    }
    return samples;
  };

  const runAnalysisForInput = (
    rawInput: string,
    activeMode: GameMode,
    isRngSample: boolean,
    useLiveTiming: boolean
  ) => {
    setError('');
    setResults(null);
    setIsAnalyzing(true);

    setTimeout(() => {
      try {
        const parsed = parseInput(rawInput, activeMode);
        if (parsed.sequence.length < 15) {
          throw new Error(
            'Enter at least 15 valid entries (50+ recommended) so the statistical tests have enough power.'
          );
        }
        if (activeMode === 'coin' && parsed.labels[1] === '?') {
          throw new Error('Coin mode needs at least two different characters (such as H and T).');
        }

        const keystrokeSamples = useLiveTiming
          ? buildKeystrokeSamples(activeMode, parsed.labels)
          : [];
        const userStats = calculateStats(parsed.sequence, activeMode, parsed.labels);
        const simSamples = runSimulations(parsed.sequence.length, simRuns, activeMode);
        const analysis = analyzeData(userStats, simSamples, activeMode, keystrokeSamples);

        setResults(analysis);

        const entry: RoundHistoryEntry = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timestamp: Date.now(),
          mode: activeMode,
          length: parsed.sequence.length,
          overallScore: analysis.overallScore,
          classification: analysis.classification,
          sequencePreview: rawInput.replace(/\s+/g, '').slice(0, 14),
          wasTrueRng: isRngSample,
        };
        setHistory((prev) => [entry, ...prev].slice(0, 6));

        setTimeout(() => {
          resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'An error occurred during analysis.';
        setError(message);
      } finally {
        setIsAnalyzing(false);
      }
    }, 1250);
  };

  const handleAnalyze = () => {
    runAnalysisForInput(inputString, mode, wasTrueRng, !wasTrueRng);
  };

  const handleGenerateTrueRng = () => {
    const generated = generateTrueRandomSequence(mode, 60);
    resetTiming();
    setInputString(generated);
    setWasTrueRng(true);
    runAnalysisForInput(generated, mode, true, false);
  };

  const bestHumanScore = history
    .filter((h) => !h.wasTrueRng)
    .reduce<number | null>((best, item) => (best === null || item.overallScore > best ? item.overallScore : best), null);

  const getClassificationVisual = (cls: AnalysisResults['classification']) => {
    if (cls === 'Likely True Random') {
      return {
        container: 'bg-emerald-950/25 border-emerald-500/30',
        label: 'text-emerald-300',
        score: 'text-emerald-300',
        Icon: CheckCircle2,
      };
    }
    if (cls === 'Borderline / Subtle Bias') {
      return {
        container: 'bg-amber-950/25 border-amber-500/30',
        label: 'text-amber-300',
        score: 'text-amber-300',
        Icon: AlertTriangle,
      };
    }
    return {
      container: 'bg-rose-950/25 border-rose-500/30',
      label: 'text-rose-300',
      score: 'text-rose-300',
      Icon: ShieldAlert,
    };
  };

  const getPercentileTone = (pct: number): 'normal' | 'caution' | 'bias' => {
    if (pct <= 7 || pct >= 93) return 'bias';
    if (pct <= 15 || pct >= 85) return 'caution';
    return 'normal';
  };

  return (
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/45 via-slate-950 to-black text-slate-300 px-5 py-10 md:px-10 md:py-14 font-sans selection:bg-purple-500/30">
      <div className="max-w-6xl mx-auto space-y-10">
        {/* Hero Brand Header */}
        <header className="flex flex-col items-center justify-center text-center gap-4 pb-2">
          <motion.div
            initial={{ scale: 0.88, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <MrRandomLogo size="lg" />
          </motion.div>

          <div className="space-y-3">
            <motion.h1
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.06, duration: 0.4 }}
              className="text-4xl sm:text-5xl md:text-6xl font-display font-semibold tracking-tight text-slate-100 text-balance"
            >
              Mr. Random
            </motion.h1>
            <motion.p
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.12, duration: 0.4 }}
              className="text-slate-400 text-base md:text-lg max-w-xl mx-auto leading-relaxed text-balance"
            >
              Think you can impersonate pure chance? Enter a sequence of flips or rolls and see if you can outsmart a Monte Carlo forensics suite.
            </motion.p>
          </div>

          {/* Quiet Session Scoreboard Strip (appears once player completes a round) */}
          {history.length > 0 && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-2 text-xs font-mono text-slate-400 tabular-nums"
            >
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Trophy className="w-3.5 h-3.5 text-purple-400" />
                Best Human Score:{' '}
                <strong className="text-teal-300">
                  {bestHumanScore !== null ? `${bestHumanScore}/100` : '—'}
                </strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>
                Rounds Played: <strong className="text-slate-200">{history.length}</strong>
              </span>
              <span className="text-slate-600" aria-hidden="true">
                ·
              </span>
              <span>
                Last:{' '}
                <strong className="text-slate-200">
                  {history[0].overallScore}/100 ({history[0].wasTrueRng ? 'RNG' : history[0].mode})
                </strong>
              </span>
            </motion.div>
          )}
        </header>

        {/* Interactive Input Studio */}
        <SequenceInputStudio
          mode={mode}
          onModeChange={handleModeChange}
          inputString={inputString}
          onInputChange={handleInputChange}
          simRuns={simRuns}
          onSimRunsChange={setSimRuns}
          isAnalyzing={isAnalyzing}
          onAnalyze={handleAnalyze}
          onGenerateTrueRng={handleGenerateTrueRng}
          wasTrueRng={wasTrueRng}
          liveTimingCount={liveTimingCount}
          error={error}
        />

        {/* Results / Analysis Stage */}
        <div ref={resultsRef}>
          <AnimatePresence mode="wait">
            {isAnalyzing && (
              <motion.div
                key="analyzing-state"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.02 }}
                transition={{ duration: 0.35 }}
                className="flex flex-col items-center justify-center py-24 space-y-8"
              >
                <div className="relative flex items-center justify-center w-44 h-44">
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 4.5, repeat: Infinity, ease: 'linear' }}
                    className="w-44 h-44 rounded-full border border-purple-500/20 border-t-purple-400 absolute"
                  />
                  <motion.div
                    animate={{ rotate: -360 }}
                    transition={{ duration: 3.2, repeat: Infinity, ease: 'linear' }}
                    className="w-36 h-36 rounded-full border border-indigo-500/20 border-b-indigo-400 absolute"
                  />
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 5.5, repeat: Infinity, ease: 'linear' }}
                    className="w-28 h-28 rounded-full border border-teal-500/20 border-r-teal-400 absolute"
                  />
                  <MrRandomLogo size="md" animated />
                </div>

                <div className="flex flex-col items-center gap-2.5 text-center">
                  <h2 className="text-xl font-display font-medium text-purple-100">
                    Mr. Random is inspecting your sequence
                  </h2>
                  <div className="flex flex-wrap items-center justify-center gap-3 font-mono text-xs text-indigo-300/80">
                    <motion.span
                      animate={{ opacity: [0.35, 1, 0.35] }}
                      transition={{ duration: 1.4, repeat: Infinity, delay: 0 }}
                    >
                      Running {simRuns.toLocaleString()} Monte Carlo trials
                    </motion.span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <motion.span
                      animate={{ opacity: [0.35, 1, 0.35] }}
                      transition={{ duration: 1.4, repeat: Infinity, delay: 0.35 }}
                    >
                      Checking Markov transitions
                    </motion.span>
                    <span className="text-slate-600" aria-hidden="true">
                      ·
                    </span>
                    <motion.span
                      animate={{ opacity: [0.35, 1, 0.35] }}
                      transition={{ duration: 1.4, repeat: Infinity, delay: 0.7 }}
                    >
                      Measuring autocorrelation
                    </motion.span>
                  </div>
                </div>
              </motion.div>
            )}

            {!isAnalyzing && results && (
              <motion.div
                key="results-state"
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 12 }}
                transition={{ duration: 0.4 }}
                className="space-y-10 pb-16 pt-4"
              >
                {/* Section Divider */}
                <div className="flex items-center gap-5">
                  <div className="h-px bg-gradient-to-r from-transparent via-purple-500/40 to-purple-500/40 flex-1" />
                  <span className="text-xs font-display tracking-widest text-purple-200/80">
                    Forensic Dossier · {results.user.length} Entries ·{' '}
                    {results.simRuns.toLocaleString()} Simulations
                  </span>
                  <div className="h-px bg-gradient-to-l from-transparent via-purple-500/40 to-purple-500/40 flex-1" />
                </div>

                {/* Primary Verdict + 5-Axis Radar Profile */}
                {(() => {
                  const visual = getClassificationVisual(results.classification);
                  const VerdictIcon = visual.Icon;
                  return (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      {/* Verdict & Detected Tells */}
                      <div
                        className={`lg:col-span-7 p-7 md:p-9 rounded-3xl border backdrop-blur-md flex flex-col justify-between gap-6 ${visual.container}`}
                      >
                        <div className="space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-4">
                            <div className={`inline-flex items-center gap-2 text-sm font-semibold ${visual.label}`}>
                              <VerdictIcon className="w-4 h-4 shrink-0" />
                              <span>{results.classification}</span>
                              {wasTrueRng && (
                                <span className="text-slate-400 font-mono text-xs font-normal">
                                  · True Crypto RNG Sample
                                </span>
                              )}
                            </div>

                            <div className="text-right">
                              <div className="text-[11px] font-mono text-slate-400">
                                Randomness Plausibility
                              </div>
                              <div className={`text-3xl font-mono font-bold tabular-nums ${visual.score}`}>
                                {results.overallScore}
                                <span className="text-base font-normal text-slate-400">/100</span>
                              </div>
                            </div>
                          </div>

                          <p className="text-xl md:text-2xl font-display font-medium leading-snug text-slate-100 text-balance">
                            {results.verdict}
                          </p>
                        </div>

                        {/* Forensic Tells List */}
                        <div className="space-y-3 pt-4 border-t border-white/10">
                          <h3 className="text-xs font-medium text-slate-400">
                            Key Statistical Findings
                          </h3>
                          <div className="space-y-2.5">
                            {results.tells.map((tell) => {
                              const iconColor =
                                tell.severity === 'bias'
                                  ? 'text-rose-400'
                                  : tell.severity === 'caution'
                                    ? 'text-amber-300'
                                    : 'text-emerald-400';
                              const TellIcon =
                                tell.severity === 'bias'
                                  ? ShieldAlert
                                  : tell.severity === 'caution'
                                    ? AlertTriangle
                                    : CheckCircle2;

                              return (
                                <div key={tell.id} className="flex items-start gap-3">
                                  <TellIcon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} />
                                  <div className="space-y-0.5">
                                    <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                                      <span className="font-semibold text-slate-100">
                                        {tell.title}
                                      </span>
                                      <span className="text-xs font-mono text-slate-400 tabular-nums">
                                        {tell.metricTag}
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-400 leading-relaxed">
                                      {tell.detail}
                                    </p>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </div>

                      {/* 5-Axis Radar Profile */}
                      <div className="lg:col-span-5 bg-slate-900/45 backdrop-blur-md p-7 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div>
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1 flex items-center gap-2 flex-wrap">
                            <span>Randomness Fingerprint</span>
                            <TestInfoPopover testKey="radarFingerprint" />
                          </h3>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            Five independent plausibility axes calibrated against your{' '}
                            {results.simRuns.toLocaleString()} Monte Carlo simulations.
                          </p>
                        </div>
                        <div className="my-auto pt-3">
                          <RandomnessRadarChart dimensions={results.radarDimensions} />
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Forensic Suite Category Filter Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <div
                    className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-900/70 rounded-2xl border border-white/10"
                    role="tablist"
                    aria-label="Forensic test categories"
                  >
                    {(
                      [
                        { id: 'all', label: 'All Forensics' },
                        { id: 'predictability', label: 'Predictability & Timing' },
                        { id: 'local', label: 'Local & Gaps' },
                        { id: 'patterns', label: 'Patterns & Spectrum' },
                        { id: 'core', label: 'Core & Distributions' },
                      ] as { id: ForensicTab; label: string }[]
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === tab.id}
                        onClick={() => setActiveTab(tab.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                          activeTab === tab.id
                            ? 'bg-purple-600/35 text-purple-100 border border-purple-400/35 shadow-sm'
                            : 'text-slate-400 hover:text-slate-200 border border-transparent'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <p className="text-xs text-slate-500">
                    Hover or click any (i) icon to explore each test, its human bias, and its impact on decision making.
                  </p>
                </div>

                {/* 6 Core Statistical Metric Cards */}
                {(activeTab === 'all' || activeTab === 'core') && (
                <section className="space-y-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-xl font-display font-medium text-slate-100">
                      Core Statistical Metrics
                    </h2>
                    <p className="text-xs text-slate-400">
                      Primary independence, fairness, and compressibility indicators.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                    {/* 1. Lag-1 Autocorrelation */}
                    <StatCard
                      title="Lag-1 Autocorrelation"
                      description="Detects Gambler's Fallacy and repeat avoidance."
                      testKey="lag1Autocorr"
                      formulaHint={`Repeat rate: ${(results.user.repeatRate * 100).toFixed(1)}% vs ${(results.user.expectedRepeatRate * 100).toFixed(1)}% expected`}
                      value={`${results.user.lag1Autocorr >= 0 ? '+' : ''}${results.user.lag1Autocorr.toFixed(3)}`}
                      expected={results.simulations.averages.lag1Autocorr}
                      statusLabel={`Repeat rate ${(results.user.repeatRate * 100).toFixed(0)}% · ${results.percentiles.lag1Autocorr}th %ile`}
                      statusTone={getPercentileTone(results.percentiles.lag1Autocorr)}
                      valueColor="text-amber-300"
                      delay={0.05}
                    />

                    {/* 2. Wald-Wolfowitz Runs Test */}
                    <StatCard
                      title="Wald-Wolfowitz Runs Z"
                      description="Tests sequential independence of streaks."
                      testKey="runsZ"
                      formulaHint={`Runs: ${results.user.runsTest.runs} vs ${results.user.runsTest.expectedRuns.toFixed(1)} expected (p = ${results.user.runsTest.pValue.toFixed(3)})`}
                      value={`${results.user.runsTest.zScore >= 0 ? '+' : ''}${results.user.runsTest.zScore.toFixed(2)}`}
                      expected="0.00"
                      statusLabel={`p = ${results.user.runsTest.pValue.toFixed(3)} · ${
                        results.user.runsTest.pValue < 0.05
                          ? 'Significant anomaly'
                          : 'Consistent with chance'
                      }`}
                      statusTone={
                        results.user.runsTest.pValue < 0.05
                          ? 'bias'
                          : results.user.runsTest.pValue < 0.15
                            ? 'caution'
                            : 'normal'
                      }
                      valueColor="text-indigo-300"
                      delay={0.1}
                    />

                    {/* 3. Chi-Square Fairness */}
                    <StatCard
                      title="Chi-Square Goodness of Fit"
                      description="Flags skewed favorites or uncanny over-balancing."
                      testKey="chiSquare"
                      formulaHint={`df = ${results.user.chiSquare.df} · p-value = ${results.user.chiSquare.pValue.toFixed(3)}`}
                      value={results.user.chiSquare.stat.toFixed(2)}
                      expected={results.simulations.averages.chiSquareStat}
                      statusLabel={`p = ${results.user.chiSquare.pValue.toFixed(3)} · ${
                        results.user.chiSquare.pValue < 0.05
                          ? 'Skewed balance'
                          : results.user.length >= 24 && results.user.chiSquare.pValue > 0.94
                            ? 'Suspiciously even'
                            : 'Natural wobble'
                      }`}
                      statusTone={
                        results.user.chiSquare.pValue < 0.05
                          ? 'bias'
                          : results.user.length >= 24 && results.user.chiSquare.pValue > 0.94
                            ? 'caution'
                            : 'normal'
                      }
                      valueColor="text-purple-300"
                      delay={0.15}
                    />

                    {/* 4. Shannon Entropy */}
                    <StatCard
                      title="Shannon Entropy"
                      description="Information density across symbol proportions."
                      testKey="shannonEntropy"
                      formulaHint={`Theoretical max: ${results.user.maxTheoreticalEntropy.toFixed(3)} bits`}
                      value={results.user.entropy.toFixed(3)}
                      expected={results.simulations.averages.entropy}
                      statusLabel={`${results.percentiles.entropy}th Monte Carlo percentile`}
                      statusTone={
                        results.percentiles.entropy < 8
                          ? 'bias'
                          : results.percentiles.entropy > 95 && results.user.length >= 24
                            ? 'caution'
                            : 'normal'
                      }
                      valueColor="text-teal-300"
                      delay={0.2}
                    />

                    {/* 5. Bigram Entropy */}
                    <StatCard
                      title="Bigram Entropy"
                      description="Measures unpredictability of consecutive pairs."
                      testKey="bigramEntropy"
                      formulaHint={`Theoretical max: ${results.user.maxTheoreticalBigramEntropy.toFixed(3)} bits`}
                      value={results.user.bigramEntropy.toFixed(3)}
                      expected={results.simulations.averages.bigramEntropy}
                      statusLabel={`${results.percentiles.bigramEntropy}th Monte Carlo percentile`}
                      statusTone={getPercentileTone(results.percentiles.bigramEntropy)}
                      valueColor="text-sky-300"
                      delay={0.25}
                    />

                    {/* 6. Lempel-Ziv Complexity */}
                    <StatCard
                      title="Lempel-Ziv Complexity"
                      description="Unique non-repeating mental sub-patterns."
                      testKey="lzComplexity"
                      formulaHint="Based on LZ76 dictionary parsing (higher = less compressible)"
                      value={results.user.lzComplexity}
                      expected={results.simulations.averages.lzComplexity}
                      statusLabel={`${results.percentiles.lz}th Monte Carlo percentile`}
                      statusTone={getPercentileTone(results.percentiles.lz)}
                      valueColor="text-rose-300"
                      delay={0.3}
                    />
                  </div>
                </section>
                )}

                {/* Forensic Sequence Tape Spotlight */}
                {(activeTab === 'all' || activeTab === 'core') && (
                <section className="bg-slate-900/45 backdrop-blur-md p-7 md:p-9 rounded-3xl border border-white/10">
                  <div className="mb-5">
                    <h3 className="text-xl font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                      <span>Sequence Forensic Tape</span>
                      <TestInfoPopover testKey="sequenceTape" />
                    </h3>
                    <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
                      Inspect your exact input stream with automated spotlights on your longest identical streak, rapid alternation chains, and most recycled mental motifs.
                    </p>
                  </div>
                  <SequenceRibbon
                    sequence={results.user.sequence}
                    labels={results.user.labels}
                    mode={results.mode}
                    maxStreakRange={results.user.maxStreakRange}
                    alternationZones={results.user.alternationZones}
                    topMotifs={results.user.topMotifs}
                  />
                </section>
                )}

                {/* ============================================================
                 * PREDICTABILITY, DRIFT & LIVE TIMING SUITE
                 * ==========================================================*/}
                {(activeTab === 'all' || activeTab === 'predictability') && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
                      <h2 className="text-xl font-display font-medium text-slate-100">
                        Predictability, Fatigue &amp; Behavioral Timing
                      </h2>
                      <p className="text-xs text-slate-400">
                        Can Mr. Random learn your habits, spot late steering, or hear hesitation?
                      </p>
                    </div>

                    {/* 1. Online Mind-Reader Predictor */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col">
                        <StatCard
                          title="Online Mind-Reader Hit Rate"
                          description="Adaptive predictor guessing your next choice from prior habits."
                          testKey="mindReader"
                          formulaHint={`Correct: ${results.extended.mindReader.correctPredictions}/${results.extended.mindReader.totalPredictions} · Z = ${results.extended.mindReader.zScore >= 0 ? '+' : ''}${results.extended.mindReader.zScore.toFixed(2)} · p = ${results.extended.mindReader.pValue.toFixed(3)}`}
                          value={`${(results.extended.mindReader.accuracy * 100).toFixed(1)}%`}
                          expected={`${(results.extended.mindReader.chanceBaseline * 100).toFixed(1)}%`}
                          statusLabel={
                            results.extended.mindReader.status === 'predictable'
                              ? `Predictable habits · p = ${results.extended.mindReader.pValue.toFixed(3)}`
                              : `Unpredictable · p = ${results.extended.mindReader.pValue.toFixed(3)}`
                          }
                          statusTone={
                            results.extended.mindReader.pValue < 0.01
                              ? 'bias'
                              : results.extended.mindReader.pValue < 0.05
                                ? 'caution'
                                : 'normal'
                          }
                          valueColor={
                            results.extended.mindReader.status === 'predictable'
                              ? 'text-rose-300'
                              : 'text-teal-300'
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Shannon&apos;s Mind-Reader Learning Curve</span>
                            <TestInfoPopover
                              testKey="mindReader"
                              titleOverride="Shannon's Mind-Reader Learning Curve"
                            />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Tracks Mr. Random&apos;s cumulative guess accuracy as it adapts to your personal reflexes. Staying inside the purple 95% envelope means you resisted prediction.
                          </p>
                        </div>
                        <MindReaderChart stats={results.extended.mindReader} />
                      </div>
                    </section>

                    {/* 2. Streak Evolution Over Time (Stationarity / Fatigue) */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col">
                        <StatCard
                          title="Streak Drift Over Time (ρ)"
                          description="Tests if runs lengthen as you progress (fatigue & late compensation)."
                          testKey="streakDrift"
                          formulaHint={`Early half avg ${results.user.runLengthTrend.earlyMean.toFixed(2)} → Late half avg ${results.user.runLengthTrend.lateMean.toFixed(2)} · p = ${results.user.runLengthTrend.pValue.toFixed(3)}`}
                          value={`${results.user.runLengthTrend.spearmanRho >= 0 ? '+' : ''}${results.user.runLengthTrend.spearmanRho.toFixed(3)}`}
                          expected={results.simulations.averages.runTrendRho}
                          statusLabel={
                            results.user.runLengthTrend.direction === 'increasing'
                              ? `Streaks lengthening · p = ${results.user.runLengthTrend.pValue.toFixed(3)}`
                              : results.user.runLengthTrend.direction === 'decreasing'
                                ? `Streaks shrinking · p = ${results.user.runLengthTrend.pValue.toFixed(3)}`
                                : `Stationary · p = ${results.user.runLengthTrend.pValue.toFixed(3)}`
                          }
                          statusTone={
                            results.user.runLengthTrend.pValue < 0.05
                              ? 'bias'
                              : results.user.runLengthTrend.pValue < 0.1
                                ? 'caution'
                                : 'normal'
                          }
                          valueColor={
                            results.user.runLengthTrend.direction === 'increasing'
                              ? 'text-amber-300'
                              : results.user.runLengthTrend.direction === 'decreasing'
                                ? 'text-rose-300'
                                : 'text-teal-300'
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Streak Evolution Over Time (Stationarity Test)</span>
                            <TestInfoPopover
                              testKey="streakDrift"
                              titleOverride="Streak Evolution Over Time"
                            />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Plots every consecutive run from start to finish. Because genuine chance has no fatigue or hindsight, streak lengths stay statistically flat across the sequence.
                          </p>
                        </div>
                        <RunLengthTrendChart
                          runs={results.user.runSequence}
                          trend={results.user.runLengthTrend}
                          labels={results.user.labels}
                          mode={results.mode}
                        />
                      </div>
                    </section>

                    {/* 3. End-Game Steering & Live Keystroke Hesitation */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col gap-6">
                        <StatCard
                          title="End-Game Balance Steering"
                          description="Checks if your final 20% pulled drift back toward an even split."
                          testKey="endGameSteering"
                          formulaHint={`Walk at 80%: ${results.extended.endGameBias.driftAtCut >= 0 ? '+' : ''}${results.extended.endGameBias.driftAtCut.toFixed(2)} → End: ${results.extended.endGameBias.driftAtEnd >= 0 ? '+' : ''}${results.extended.endGameBias.driftAtEnd.toFixed(2)}`}
                          value={`${results.extended.endGameBias.pullZ >= 0 ? '+' : ''}${results.extended.endGameBias.pullZ.toFixed(2)}`}
                          expected="0.00"
                          statusLabel={
                            results.extended.endGameBias.status === 'over-correcting'
                              ? `Closing pull detected · p = ${results.extended.endGameBias.pValue.toFixed(3)}`
                              : `Natural finish · p = ${results.extended.endGameBias.pValue.toFixed(2)}`
                          }
                          statusTone={
                            results.extended.endGameBias.status === 'over-correcting'
                              ? 'caution'
                              : 'normal'
                          }
                          valueColor={
                            results.extended.endGameBias.status === 'over-correcting'
                              ? 'text-amber-300'
                              : 'text-indigo-300'
                          }
                        />

                        <StatCard
                          title="Keystroke Repeat Hesitation"
                          description="Live timing gap before typing a repeat vs. switching."
                          testKey="keystrokeHesitation"
                          formulaHint={
                            results.extended.keystrokeTiming.available
                              ? `Repeat ${Math.round(results.extended.keystrokeTiming.repeatAvgMs)}ms vs Switch ${Math.round(results.extended.keystrokeTiming.switchAvgMs)}ms · p = ${results.extended.keystrokeTiming.pValue.toFixed(3)}`
                              : 'Type or tap live in the input studio to measure hesitation'
                          }
                          value={
                            results.extended.keystrokeTiming.available
                              ? `${results.extended.keystrokeTiming.diffMs >= 0 ? '+' : ''}${Math.round(results.extended.keystrokeTiming.diffMs)}ms`
                              : '—'
                          }
                          expected={results.extended.keystrokeTiming.available ? '0ms' : undefined}
                          statusLabel={
                            !results.extended.keystrokeTiming.available
                              ? 'Requires live typing/tapping'
                              : results.extended.keystrokeTiming.pValue < 0.08 &&
                                  results.extended.keystrokeTiming.diffMs > 25
                                ? `Slower on repeats · p = ${results.extended.keystrokeTiming.pValue.toFixed(3)}`
                                : `Steady cadence · ${results.extended.keystrokeTiming.sampleCount} intervals`
                          }
                          statusTone={
                            results.extended.keystrokeTiming.available &&
                            results.extended.keystrokeTiming.pValue < 0.08 &&
                            results.extended.keystrokeTiming.diffMs > 25
                              ? 'caution'
                              : 'normal'
                          }
                          valueColor="text-purple-300"
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Keystroke Hesitation Cadence</span>
                            <TestInfoPopover
                              testKey="keystrokeHesitation"
                              titleOverride="Keystroke Hesitation Cadence"
                            />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Compares millisecond inter-keystroke intervals before consecutive repeats (amber) versus switches (indigo) during live input.
                          </p>
                        </div>
                        <KeystrokeTimingChart stats={results.extended.keystrokeTiming} />
                      </div>
                    </section>
                  </div>
                )}

                {/* ============================================================
                 * LOCAL REPRESENTATIVENESS & FORCED COVERAGE (GAPS) SUITE
                 * ==========================================================*/}
                {(activeTab === 'all' || activeTab === 'local') && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
                      <h2 className="text-xl font-display font-medium text-slate-100">
                        Local Balance &amp; Dry-Spell Coverage
                      </h2>
                      <p className="text-xs text-slate-400">
                        Exposing the Law of Small Numbers and mental &ldquo;overdue symbol&rdquo; tracking.
                      </p>
                    </div>

                    {/* 1. Local Window Balance */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col">
                        <StatCard
                          title="Local Window Spread (σ)"
                          description={`Volatility across sliding ${results.extended.localBalance.windowSize}-step windows.`}
                          testKey="localWindowSpread"
                          formulaHint={`Variance ratio: ${results.extended.localBalance.varianceRatio.toFixed(2)}× simulated · ${results.percentiles.localVar}th %ile`}
                          value={results.extended.localBalance.observedStd.toFixed(3)}
                          expected={results.simulations.averages.localStd}
                          statusLabel={
                            results.extended.localBalance.status === 'over-balanced'
                              ? `Locally over-balanced · ${results.percentiles.localVar}th %ile`
                              : results.extended.localBalance.status === 'volatile'
                                ? `Unusually volatile · ${results.percentiles.localVar}th %ile`
                                : `Natural local swing · ${results.percentiles.localVar}th %ile`
                          }
                          statusTone={
                            results.extended.localBalance.status === 'over-balanced'
                              ? 'bias'
                              : results.extended.localBalance.status === 'volatile'
                                ? 'caution'
                                : 'normal'
                          }
                          valueColor={
                            results.extended.localBalance.status === 'over-balanced'
                              ? 'text-amber-300'
                              : 'text-indigo-300'
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Sliding-Window Local Representativeness</span>
                            <TestInfoPopover
                              testKey="localWindowSpread"
                              titleOverride="Sliding-Window Local Representativeness"
                            />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Plots the moving average of every consecutive {results.extended.localBalance.windowSize}-entry window. True randomness swings comfortably across the shaded ±1σ and 95% bands instead of hugging the center line.
                          </p>
                        </div>
                        <LocalBalanceChart
                          stats={results.extended.localBalance}
                          mode={results.mode}
                        />
                      </div>
                    </section>

                    {/* 2. Forced Coverage / Gap & Coupon Collector */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col">
                        <StatCard
                          title="Longest Return Gap"
                          description="Tests for forced coverage and artificially shortened droughts."
                          testKey="returnGapCoverage"
                          formulaHint={`Mean gap ${results.extended.gapCoverage.meanGap.toFixed(2)} (exp ${results.extended.gapCoverage.expectedMeanGap.toFixed(1)}) · Gap σ = ${results.extended.gapCoverage.gapStd.toFixed(2)}`}
                          value={results.extended.gapCoverage.maxGap}
                          expected={results.simulations.averages.maxGap}
                          statusLabel={
                            results.extended.gapCoverage.status === 'forced-coverage'
                              ? `Forced coverage · ${results.percentiles.maxGap}th %ile`
                              : results.extended.gapCoverage.status === 'long-drought'
                                ? `Extreme drought · ${results.percentiles.maxGap}th %ile`
                                : `Natural gaps · ${results.percentiles.maxGap}th %ile`
                          }
                          statusTone={
                            results.extended.gapCoverage.status === 'forced-coverage'
                              ? 'bias'
                              : results.extended.gapCoverage.status === 'long-drought'
                                ? 'caution'
                                : 'normal'
                          }
                          valueColor={
                            results.extended.gapCoverage.status === 'forced-coverage'
                              ? 'text-amber-300'
                              : 'text-teal-300'
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Return-Gap &amp; Coupon-Collector Coverage</span>
                            <TestInfoPopover
                              testKey="returnGapCoverage"
                              titleOverride="Return-Gap & Coupon-Collector Coverage"
                            />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Compares waiting times between consecutive appearances of the same symbol against the theoretical Geometric distribution, plus full-set completion cycles.
                          </p>
                        </div>
                        <GapCoverageChart
                          stats={results.extended.gapCoverage}
                          mode={results.mode}
                        />
                      </div>
                    </section>
                  </div>
                )}

                {/* ============================================================
                 * PATTERNS, SPECTRUM & DICE GEOMETRY SUITE
                 * ==========================================================*/}
                {(activeTab === 'all' || activeTab === 'patterns') && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
                      <h2 className="text-xl font-display font-medium text-slate-100">
                        Transitions, Rhythms &amp; Higher-Order Structure
                      </h2>
                      <p className="text-xs text-slate-400">
                        Markov state transitions, multi-lag echoes, Fourier periodicity, and motif balance.
                      </p>
                    </div>

                    {/* Markov Transitions & Multi-Lag Autocorrelation */}
                    <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                      <div className="bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-6">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Markov Transition Matrix</span>
                            <TestInfoPopover testKey="markovMatrix" />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Shows what you chose immediately after each symbol. Notice the dashed diagonal—humans consistently under-populate repeat cells.
                          </p>
                        </div>
                        <TransitionMatrixChart
                          counts={results.user.transitionCounts}
                          probs={results.user.transitionProbs}
                          labels={results.user.labels}
                          mode={results.mode}
                        />
                      </div>

                      <div className="bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-6">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Multi-Lag Autocorrelation</span>
                            <TestInfoPopover testKey="multiLagAutocorr" />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            Checks whether entries correlate with symbols 1 to 6 steps earlier. Catches both immediate switch habits (Lag 1) and rhythmic loops (Lag 3–5).
                          </p>
                        </div>
                        <AutocorrelationChart
                          autocorrelations={results.user.autocorrelations}
                          sequenceLength={results.user.length}
                        />
                      </div>
                    </section>

                    {/* Hidden Spectral Periodicity (DFT) */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col">
                        <StatCard
                          title="Spectral Peak (DFT)"
                          description="Scans the full frequency spectrum for hidden repeating beats."
                          testKey="spectralDft"
                          formulaHint={`Peak period ~${results.extended.spectral.peakPeriod.toFixed(1)} steps · 95% ceiling ${results.extended.spectral.threshold95.toFixed(1)}×`}
                          value={`${results.extended.spectral.peakPower.toFixed(1)}×`}
                          expected={`< ${results.extended.spectral.threshold95.toFixed(1)}×`}
                          statusLabel={
                            results.extended.spectral.status === 'periodic'
                              ? `~${results.extended.spectral.peakPeriod.toFixed(1)}-step rhythm · p = ${results.extended.spectral.pValue.toFixed(3)}`
                              : `Flat white noise · p = ${results.extended.spectral.pValue.toFixed(2)}`
                          }
                          statusTone={
                            results.extended.spectral.status === 'periodic' ? 'caution' : 'normal'
                          }
                          valueColor={
                            results.extended.spectral.status === 'periodic'
                              ? 'text-rose-300'
                              : 'text-purple-300'
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>Fourier Spectral Periodogram (NIST Rhythms)</span>
                            <TestInfoPopover testKey="spectralDft" />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            True randomness produces flat white noise across all frequencies. Spikes piercing the dashed amber 95% ceiling reveal an unconscious periodic rhythm.
                          </p>
                        </div>
                        <SpectralChart stats={results.extended.spectral} />
                      </div>
                    </section>

                    {/* Higher-Order Motif Balance (NIST Coin Trigrams / Dice 3-Roll Poker) */}
                    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                      <div className="lg:col-span-4 flex flex-col">
                        <StatCard
                          title={
                            results.extended.serialPattern.kind === 'coin-trigrams'
                              ? 'NIST 3-Bit Serial (Δψ²)'
                              : 'Knuth 3-Roll Poker (χ²)'
                          }
                          description={
                            results.extended.serialPattern.kind === 'coin-trigrams'
                              ? 'Tests balance across all 8 overlapping 3-symbol triplets.'
                              : 'Tests 3-roll hands (All Different, One Pair, Triple).'
                          }
                          testKey={
                            results.extended.serialPattern.kind === 'coin-trigrams'
                              ? 'serialCoinTrigrams'
                              : 'serialDicePoker'
                          }
                          formulaHint={`df = ${results.extended.serialPattern.df} · p = ${results.extended.serialPattern.pValue.toFixed(3)}`}
                          value={results.extended.serialPattern.stat.toFixed(2)}
                          expected={`df ${results.extended.serialPattern.df}`}
                          statusLabel={
                            results.extended.serialPattern.status === 'patterned'
                              ? `Triplet skew · p = ${results.extended.serialPattern.pValue.toFixed(3)}`
                              : `Balanced motifs · p = ${results.extended.serialPattern.pValue.toFixed(2)}`
                          }
                          statusTone={
                            results.extended.serialPattern.status === 'patterned'
                              ? 'bias'
                              : 'normal'
                          }
                          valueColor={
                            results.extended.serialPattern.status === 'patterned'
                              ? 'text-amber-300'
                              : 'text-indigo-300'
                          }
                        />
                      </div>

                      <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                        <div className="mb-4">
                          <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                            <span>
                              {results.extended.serialPattern.kind === 'coin-trigrams'
                                ? 'Higher-Order Trigram Distribution (All 8 Triplets)'
                                : '3-Roll Dice Poker Hand Distribution'}
                            </span>
                            <TestInfoPopover
                              testKey={
                                results.extended.serialPattern.kind === 'coin-trigrams'
                                  ? 'serialCoinTrigrams'
                                  : 'serialDicePoker'
                              }
                            />
                          </h3>
                          <p className="text-sm text-slate-400 leading-relaxed">
                            {results.extended.serialPattern.kind === 'coin-trigrams'
                              ? 'Every 3-flip pattern should appear equally often in fair randomness. Amber bars highlight significant deviations.'
                              : 'Compares your 3-roll combinations against fair mathematical expectations (55.6% All Different, 41.7% One Pair, 2.8% Triple).'}
                          </p>
                        </div>
                        <SerialPatternChart stats={results.extended.serialPattern} />
                      </div>
                    </section>

                    {/* Dice-Only Counting Step-Size & Endpoint/Edge Avoidance */}
                    {results.mode === 'dice' &&
                      results.extended.diceSteps &&
                      results.extended.edgeBias && (
                        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                          <div className="lg:col-span-4 flex flex-col gap-6">
                            <StatCard
                              title="Adjacent Step Bias (±1)"
                              description="Detects counting habits (2-3-4) or adjacent avoidance."
                              testKey="diceAdjacentSteps"
                              formulaHint={`Step χ² = ${results.extended.diceSteps.chi2Stat.toFixed(2)} · Turning pts ${results.extended.diceSteps.turningPoints} vs ${results.extended.diceSteps.expectedTurningPoints.toFixed(1)}`}
                              value={`${(results.extended.diceSteps.adjacentRate * 100).toFixed(1)}%`}
                              expected="27.8%"
                              statusLabel={
                                results.extended.diceSteps.status === 'counting-bias'
                                  ? `Counting habit · p = ${results.extended.diceSteps.pValue.toFixed(3)}`
                                  : results.extended.diceSteps.status === 'adjacent-avoidance'
                                    ? `Avoiding ±1 jumps · p = ${results.extended.diceSteps.pValue.toFixed(3)}`
                                    : `Natural jumps · p = ${results.extended.diceSteps.pValue.toFixed(2)}`
                              }
                              statusTone={
                                results.extended.diceSteps.status !== 'natural' ? 'bias' : 'normal'
                              }
                              valueColor={
                                results.extended.diceSteps.status !== 'natural'
                                  ? 'text-amber-300'
                                  : 'text-purple-300'
                              }
                            />

                            <StatCard
                              title="Endpoint / Edge Share (1 & 6)"
                              description="Tests for human 'center bias' favoring middle faces 2–5."
                              testKey="diceEdgeShare"
                              formulaHint={`Excess kurtosis: ${results.extended.edgeBias.excessKurtosis.toFixed(2)} (fair die = -1.27)`}
                              value={`${(results.extended.edgeBias.edgeRate * 100).toFixed(1)}%`}
                              expected="33.3%"
                              statusLabel={
                                results.extended.edgeBias.status === 'edge-avoidance'
                                  ? `Edge avoidance · p = ${results.extended.edgeBias.pValue.toFixed(3)}`
                                  : results.extended.edgeBias.status === 'edge-heavy'
                                    ? `Edge-heavy · p = ${results.extended.edgeBias.pValue.toFixed(3)}`
                                    : `Balanced edges · p = ${results.extended.edgeBias.pValue.toFixed(2)}`
                              }
                              statusTone={
                                results.extended.edgeBias.status !== 'natural'
                                  ? 'caution'
                                  : 'normal'
                              }
                              valueColor={
                                results.extended.edgeBias.status === 'edge-avoidance'
                                  ? 'text-amber-300'
                                  : 'text-teal-300'
                              }
                            />
                          </div>

                          <div className="lg:col-span-8 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                            <div className="mb-4">
                              <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                                <span>Dice Step-Size Distribution &amp; Endpoint Balance</span>
                                <TestInfoPopover testKey="diceStepAndEdgePanel" />
                              </h3>
                              <p className="text-sm text-slate-400 leading-relaxed">
                                Compares jump magnitudes |Xₜ − Xₜ₋₁| against the fair triangular distribution and measures extreme face (1 &amp; 6) representation versus interior faces (2–5).
                              </p>
                            </div>
                            <DiceStepAndEdgeChart
                              stepStats={results.extended.diceSteps}
                              edgeStats={results.extended.edgeBias}
                            />
                          </div>
                        </section>
                      )}
                  </div>
                )}

                {/* Cumulative Drift & Random Walk Timeline */}
                {(activeTab === 'all' || activeTab === 'core') && (
                <section className="bg-slate-900/45 backdrop-blur-md p-7 md:p-9 rounded-3xl border border-white/10">
                  <div className="mb-6">
                    <h3 className="text-xl font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                      <span>Cumulative Drift &amp; Random Walk</span>
                      <TestInfoPopover testKey="cumulativeDrift" />
                    </h3>
                    <p className="text-sm text-slate-400 max-w-4xl leading-relaxed">
                      Tracks how your running average or cumulative random walk evolved over time. True chance wanders freely within the 95% envelope; humans often steer nervously back toward center whenever they drift.
                    </p>
                  </div>
                  <RunningMeanChart
                    data={results.user.runningMeans}
                    cumulativeWalk={results.user.cumulativeWalk}
                    mode={results.mode}
                  />
                </section>
                )}

                {/* Monte Carlo Distribution Comparisons */}
                {(activeTab === 'all' || activeTab === 'core') && (
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Shifts Histogram */}
                  <div className="bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                    <div className="mb-6">
                      <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                        <span>Monte Carlo: State Shifts</span>
                        <TestInfoPopover testKey="mcStateShifts" />
                      </h3>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        You recorded{' '}
                        <strong className="text-indigo-300 font-mono tabular-nums">
                          {results.user.shifts}
                        </strong>{' '}
                        shifts ({results.percentiles.shifts}th percentile; simulated avg{' '}
                        <span className="font-mono text-slate-300 tabular-nums">
                          {results.simulations.averages.shifts}
                        </span>
                        ).
                      </p>
                    </div>
                    <HistogramChart
                      data={results.simulations.shiftData}
                      userValue={results.user.shifts}
                      expectedValue={results.simulations.averages.shifts}
                      color="fill-indigo-500/45"
                      lineColor="stroke-indigo-300"
                      heightOverride={235}
                      unitLabel=" shifts"
                    />
                  </div>

                  {/* Streaks Histogram */}
                  <div className="bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                    <div className="mb-6">
                      <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                        <span>Monte Carlo: Maximum Streak</span>
                        <TestInfoPopover testKey="mcMaxStreak" />
                      </h3>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Your longest unbroken run was{' '}
                        <strong className="text-teal-300 font-mono tabular-nums">
                          {results.user.maxStreak}
                        </strong>{' '}
                        ({results.percentiles.streaks}th percentile; simulated avg{' '}
                        <span className="font-mono text-slate-300 tabular-nums">
                          {results.simulations.averages.maxStreak}
                        </span>
                        ).
                      </p>
                    </div>
                    <HistogramChart
                      data={results.simulations.streakData}
                      userValue={results.user.maxStreak}
                      expectedValue={results.simulations.averages.maxStreak}
                      color="fill-teal-500/45"
                      lineColor="stroke-teal-300"
                      heightOverride={235}
                      unitLabel=" in a row"
                    />
                  </div>

                  {/* LZ Complexity Histogram */}
                  <div className="lg:col-span-2 bg-slate-900/45 backdrop-blur-md p-7 md:p-9 rounded-3xl border border-white/10">
                    <div className="mb-6">
                      <h3 className="text-xl font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                        <span>Monte Carlo: Lempel-Ziv Complexity</span>
                        <TestInfoPopover testKey="mcLzComplexity" />
                      </h3>
                      <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
                        Your sequence parsed into{' '}
                        <strong className="text-rose-300 font-mono tabular-nums">
                          {results.user.lzComplexity}
                        </strong>{' '}
                        unique phrases ({results.percentiles.lz}th percentile vs simulated avg{' '}
                        <span className="font-mono text-slate-300 tabular-nums">
                          {results.simulations.averages.lzComplexity}
                        </span>
                        ). Falling into the left tail reveals unconscious repetition.
                      </p>
                    </div>
                    <HistogramChart
                      data={results.simulations.lzData}
                      userValue={results.user.lzComplexity}
                      expectedValue={results.simulations.averages.lzComplexity}
                      color="fill-rose-500/40"
                      lineColor="stroke-rose-300"
                      heightOverride={250}
                      unitLabel=" phrases"
                    />
                  </div>
                </section>
                )}

                {/* Outcome Frequency & Run Lengths */}
                {(activeTab === 'all' || activeTab === 'core') && (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-5 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                    <div className="mb-6">
                      <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                        <span>Outcome Frequency Balance</span>
                        <TestInfoPopover testKey="outcomeFrequency" />
                      </h3>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Observed counts versus fair mathematical expectation.
                        {results.mode === 'dice' && (
                          <span className="block mt-1 font-mono text-xs text-purple-300 tabular-nums">
                            Value Skewness: {results.user.skewness >= 0 ? '+' : ''}
                            {results.user.skewness.toFixed(3)} (ideal ~0.000)
                          </span>
                        )}
                      </p>
                    </div>
                    <OutcomeDistributionChart
                      userFreq={results.user.frequencies}
                      simFreq={results.simulations.averages.frequencies}
                      labels={results.user.labels}
                      mode={results.mode}
                    />
                  </div>

                  <div className="lg:col-span-7 bg-slate-900/45 backdrop-blur-md p-7 md:p-8 rounded-3xl border border-white/10 flex flex-col justify-between">
                    <div className="mb-6">
                      <h3 className="text-lg font-display font-medium text-slate-100 mb-1.5 flex items-center gap-2 flex-wrap">
                        <span>Run-Length Distribution</span>
                        <TestInfoPopover testKey="runLengthDist" />
                      </h3>
                      <p className="text-sm text-slate-400 leading-relaxed">
                        Exact breakdown of how many singletons (Len 1), doubles (Len 2), triples (Len 3), and longer clumps you produced versus true random expectation.
                      </p>
                    </div>
                    <RunLengthChart
                      userRuns={results.user.runLengths}
                      expectedRuns={results.simulations.averages.expectedRunLengths}
                    />
                  </div>
                </section>
                )}

                {/* Recent Session Rounds + Quick Reset */}
                {history.length > 0 && (
                  <section className="bg-slate-900/35 backdrop-blur-md p-6 md:p-7 rounded-3xl border border-white/8">
                    <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                      <h3 className="text-base font-display font-medium text-slate-200">
                        Session History
                      </h3>
                      <button
                        type="button"
                        onClick={() => {
                          setInputString('');
                          setResults(null);
                          setWasTrueRng(false);
                          resetTiming();
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-purple-300 hover:text-purple-200 transition-colors whitespace-nowrap"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Try a New Sequence</span>
                      </button>
                    </div>

                    <div className="divide-y divide-white/6">
                      {history.map((item) => (
                        <div
                          key={item.id}
                          className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono tabular-nums"
                        >
                          <div className="flex items-center gap-2.5 text-slate-300">
                            <span className="text-slate-100 font-semibold">
                              {item.mode === 'coin' ? 'Coin' : 'Dice'}
                            </span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-400">{item.length} entries</span>
                            <span className="text-slate-600" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-500 hidden sm:inline">
                              {item.sequencePreview}
                              {item.length > 14 ? '…' : ''}
                            </span>
                            {item.wasTrueRng && (
                              <>
                                <span className="text-slate-600" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-teal-300">True RNG</span>
                              </>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-slate-400">{item.classification}</span>
                            <span
                              className={`font-bold ${
                                item.overallScore >= 72
                                  ? 'text-emerald-300'
                                  : item.overallScore >= 48
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                              }`}
                            >
                              {item.overallScore}/100
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
