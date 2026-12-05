export type GameMode = 'coin' | 'dice';

export interface ParsedInput {
  sequence: number[];
  labels: string[];
  droppedCount: number;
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
}

export interface SimSample {
  shifts: number;
  maxStreak: number;
  entropy: number;
  bigramEntropy: number;
  lzComplexity: number;
  lag1Autocorr: number;
  chiSquareStat: number;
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
  simulations: {
    shiftData: number[];
    streakData: number[];
    lzData: number[];
    autocorrData: number[];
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
