export type GameMode = 'coin' | 'dice';

export interface UserStats {
  shifts: number;
  maxStreak: number;
  frequencies: Record<string, number>;
  runLengths: Record<string, number>;
  entropy: number;
  bigramEntropy: number;
  lzComplexity: number;
  skewness: number;
  runningMeans: number[];
}

export interface SimAverages {
  shifts: string;
  maxStreak: string;
  entropy: string;
  bigramEntropy: string;
  lzComplexity: string;
  frequencies: Record<string, string | number>;
  expectedRunLengths: Record<string, number>;
}

export interface AnalysisResults {
  mode: GameMode;
  user: UserStats;
  simulations: {
    shiftData: number[];
    streakData: number[];
    lzData: number[];
    averages: SimAverages;
  };
  percentiles: {
    shifts: string;
    streaks: string;
    entropy: string;
    lz: string;
  };
  verdict: string;
}
