import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Settings, Dices, Coins, Activity, BarChart2, RefreshCw, Info, AlertCircle } from 'lucide-react';
import { GameMode, AnalysisResults } from './types';
import { parseInput, calculateStats, runSimulations, analyzeData } from './lib/analyzer';
import { StatCard } from './components/StatCard';
import { HistogramChart, DiceBarChart, RunLengthChart, RunningMeanChart } from './components/Charts';

export default function App() {
  const [mode, setMode] = useState<GameMode>('coin');
  const [inputString, setInputString] = useState('');
  const [simRuns, setSimRuns] = useState(1000);
  const [results, setResults] = useState<AnalysisResults | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');

  const handleAnalyze = () => {
    setError('');
    setResults(null);
    setIsAnalyzing(true);

    setTimeout(() => {
      try {
        const parsedData = parseInput(inputString, mode);
        if (parsedData.length < 10) {
          throw new Error('Please provide a longer sequence (at least 10 valid inputs) for meaningful analysis.');
        }

        const userStats = calculateStats(parsedData, mode);
        const simStatsArray = runSimulations(parsedData.length, simRuns, mode);
        const analysis = analyzeData(userStats, simStatsArray, mode, parsedData.length);
        
        setResults(analysis);
      } catch (err: any) {
        setError(err.message || 'An error occurred during analysis.');
      } finally {
        setIsAnalyzing(false);
      }
    }, 2500); // 2.5 seconds to show the mystic animation
  };

  const getVerdictStyle = (text: string) => {
    if (text.includes("Human bias") || text.includes("Low") || text.includes("Over-optimized") || text.includes("Unusual")) {
      return "bg-amber-950/30 border-amber-500/30 text-amber-200";
    }
    return "bg-emerald-950/30 border-emerald-500/30 text-emerald-200";
  };

  return (
    <div className="min-h-screen bg-slate-950 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-950/40 via-slate-950 to-black text-slate-300 p-6 md:p-12 font-sans selection:bg-purple-500/30 pt-16">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header Section */}
        <header className="flex flex-col items-center justify-center text-center gap-4 pb-8">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: "spring", bounce: 0.5 }}
            className="p-4 bg-slate-900/60 backdrop-blur-md rounded-full shadow-[0_0_20px_rgba(168,85,247,0.15)] border border-white/5 mb-2 relative"
          >
            <div className="absolute inset-0 rounded-full bg-purple-500/20 blur-xl"></div>
            <Activity className="text-purple-400 drop-shadow-[0_0_8px_rgba(168,85,247,0.8)] w-10 h-10 relative z-10" />
          </motion.div>
          <div>
            <motion.h1 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.1 }}
              className="text-5xl md:text-6xl font-display font-medium tracking-tight text-slate-100 drop-shadow-sm"
            >
              Mr. Random
            </motion.h1>
            <motion.p 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-slate-400 mt-4 text-lg max-w-lg mx-auto leading-relaxed"
            >
              Think you can fake randomness? Enter a sequence and find out if you can trick the statistics engine.
            </motion.p>
          </div>
        </header>

        {/* Input Section */}
        <motion.div 
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.3 }}
          className="grid grid-cols-1 lg:grid-cols-3 gap-6"
        >
          {/* Controls */}
          <div className="lg:col-span-1 space-y-6 bg-slate-900/40 backdrop-blur-md p-6 md:p-8 rounded-3xl border border-white/10 flex flex-col relative overflow-hidden shadow-[0_4px_30px_rgba(0,0,0,0.1)]">
            <div className="absolute top-0 right-0 w-32 h-32 bg-purple-500/10 rounded-full blur-3xl -z-10"></div>
            <div>
              <label className="block text-sm font-medium text-slate-300 font-display mb-3">Game Mode</label>
              <div className="flex bg-slate-950/60 p-1.5 rounded-xl border border-white/5 shadow-inner">
                <button
                  onClick={() => {
                    setMode('coin');
                    setResults(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                    mode === 'coin' ? 'bg-purple-900/40 text-purple-200 shadow-sm border border-purple-500/20' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Coins className="w-4 h-4" /> Coin
                </button>
                <button
                  onClick={() => {
                    setMode('dice');
                    setResults(null);
                  }}
                  className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                    mode === 'dice' ? 'bg-purple-900/40 text-purple-200 shadow-sm border border-purple-500/20' : 'text-slate-500 hover:text-slate-300'
                  }`}
                >
                  <Dices className="w-4 h-4" /> Dice
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-300 font-display mb-3 ml-1">Simulation Runs</label>
              <div className="relative group">
                <Settings className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-purple-400 transition-colors" />
                <input
                  type="number"
                  min="100"
                  max="10000"
                  value={simRuns}
                  onChange={(e) => setSimRuns(Math.min(10000, Math.max(100, parseInt(e.target.value) || 1000)))}
                  className="w-full pl-11 pr-4 py-3 bg-slate-950/50 border border-white/10 rounded-xl focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 outline-none transition-all font-medium text-slate-200"
                />
              </div>
              <p className="text-xs text-slate-500 mt-2 ml-1 font-medium leading-relaxed">Default 1,000. Use 10,000 for smooth precision curves.</p>
            </div>
            
            <div className="mt-auto pt-6">
              <button
                onClick={handleAnalyze}
                disabled={isAnalyzing || inputString.length < 10}
                className="w-full flex items-center justify-center gap-2.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 disabled:text-slate-500 text-white py-4 rounded-xl font-bold transition-all shadow-[0_0_20px_rgba(147,51,234,0.15)] hover:shadow-[0_0_25px_rgba(147,51,234,0.3)] active:scale-[0.98] border border-white/10"
              >
                {isAnalyzing ? (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                  >
                    <RefreshCw className="w-4 h-4" />
                  </motion.div>
                ) : (
                  <BarChart2 className="w-4 h-4" />
                )}
                {isAnalyzing ? 'Consulting the Oracle...' : 'Analyze Sequence'}
              </button>
            </div>
            
            <AnimatePresence>
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="p-4 bg-red-950/40 text-red-200 text-sm rounded-xl border border-red-900/50 flex items-start gap-3 mt-4"
                >
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
                  <p className="font-medium shadow-sm">{error}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Text Area */}
          <div className="lg:col-span-2 flex flex-col group h-full relative">
            <div className="absolute -inset-1 bg-gradient-to-r from-purple-500/20 to-indigo-500/20 rounded-[2rem] blur-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-500"></div>
            <div className="flex-1 bg-slate-900/40 backdrop-blur-md p-6 md:p-8 rounded-3xl shadow-sm border border-white/10 flex flex-col focus-within:border-purple-500/50 transition-all relative">
              <label className="text-sm font-medium font-display text-slate-300 mb-4 flex items-center justify-between ml-1">
                <span>The Cipher</span>
                <span className={`text-[11px] px-3 py-1 rounded-full font-bold uppercase tracking-wider ${
                  inputString.length >= 10 ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}>
                  {inputString.length} / 10 min chars
                </span>
              </label>
              <textarea
                value={inputString}
                onChange={(e) => setInputString(e.target.value)}
                placeholder={mode === 'coin' 
                  ? "Commune with the void. Enter any two characters (e.g., HTHT, 0101, xoxo)... Let your mind drift away from patterns..." 
                  : "Cast the runes. Type numbers 1 through 6. Don't think too hard, let chaos guide your hand..."}
                className="flex-1 w-full min-h-[250px] p-5 bg-slate-950/50 border border-transparent rounded-2xl focus:ring-1 focus:ring-purple-500/50 focus:bg-purple-950/20 outline-none transition-all font-mono text-slate-200 resize-none text-base md:text-lg leading-relaxed placeholder:text-slate-600/70"
                spellCheck="false"
              />
            </div>
          </div>
        </motion.div>

        {/* Results Section */}
        <AnimatePresence mode="wait">
          {isAnalyzing && (
            <motion.div
              key="analyzing-state"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              transition={{ duration: 0.5 }}
              className="flex flex-col items-center justify-center py-32 space-y-8 mt-12"
            >
              <div className="relative flex items-center justify-center">
                {/* Outer aura */}
                <motion.div
                  animate={{ scale: [1, 1.2, 1], opacity: [0.2, 0.4, 0.2] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute bg-purple-500/20 rounded-full blur-3xl w-64 h-64 pointer-events-none"
                />
                
                {/* Orbiting rings */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="w-40 h-40 rounded-full border border-purple-500/20 border-t-purple-400 absolute"
                />
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
                  className="w-32 h-32 rounded-full border border-indigo-500/20 border-b-indigo-400 absolute"
                />
                <motion.div
                  animate={{ rotate: 360, scale: [1, 1.05, 1] }}
                  transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
                  className="w-24 h-24 rounded-full border border-teal-500/20 border-r-teal-400 absolute shadow-[0_0_15px_rgba(45,212,191,0.2)]"
                />
                
                <Activity className="w-10 h-10 text-purple-300 drop-shadow-[0_0_15px_rgba(168,85,247,0.8)] relative z-10" />
              </div>

              <div className="flex flex-col items-center gap-3 mt-8">
                <h3 className="text-xl font-display font-medium text-purple-200 tracking-[0.3em] uppercase drop-shadow-sm">
                  Consulting the Oracle
                </h3>
                <div className="flex items-center gap-3 font-mono text-xs text-indigo-400/70">
                  <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 2, repeat: Infinity, delay: 0 }}>Extracting entropy</motion.span>
                  <span className="text-purple-900/50">•</span>
                  <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 2, repeat: Infinity, delay: 0.6 }}>Tracing sequences</motion.span>
                  <span className="text-purple-900/50">•</span>
                  <motion.span animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 2, repeat: Infinity, delay: 1.2 }}>Unveiling bias</motion.span>
                </div>
              </div>
            </motion.div>
          )}

          {!isAnalyzing && results && (
            <motion.div 
              key="results-state"
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              transition={{ duration: 0.5 }}
              className="space-y-10 pb-16 pt-12"
            >
              <div className="flex items-center gap-6">
                <div className="h-px bg-gradient-to-r from-transparent to-purple-500/50 flex-1"></div>
                <h2 className="text-xs font-medium font-display tracking-[0.3em] text-purple-300/80 uppercase">Revelation</h2>
                <div className="h-px bg-gradient-to-l from-transparent to-purple-500/50 flex-1"></div>
              </div>

              {/* Verdict Box */}
              <motion.div 
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: "spring", bounce: 0.4, delay: 0.1 }}
                className={`p-8 md:p-10 rounded-[2rem] border border-white/10 backdrop-blur-md shadow-[0_4px_30px_rgba(0,0,0,0.1)] ${getVerdictStyle(results.verdict)}`}
              >
                <h3 className="text-sm font-bold font-display mb-4 uppercase tracking-widest flex items-center gap-2 opacity-80">
                  <Info className="w-4 h-4" /> The Oracle Speaks
                </h3>
                <p className="text-2xl md:text-3xl font-medium font-display leading-snug tracking-tight shadow-sm text-balance text-slate-200">{results.verdict}</p>
              </motion.div>

              {/* Extra Statistics */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <StatCard 
                  title="Shannon Entropy"
                  description="Measures overall ratio unpredictability."
                  detailedExplanation="Shannon Entropy quantifies the fundamental unpredictability of your sequence. In true randomness, the distribution of characters will be slightly uneven by chance, yielding an entropy near, but rarely exactly, perfection. Humans often try to balance out their inputs too perfectly, which results in a suspiciously high and artificial entropy score."
                  value={results.user.entropy.toFixed(3)}
                  expected={results.simulations.averages.entropy}
                  valueColor="text-teal-400 drop-shadow-[0_0_8px_rgba(45,212,191,0.5)]"
                  delay={0.2}
                />

                <StatCard 
                  title="Bigram Entropy"
                  description="Analyzes pairs. Uncovers if you favored alternations."
                  detailedExplanation="Bigram Entropy analyzes pairs of consecutive outcomes (e.g., HT, TH). Humans intuitively avoid repeating the same choice (like HH or TT) because it doesn't 'feel' random enough. This leads to an observable bias towards alternating between choices. A lower score here indicates you fell into predictable two-step patterns."
                  value={results.user.bigramEntropy.toFixed(3)}
                  expected={results.simulations.averages.bigramEntropy}
                  valueColor="text-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.5)]"
                  delay={0.3}
                />

                {results.mode === 'dice' ? (
                  <StatCard 
                    title="Value Skewness"
                    description="Measures asymmetry towards low or high numbers."
                    detailedExplanation="Skewness detects if your distribution leans toward one end of the spectrum. A perfectly random die has a skewness around zero. If your subconscious favored lower numbers (1-2) or higher numbers (5-6) instead of a natural spread, this metric highlights that asymmetry."
                    value={results.user.skewness.toFixed(3)}
                    expected={"~0"}
                    valueColor="text-purple-400 drop-shadow-[0_0_8px_rgba(192,132,252,0.5)]"
                    delay={0.4}
                  />
                ) : (
                  <StatCard 
                    title="LZ Complexity"
                    description="Count of unique non-repeating sub-patterns."
                    detailedExplanation="Lempel-Ziv (LZ) Complexity counts how many truly novel, never-before-seen subsequences emerge as you type. True randomness constantly generates weird, unique strings. The human brain, under pressure, resorts to recycling the same mental 'blocks' of characters. A low LZ score means you were effectively repeating yourself."
                    value={results.user.lzComplexity}
                    expected={results.simulations.averages.lzComplexity}
                    valueColor="text-rose-400 drop-shadow-[0_0_8px_rgba(251,113,133,0.5)]"
                    delay={0.4}
                  />
                )}
              </div>

              {/* Visualizations Grid */}
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="grid grid-cols-1 md:grid-cols-2 gap-6"
              >
                
                {/* Timeline chart */}
                <div className="md:col-span-2 bg-slate-900/40 backdrop-blur-md p-8 md:p-10 rounded-[2rem] border border-white/10 flex flex-col">
                  <div className="mb-8">
                    <h4 className="text-xl font-display font-medium text-slate-200 mb-3">Cumulative Drift Over Time</h4>
                    <p className="text-sm text-slate-400 max-w-4xl leading-relaxed">
                      Tracks how your overall average shifted as you progressed. Humans often "over-correct" if they feel they've strayed too far from the center, leading to a line that hugs the expected center far tighter than the natural 95% randomness funnel allows.
                    </p>
                  </div>
                  <div className="flex-1 min-h-[300px] w-full">
                    <RunningMeanChart 
                      data={results.user.runningMeans} 
                      mode={results.mode} 
                    />
                  </div>
                </div>

                {/* Shifts Histogram */}
                <div className="bg-slate-900/40 backdrop-blur-md p-8 md:p-10 flex flex-col rounded-[2rem] border border-white/10">
                  <h4 className="text-lg font-display font-medium text-slate-200 mb-2">Frequency of Shifts</h4>
                  <p className="text-sm text-slate-400 mb-8 leading-relaxed">
                    How often the value changes. You had <strong className="text-indigo-400 bg-indigo-900/50 border border-indigo-500/30 px-2 py-0.5 rounded font-black">{results.user.shifts}</strong> shifts ({results.percentiles.shifts}th percentile).
                  </p>
                  <HistogramChart 
                    data={results.simulations.shiftData} 
                    userValue={results.user.shifts} 
                    expectedValue={results.simulations.averages.shifts}
                    color="fill-indigo-900/50"
                    lineColor="stroke-indigo-400"
                    heightOverride={250}
                  />
                </div>

                {/* Streaks Histogram */}
                <div className="bg-slate-900/40 backdrop-blur-md flex flex-col p-8 md:p-10 rounded-[2rem] border border-white/10">
                  <h4 className="text-lg font-display font-medium text-slate-200 mb-2">Maximum Streak Length</h4>
                  <p className="text-sm text-slate-400 mb-8 leading-relaxed">
                    Longest run of identical values. Your max was <strong className="text-teal-400 bg-teal-900/50 border border-teal-500/30 px-2 py-0.5 rounded font-black">{results.user.maxStreak}</strong> ({results.percentiles.streaks}th percentile).
                  </p>
                  <HistogramChart 
                    data={results.simulations.streakData} 
                    userValue={results.user.maxStreak}
                    expectedValue={results.simulations.averages.maxStreak}
                    color="fill-teal-900/50"
                    lineColor="stroke-teal-400"
                    heightOverride={250}
                  />
                </div>

                {/* LZ Complexity Histogram */}
                <div className="bg-slate-900/40 backdrop-blur-md p-8 md:p-10 rounded-[2rem] border border-white/10 md:col-span-2">
                  <h4 className="text-xl font-display font-medium text-slate-200 mb-3">Lempel-Ziv Complexity Distribution</h4>
                  <p className="text-sm text-slate-400 mb-8 max-w-4xl leading-relaxed">
                    This shows how many unique block patterns the simulation generated compared to your input. A lower score means you subconsciously reused patterns heavily.
                  </p>
                  <HistogramChart 
                    data={results.simulations.lzData} 
                    userValue={results.user.lzComplexity}
                    expectedValue={results.simulations.averages.lzComplexity}
                    color="fill-rose-900/50"
                    lineColor="stroke-rose-400"
                    heightOverride={280}
                  />
                </div>

                {/* Run Lengths Distribution */}
                <div className="md:col-span-2 bg-slate-900/40 backdrop-blur-md p-8 md:p-10 rounded-[2rem] border border-white/10">
                  <h4 className="text-xl font-display font-medium text-slate-200 mb-3">Sequence Lengths Distribution</h4>
                  <p className="text-sm text-slate-400 mb-8 max-w-4xl leading-relaxed">
                    Comparing exactly how many short vs long streaks you naturally produced compared to the simulation expectation.
                  </p>
                  <RunLengthChart 
                    userRuns={results.user.runLengths} 
                    expectedRuns={results.simulations.averages.expectedRunLengths} 
                  />
                </div>

                {/* Dice Frequencies */}
                {results.mode === 'dice' && (
                  <div className="md:col-span-2 bg-slate-900/40 backdrop-blur-md p-8 md:p-10 rounded-[2rem] border border-white/10">
                    <h4 className="text-xl font-display font-medium text-slate-200 mb-3">Dice Value Distribution</h4>
                    <p className="text-sm text-slate-400 mb-8 max-w-4xl leading-relaxed">
                      Comparing your number frequencies against the mathematical expectation.
                    </p>
                    <DiceBarChart 
                      userFreq={results.user.frequencies} 
                      simFreq={results.simulations.averages.frequencies} 
                    />
                  </div>
                )}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
