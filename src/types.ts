export type GameMode = 'coin' | 'dice';

export interface ParsedInput {
  sequence: number[];
  labels: string[];
  droppedCount: number;
}

export interface KeystrokeSample {
  step: number;
  ms: number;
  isRepeat: boolean;
  streakBefore: number;
  symbol: string;
}

export interface KeystrokeTimingStats {
  available: boolean;
  sampleCount: number;
  repeatAvgMs: number;
  switchAvgMs: number;
  repeatCount: number;
  switchCount: number;
  diffMs: number;
  hesitationRatio: number;
  pValue: number;
  samples: KeystrokeSample[];
}

export interface ChiSquareResult {
  stat: number;
  pValue: number;
  df: number;
}

export interface RunsTestResult {
  runs: number;
  expectedRuns: number;
  zScore: number;
  pValue: number;
}

export interface PatternMotif {
  pattern: string;
  count: number;
  expected: number;
  indices: number[];
}

export interface RunSegment {
  runIndex: number;
  startIdx: number;
  endIdx: number;
  length: number;
  value: number;
}

export interface RunLengthTrend {
  spearmanRho: number;
  slope: number;
  intercept: number;
  earlyMean: number;
  lateMean: number;
  expectedMeanRun: number;
  pValue: number;
  direction: 'increasing' | 'decreasing' | 'stationary';
}

export interface LocalBalanceStats {
  windowSize: number;
  windowMeans: number[];
  observedStd: number;
  expectedStd: number;
  varianceRatio: number; // observedVar / expectedVar (< 0.65 = over-balanced locally)
  percentile: number;
  status: 'over-balanced' | 'volatile' | 'natural';
}

export interface GapCoverageStats {
  meanGap: number;
  expectedMeanGap: number;
  maxGap: number;
  expectedMaxGap: number;
  gapStd: number;
  expectedGapStd: number;
  gapHistogram: { gap: number; observed: number; expected: number }[];
  perSymbolMaxGap: { label: string; maxGap: number }[];
  couponCycles: number[];
  meanCouponTime: number | null;
  expectedCouponTime: number;
  maxGapPercentile: number;
  status: 'forced-coverage' | 'long-drought' | 'natural';
}

export interface DiceStepStats {
  stepCounts: { step: number; observed: number; expected: number }[]; // |d| = 0..5
  adjacentRate: number; // |d| === 1
  expectedAdjacentRate: number;
  countingTriples: number;
  expectedCountingTriples: number;
  turningPoints: number;
  expectedTurningPoints: number;
  chi2Stat: number;
  pValue: number;
  status: 'counting-bias' | 'adjacent-avoidance' | 'natural';
}

export interface EdgeBiasStats {
  edgeCount: number;
  expectedEdgeCount: number;
  edgeRate: number;
  expectedEdgeRate: number;
  zScore: number;
  pValue: number;
  excessKurtosis: number;
  expectedKurtosis: number;
  status: 'edge-avoidance' | 'edge-heavy' | 'natural';
}

export interface MindReaderStats {
  totalPredictions: number;
  correctPredictions: number;
  accuracy: number;
  chanceBaseline: number;
  zScore: number;
  pValue: number;
  runningAccuracy: number[];
  hits: boolean[];
  status: 'predictable' | 'anti-predictable' | 'unpredictable';
}

export interface SerialPatternStats {
  kind: 'coin-trigrams' | 'dice-poker';
  items: { label: string; observed: number; expected: number }[];
  stat: number;
  pValue: number;
  df: number;
  status: 'patterned' | 'natural';
}

export interface SpectralStats {
  spectrum: { freqIndex: number; period: number; power: number }[];
  peakPeriod: number;
  peakPower: number;
  threshold95: number;
  fisherG: number;
  pValue: number;
  status: 'periodic' | 'white-noise';
}

export interface EndGameBiasStats {
  cutIndex: number;
  driftAtCut: number;
  driftAtEnd: number;
  pullZ: number; // positive => closing segment pulled strongly back toward 0
  pValue: number;
  status: 'over-correcting' | 'natural';
}

export interface ExtendedStats {
  localBalance: LocalBalanceStats;
  gapCoverage: GapCoverageStats;
  diceSteps: DiceStepStats | null;
  edgeBias: EdgeBiasStats | null;
  mindReader: MindReaderStats;
  serialPattern: SerialPatternStats;
  spectral: SpectralStats;
  endGameBias: EndGameBiasStats;
  keystrokeTiming: KeystrokeTimingStats;
}

export interface UserStats {
  length: number;
  sequence: number[];
  labels: string[];
  shifts: number;
  repeatRate: number;
  expectedRepeatRate: number;
  maxStreak: number;
  maxStreakRange: [number, number];
  frequencies: Record<string, number>;
  runLengths: Record<string, number>;
  entropy: number;
  maxTheoreticalEntropy: number;
  bigramEntropy: number;
  maxTheoreticalBigramEntropy: number;
  lzComplexity: number;
  skewness: number;
  runningMeans: number[];
  cumulativeWalk: number[];
  chiSquare: ChiSquareResult;
  runsTest: RunsTestResult;
  autocorrelations: number[]; // lags 1..6
  lag1Autocorr: number;
  transitionCounts: number[][];
  transitionProbs: number[][];
  topMotifs: PatternMotif[];
  alternationZones: [number, number][];
  runSequence: RunSegment[];
  runLengthTrend: RunLengthTrend;
  extended?: ExtendedStats;
}

export interface SimSample {
  shifts: number;
  maxStreak: number;
  entropy: number;
  bigramEntropy: number;
  lzComplexity: number;
  lag1Autocorr: number;
  chiSquareStat: number;
  runTrendRho: number;
  localVar: number;
  maxGap: number;
  frequencies: Record<string, number>;
  runLengths: Record<string, number>;
}

export interface SimAverages {
  shifts: string;
  maxStreak: string;
  entropy: string;
  bigramEntropy: string;
  lzComplexity: string;
  lag1Autocorr: string;
  chiSquareStat: string;
  runTrendRho: string;
  localStd: string;
  maxGap: string;
  frequencies: Record<string, string | number>;
  expectedRunLengths: Record<string, number>;
}

export interface RadarDimension {
  key: 'balance' | 'independence' | 'streakRealism' | 'unpredictability' | 'complexity';
  label: string;
  score: number; // 0..100
  summary: string;
}

export interface ForensicTell {
  id: string;
  severity: 'bias' | 'caution' | 'pass';
  title: string;
  metricTag: string;
  detail: string;
}

export interface AnalysisResults {
  mode: GameMode;
  simRuns: number;
  user: UserStats;
  extended: ExtendedStats;
  simulations: {
    shiftData: number[];
    streakData: number[];
    lzData: number[];
    autocorrData: number[];
    runTrendData: number[];
    averages: SimAverages;
  };
  percentiles: {
    shifts: number;
    streaks: number;
    entropy: number;
    bigramEntropy: number;
    lz: number;
    lag1Autocorr: number;
    chiSquare: number;
    runTrend: number;
    localVar: number;
    maxGap: number;
  };
  overallScore: number; // 0..100
  classification: 'Likely True Random' | 'Borderline / Subtle Bias' | 'Human Pattern Detected';
  radarDimensions: RadarDimension[];
  tells: ForensicTell[];
  verdict: string;
}

export interface RoundHistoryEntry {
  id: string;
  timestamp: number;
  mode: GameMode;
  length: number;
  overallScore: number;
  classification: AnalysisResults['classification'];
  sequencePreview: string;
  wasTrueRng: boolean;
}
