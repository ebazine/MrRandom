import {
  GameMode,
  ParsedInput,
  UserStats,
  SimSample,
  AnalysisResults,
  RadarDimension,
  ForensicTell,
  PatternMotif,
  RunSegment,
  RunLengthTrend,
  KeystrokeSample,
} from '../types';
import {
  computeLocalWindowVariance,
  computeMaxReturnGap,
  computeExtendedStats,
} from './extendedTests';

// --- Special Math Functions for Exact P-Values ---

/** Standard normal survival function 2 * (1 - Phi(|z|)) via Abramowitz & Stegun erf approx */
function erf(x: number): number {
  const sign = x >= 0 ? 1 : -1;
  const ax = Math.abs(x);
  const t = 1 / (1 + 0.3275911 * ax);
  const y =
    1 -
    (((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) *
      t) *
      Math.exp(-ax * ax);
  return sign * y;
}

function twoTailedNormalPValue(z: number): number {
  if (!isFinite(z)) return 1;
  const p = 1 - erf(Math.abs(z) / Math.SQRT2);
  return Math.max(0, Math.min(1, p));
}

/** Log-Gamma via Lanczos approximation */
function logGamma(z: number): number {
  const g = 7;
  const p = [
    0.99999999999980993,
    676.5203681218851,
    -1259.1392167224028,
    771.32342877765313,
    -176.61502916214059,
    12.507343278686905,
    -0.13857109526572012,
    9.9843695780195716e-6,
    1.5056327351493116e-7,
  ];
  if (z < 0.5) {
    return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  }
  const zm = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) {
    x += p[i] / (zm + i);
  }
  const t = zm + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

/** Upper regularized incomplete gamma Q(a, x) -> Chi-Square upper-tail p-value = Q(df/2, chi2/2) */
function chiSquarePValue(chi2: number, df: number): number {
  if (chi2 <= 0) return 1;
  if (!isFinite(chi2)) return 0;
  const a = df / 2;
  const x = chi2 / 2;

  if (x < a + 1) {
    // Series representation for P(a, x), return 1 - P(a, x)
    let ap = a;
    let sum = 1 / a;
    let del = sum;
    for (let n = 1; n <= 120; n++) {
      ap += 1;
      del *= x / ap;
      sum += del;
      if (Math.abs(del) < Math.abs(sum) * 1e-10) break;
    }
    const p = sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
    return Math.max(0, Math.min(1, 1 - p));
  } else {
    // Continued fraction representation for Q(a, x) (Lentz's method)
    let b = x + 1 - a;
    let c = 1 / 1e-30;
    let d = 1 / b;
    let h = d;
    for (let i = 1; i <= 120; i++) {
      const an = -i * (i - a);
      b += 2;
      d = an * d + b;
      if (Math.abs(d) < 1e-30) d = 1e-30;
      c = b + an / c;
      if (Math.abs(c) < 1e-30) c = 1e-30;
      d = 1 / d;
      const del = d * c;
      h *= del;
      if (Math.abs(del - 1) < 1e-10) break;
    }
    const q = Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
    return Math.max(0, Math.min(1, q));
  }
}

// --- Input Parsing & True RNG Generation ---

export const parseInput = (str: string, currentMode: GameMode): ParsedInput => {
  const nonWs = str.replace(/\s+/g, '');
  if (currentMode === 'dice') {
    const sequence: number[] = [];
    let droppedCount = 0;
    for (const ch of nonWs) {
      if (ch >= '1' && ch <= '6') {
        sequence.push(Number(ch));
      } else {
        droppedCount++;
      }
    }
    return {
      sequence,
      labels: ['1', '2', '3', '4', '5', '6'],
      droppedCount,
    };
  } else {
    const normalized = nonWs.toUpperCase();
    const charCounts: Record<string, number> = {};
    for (const char of normalized) {
      charCounts[char] = (charCounts[char] || 0) + 1;
    }

    const sortedChars = Object.entries(charCounts).sort((a, b) => b[1] - a[1]);
    if (sortedChars.length === 0) {
      return { sequence: [], labels: ['H', 'T'], droppedCount: 0 };
    }
    if (sortedChars.length < 2) {
      return {
        sequence: Array(sortedChars[0][1]).fill(0),
        labels: [sortedChars[0][0], '?'],
        droppedCount: 0,
      };
    }

    let charA = sortedChars[0][0];
    let charB = sortedChars[1][0];

    // Prefer canonical ordering for intuitive pairs (H/T, 0/1, A/B, X/O)
    const pairKey = [charA, charB].sort().join('');
    if (pairKey === 'HT') {
      charA = 'H';
      charB = 'T';
    } else if (pairKey === '01') {
      charA = '0';
      charB = '1';
    } else if (pairKey === 'OX') {
      charA = 'X';
      charB = 'O';
    } else if (charA > charB) {
      [charA, charB] = [charB, charA];
    }

    const sequence: number[] = [];
    let droppedCount = 0;
    for (const char of normalized) {
      if (char === charA) sequence.push(0);
      else if (char === charB) sequence.push(1);
      else droppedCount++;
    }

    return {
      sequence,
      labels: [charA, charB],
      droppedCount,
    };
  }
};

/** Cryptographically unbiased true random sequence generator for comparison */
export const generateTrueRandomSequence = (mode: GameMode, length = 60): string => {
  const bytes = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i++) bytes[i] = Math.floor(Math.random() * 0xffffffff);
  }

  if (mode === 'coin') {
    return Array.from(bytes, (b) => (b % 2 === 0 ? 'H' : 'T')).join('');
  } else {
    return Array.from(bytes, (b) => String((b % 6) + 1)).join('');
  }
};

// --- Autocorrelation Helper ---

function computeAutocorrelation(arr: number[], lag: number): number {
  const n = arr.length;
  if (n <= lag + 1) return 0;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += arr[i];
  const mean = sum / n;

  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - mean;
    den += d * d;
    if (i < n - lag) {
      num += d * (arr[i + lag] - mean);
    }
  }
  if (den === 0) return 0;
  return num / den;
}

/**
 * Exact tie-corrected Spearman's rank correlation (rho) between chronological
 * run order (0..m-1) and integer run lengths in O(m + maxLen) time.
 * Positive rho => streaks grow longer over time (cognitive fatigue / late compensation).
 * Negative rho => streaks shrink over time (late over-alternation).
 */
function computeRunOrderSpearmanRho(runLens: number[], maxLen: number): number {
  const m = runLens.length;
  if (m < 4) return 0;

  const counts = new Int32Array(maxLen + 1);
  for (let i = 0; i < m; i++) {
    counts[runLens[i]]++;
  }

  const avgRank = new Float64Array(maxLen + 1);
  let prefix = 0;
  for (let len = 1; len <= maxLen; len++) {
    const c = counts[len];
    if (c > 0) {
      avgRank[len] = prefix + (c + 1) / 2;
      prefix += c;
    }
  }

  const meanX = (m - 1) / 2;
  const meanR = (m + 1) / 2;
  let num = 0;
  let denX = 0;
  let denR = 0;
  for (let i = 0; i < m; i++) {
    const dx = i - meanX;
    const dr = avgRank[runLens[i]] - meanR;
    num += dx * dr;
    denX += dx * dx;
    denR += dr * dr;
  }

  if (denX === 0 || denR === 0) return 0;
  return num / Math.sqrt(denX * denR);
}

// --- Full User Statistics Calculation ---

export const calculateStats = (
  arr: number[],
  currentMode: GameMode,
  labels?: string[]
): UserStats => {
  const n = arr.length;
  const isDice = currentMode === 'dice';
  const kStates = isDice ? 6 : 2;
  const resolvedLabels = labels || (isDice ? ['1', '2', '3', '4', '5', '6'] : ['H', 'T']);
  const stateOffset = isDice ? 1 : 0;

  let shifts = 0;
  let currentStreak = 1;
  let currentStreakStart = 0;
  let maxStreak = 1;
  let maxStreakRange: [number, number] = [0, 0];

  const frequencies: Record<string, number> = isDice
    ? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
    : { 0: 0, 1: 0 };
  const runLengths: Record<string, number> = {};
  const runSequence: RunSegment[] = [];

  frequencies[arr[0]]++;

  for (let i = 1; i < n; i++) {
    frequencies[arr[i]]++;
    if (arr[i] !== arr[i - 1]) {
      shifts++;
      runLengths[currentStreak] = (runLengths[currentStreak] || 0) + 1;
      runSequence.push({
        runIndex: runSequence.length,
        startIdx: currentStreakStart,
        endIdx: i - 1,
        length: currentStreak,
        value: arr[i - 1],
      });
      currentStreak = 1;
      currentStreakStart = i;
    } else {
      currentStreak++;
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
        maxStreakRange = [currentStreakStart, i];
      }
    }
  }
  runLengths[currentStreak] = (runLengths[currentStreak] || 0) + 1;
  runSequence.push({
    runIndex: runSequence.length,
    startIdx: currentStreakStart,
    endIdx: n - 1,
    length: currentStreak,
    value: arr[n - 1],
  });

  const repeatRate = n > 1 ? 1 - shifts / (n - 1) : 0;
  const expectedRepeatRate = isDice ? 1 / 6 : 0.5;

  // 1. Shannon Entropy
  let entropy = 0;
  Object.values(frequencies).forEach((count) => {
    if (count > 0) {
      const p = count / n;
      entropy -= p * Math.log2(p);
    }
  });
  const maxTheoreticalEntropy = Math.log2(kStates);

  // 2. Bigram Entropy & Markov Transition Matrix
  const transitionCounts: number[][] = Array.from({ length: kStates }, () =>
    Array(kStates).fill(0)
  );
  const bigrams: Record<string, number> = {};
  for (let i = 0; i < n - 1; i++) {
    const a = arr[i] - stateOffset;
    const b = arr[i + 1] - stateOffset;
    if (a >= 0 && a < kStates && b >= 0 && b < kStates) {
      transitionCounts[a][b]++;
    }
    const pair = `${arr[i]}-${arr[i + 1]}`;
    bigrams[pair] = (bigrams[pair] || 0) + 1;
  }

  const transitionProbs: number[][] = transitionCounts.map((row) => {
    const rowSum = row.reduce((acc, v) => acc + v, 0);
    return row.map((v) => (rowSum > 0 ? v / rowSum : 0));
  });

  let bigramEntropy = 0;
  const totalBigrams = n - 1;
  if (totalBigrams > 0) {
    Object.values(bigrams).forEach((count) => {
      const p = count / totalBigrams;
      bigramEntropy -= p * Math.log2(p);
    });
  }
  const maxTheoreticalBigramEntropy = Math.log2(kStates * kStates);

  // 3. Running Mean & Standardized Cumulative Random Walk
  const expectedMean = isDice ? 3.5 : 0.5;
  const singleStepStd = isDice ? Math.sqrt(35 / 12) : 0.5;
  const runningMeans: number[] = [];
  const cumulativeWalk: number[] = [];
  let runningSum = 0;
  let walkVal = 0;
  for (let i = 0; i < n; i++) {
    runningSum += arr[i];
    runningMeans.push(runningSum / (i + 1));
    walkVal += (arr[i] - expectedMean) / singleStepStd;
    cumulativeWalk.push(walkVal);
  }

  // 4. Lempel-Ziv Complexity
  const dictionary = new Set<string>();
  let currentStr = '';
  let lzComplexity = 0;
  for (let i = 0; i < n; i++) {
    currentStr += arr[i];
    if (!dictionary.has(currentStr)) {
      dictionary.add(currentStr);
      lzComplexity++;
      currentStr = '';
    }
  }

  // 5. Skewness (for dice)
  let skewness = 0;
  if (isDice) {
    const mean = runningSum / n;
    const variance = arr.reduce((acc, b) => acc + (b - mean) ** 2, 0) / n;
    const stdDev = Math.sqrt(variance);
    if (stdDev > 0) {
      skewness = arr.reduce((acc, b) => acc + (b - mean) ** 3, 0) / (n * stdDev ** 3);
    }
  }

  // 6. Chi-Square Goodness-of-Fit
  const expectedCount = n / kStates;
  let chi2Stat = 0;
  Object.values(frequencies).forEach((obs) => {
    chi2Stat += (obs - expectedCount) ** 2 / expectedCount;
  });
  const df = kStates - 1;
  const chi2P = chiSquarePValue(chi2Stat, df);

  // 7. Runs Test (Wald-Wolfowitz)
  const runs = shifts + 1;
  let expectedRuns = 1;
  let runsVariance = 0;
  if (isDice) {
    // Exact for i.i.d. uniform discrete d6: shifts ~ Binomial(n-1, 5/6)
    expectedRuns = 1 + (n - 1) * (5 / 6);
    runsVariance = (n - 1) * (5 / 36);
  } else {
    // Conditional Wald-Wolfowitz for binary sequence given n0, n1
    const n0 = frequencies[0] || 0;
    const n1 = frequencies[1] || 0;
    if (n0 > 0 && n1 > 0 && n > 1) {
      expectedRuns = (2 * n0 * n1) / n + 1;
      runsVariance = (2 * n0 * n1 * (2 * n0 * n1 - n)) / (n * n * (n - 1));
    } else {
      expectedRuns = 1 + (n - 1) * 0.5;
      runsVariance = (n - 1) * 0.25;
    }
  }
  const runsStd = Math.sqrt(Math.max(1e-9, runsVariance));
  const runsZ = (runs - expectedRuns) / runsStd;
  const runsP = twoTailedNormalPValue(runsZ);

  // 8. Multi-Lag Autocorrelation (Lags 1..6)
  const autocorrelations: number[] = [];
  for (let lag = 1; lag <= 6; lag++) {
    autocorrelations.push(computeAutocorrelation(arr, lag));
  }
  const lag1Autocorr = autocorrelations[0] ?? 0;

  // 9. Repeated Subsequence Motifs (3-grams, or 4-grams for long coin sequences)
  const motifLen = !isDice && n >= 28 ? 4 : 3;
  const motifMap: Record<string, number[]> = {};
  for (let i = 0; i <= n - motifLen; i++) {
    let pat = '';
    for (let j = 0; j < motifLen; j++) {
      pat += resolvedLabels[arr[i + j] - stateOffset] ?? String(arr[i + j]);
    }
    if (!motifMap[pat]) motifMap[pat] = [];
    motifMap[pat].push(i);
  }
  const expectedMotifCount = Math.max(0.01, (n - motifLen + 1) / Math.pow(kStates, motifLen));
  const topMotifs: PatternMotif[] = Object.entries(motifMap)
    .map(([pattern, indices]) => ({
      pattern,
      count: indices.length,
      expected: expectedMotifCount,
      indices,
    }))
    .filter((m) => m.count >= 2)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // 10. Over-Alternating Zones (consecutive changes >= threshold)
  const altThreshold = isDice ? 12 : 5;
  const alternationZones: [number, number][] = [];
  let altStart = 0;
  let altCount = 1;
  for (let i = 1; i < n; i++) {
    if (arr[i] !== arr[i - 1]) {
      altCount++;
    } else {
      if (altCount >= altThreshold) {
        alternationZones.push([altStart, i - 1]);
      }
      altStart = i;
      altCount = 1;
    }
  }
  if (altCount >= altThreshold) {
    alternationZones.push([altStart, n - 1]);
  }

  // 11. Run-Length Trend Over Time (Stationarity / Fatigue & Late-Compensation Test)
  const orderedRunLens = runSequence.map((r) => r.length);
  const mRuns = orderedRunLens.length;
  const spearmanRho = computeRunOrderSpearmanRho(orderedRunLens, maxStreak);

  // OLS trend line y = intercept + slope * x (where x = 0..mRuns-1)
  let slope = 0;
  let intercept = mRuns > 0 ? n / mRuns : 1;
  if (mRuns >= 2) {
    const meanX = (mRuns - 1) / 2;
    const meanY = orderedRunLens.reduce((acc, v) => acc + v, 0) / mRuns;
    let sxy = 0;
    let sxx = 0;
    for (let i = 0; i < mRuns; i++) {
      const dx = i - meanX;
      sxy += dx * (orderedRunLens[i] - meanY);
      sxx += dx * dx;
    }
    slope = sxx > 0 ? sxy / sxx : 0;
    intercept = meanY - slope * meanX;
  }

  const splitAt = Math.max(1, Math.floor(mRuns / 2));
  const earlySlice = orderedRunLens.slice(0, splitAt);
  const lateSlice = orderedRunLens.slice(splitAt);
  const earlyMean =
    earlySlice.length > 0 ? earlySlice.reduce((a, b) => a + b, 0) / earlySlice.length : 1;
  const lateMean =
    lateSlice.length > 0 ? lateSlice.reduce((a, b) => a + b, 0) / lateSlice.length : earlyMean;
  const expectedMeanRun = isDice ? 6 / 5 : 2.0;

  const runLengthTrend: RunLengthTrend = {
    spearmanRho,
    slope,
    intercept,
    earlyMean,
    lateMean,
    expectedMeanRun,
    pValue: 1, // populated empirically via Monte Carlo in analyzeData
    direction: 'stationary',
  };

  return {
    length: n,
    sequence: arr,
    labels: resolvedLabels,
    shifts,
    repeatRate,
    expectedRepeatRate,
    maxStreak,
    maxStreakRange,
    frequencies,
    runLengths,
    entropy,
    maxTheoreticalEntropy,
    bigramEntropy,
    maxTheoreticalBigramEntropy,
    lzComplexity,
    skewness,
    runningMeans,
    cumulativeWalk,
    chiSquare: { stat: chi2Stat, pValue: chi2P, df },
    runsTest: { runs, expectedRuns, zScore: runsZ, pValue: runsP },
    autocorrelations,
    lag1Autocorr,
    transitionCounts,
    transitionProbs,
    topMotifs,
    alternationZones,
    runSequence,
    runLengthTrend,
  };
};

// --- Fast Lightweight Simulation Sampler (for 1,000 - 10,000 Monte Carlo Runs) ---

function calculateSimSample(arr: number[], currentMode: GameMode): SimSample {
  const n = arr.length;
  const isDice = currentMode === 'dice';
  const kStates = isDice ? 6 : 2;
  const offset = isDice ? 1 : 0;

  let shifts = 0;
  let currentStreak = 1;
  let maxStreak = 1;
  const freqArr = new Int32Array(kStates);
  const runLengths: Record<string, number> = {};
  const orderedRunLens: number[] = [];

  freqArr[arr[0] - offset]++;
  let sum = arr[0];

  for (let i = 1; i < n; i++) {
    const v = arr[i];
    sum += v;
    freqArr[v - offset]++;
    if (v !== arr[i - 1]) {
      shifts++;
      runLengths[currentStreak] = (runLengths[currentStreak] || 0) + 1;
      orderedRunLens.push(currentStreak);
      currentStreak = 1;
    } else {
      currentStreak++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    }
  }
  runLengths[currentStreak] = (runLengths[currentStreak] || 0) + 1;
  orderedRunLens.push(currentStreak);
  const runTrendRho = computeRunOrderSpearmanRho(orderedRunLens, maxStreak);

  // Entropy & Chi-Square
  let entropy = 0;
  let chiSquareStat = 0;
  const expCount = n / kStates;
  const frequencies: Record<string, number> = {};
  for (let s = 0; s < kStates; s++) {
    const c = freqArr[s];
    frequencies[s + offset] = c;
    if (c > 0) {
      const p = c / n;
      entropy -= p * Math.log2(p);
    }
    chiSquareStat += (c - expCount) ** 2 / expCount;
  }

  // Bigram Entropy
  const bigramCounts = new Int32Array(kStates * kStates);
  for (let i = 0; i < n - 1; i++) {
    bigramCounts[(arr[i] - offset) * kStates + (arr[i + 1] - offset)]++;
  }
  let bigramEntropy = 0;
  const totalBigrams = n - 1;
  if (totalBigrams > 0) {
    for (let i = 0; i < bigramCounts.length; i++) {
      const c = bigramCounts[i];
      if (c > 0) {
        const p = c / totalBigrams;
        bigramEntropy -= p * Math.log2(p);
      }
    }
  }

  // LZ Complexity
  const dictionary = new Set<string>();
  let currentStr = '';
  let lzComplexity = 0;
  for (let i = 0; i < n; i++) {
    currentStr += arr[i];
    if (!dictionary.has(currentStr)) {
      dictionary.add(currentStr);
      lzComplexity++;
      currentStr = '';
    }
  }

  // Lag-1 Autocorrelation
  const mean = sum / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - mean;
    den += d * d;
    if (i < n - 1) num += d * (arr[i + 1] - mean);
  }
  const lag1Autocorr = den === 0 ? 0 : num / den;
  const localVar = computeLocalWindowVariance(arr, currentMode);
  const maxGap = computeMaxReturnGap(arr, currentMode);

  return {
    shifts,
    maxStreak,
    entropy,
    bigramEntropy,
    lzComplexity,
    lag1Autocorr,
    chiSquareStat,
    runTrendRho,
    localVar,
    maxGap,
    frequencies,
    runLengths,
  };
}

export const runSimulations = (
  length: number,
  runs: number,
  currentMode: GameMode
): SimSample[] => {
  const simStats: SimSample[] = new Array(runs);
  const isDice = currentMode === 'dice';
  const arr = new Array<number>(length);

  for (let r = 0; r < runs; r++) {
    for (let i = 0; i < length; i++) {
      arr[i] = isDice ? Math.floor(Math.random() * 6) + 1 : Math.floor(Math.random() * 2);
    }
    simStats[r] = calculateSimSample(arr, currentMode);
  }
  return simStats;
};

// --- Percentile & Two-Tailed Plausibility Scoring ---

/** Mid-rank empirical percentile (0..100) so discrete ties sit accurately in the distribution */
function getMidRankPercentile(sortedArr: number[], val: number): number {
  const n = sortedArr.length;
  if (n === 0) return 50;
  let less = 0;
  let equal = 0;
  for (let i = 0; i < n; i++) {
    if (sortedArr[i] < val) less++;
    else if (sortedArr[i] === val) equal++;
    else break;
  }
  const pct = ((less + 0.5 * equal) / n) * 100;
  return Number(Math.max(0.1, Math.min(99.9, pct)).toFixed(1));
}

/**
 * Converts a two-tailed percentile (0..100, where 50 is dead-center of true randomness)
 * into a 0..100 plausibility score using a smooth central plateau:
 *  - Inside 20th–80th percentile => 85..100
 *  - Between 5th–20th or 80th–95th => 45..85
 *  - Extreme tails (<5th or >95th) => 0..45
 */
function twoTailedPlausibility(percentile: number): number {
  const distFromCenter = Math.abs(percentile - 50) / 50; // 0 (center) .. 1 (extreme tail)
  if (distFromCenter <= 0.5) {
    // 25th..75th percentile -> 88..100
    return Math.round(100 - distFromCenter * 24);
  }
  if (distFromCenter <= 0.85) {
    // 7.5th..25th or 75th..92.5th -> 50..88
    const t = (distFromCenter - 0.5) / 0.35;
    return Math.round(88 - t * 38);
  }
  // Extreme <7.5th or >92.5th -> 5..50
  const t = Math.min(1, (distFromCenter - 0.85) / 0.15);
  return Math.round(50 - t * 45);
}

/**
 * Chi-square plausibility: penalizes both extreme imbalance (high chi2, p < 0.05)
 * AND suspiciously uncanny over-balancing (p > 0.95) for sufficiently long sequences (n >= 20).
 */
function balancePlausibility(chi2P: number, n: number): number {
  if (chi2P < 0.05) {
    return Math.max(5, Math.round((chi2P / 0.05) * 48));
  }
  if (n >= 24 && chi2P > 0.94) {
    // Humans famously over-balance counts so chi2 is eerily close to 0
    const excess = (chi2P - 0.94) / 0.06;
    return Math.max(35, Math.round(82 - excess * 42));
  }
  // Normal healthy range
  const centered = 1 - Math.abs(chi2P - 0.5) * 0.45;
  return Math.round(Math.min(100, Math.max(68, centered * 100)));
}

export const analyzeData = (
  user: UserStats,
  sims: SimSample[],
  currentMode: GameMode,
  keystrokeSamples: KeystrokeSample[] = []
): AnalysisResults => {
  const shiftArr = sims.map((s) => s.shifts).sort((a, b) => a - b);
  const streakArr = sims.map((s) => s.maxStreak).sort((a, b) => a - b);
  const entropyArr = sims.map((s) => s.entropy).sort((a, b) => a - b);
  const bigramArr = sims.map((s) => s.bigramEntropy).sort((a, b) => a - b);
  const lzArr = sims.map((s) => s.lzComplexity).sort((a, b) => a - b);
  const autocorrArr = sims.map((s) => s.lag1Autocorr).sort((a, b) => a - b);
  const chi2Arr = sims.map((s) => s.chiSquareStat).sort((a, b) => a - b);
  const runTrendArr = sims.map((s) => s.runTrendRho).sort((a, b) => a - b);
  const localVarArr = sims.map((s) => s.localVar).sort((a, b) => a - b);
  const maxGapArr = sims.map((s) => s.maxGap).sort((a, b) => a - b);

  // Exact two-tailed Monte Carlo p-value for run-length trend over time
  const absUserRho = Math.abs(user.runLengthTrend.spearmanRho);
  let extremeTrendCount = 0;
  for (let i = 0; i < sims.length; i++) {
    if (Math.abs(sims[i].runTrendRho) >= absUserRho - 1e-12) {
      extremeTrendCount++;
    }
  }
  const runTrendPValue =
    user.runSequence.length < 4
      ? 1
      : Math.max(1 / sims.length, Math.min(1, extremeTrendCount / sims.length));

  const runTrendDirection: RunLengthTrend['direction'] =
    runTrendPValue < 0.1
      ? user.runLengthTrend.spearmanRho > 0
        ? 'increasing'
        : 'decreasing'
      : 'stationary';

  const userLocalVar = computeLocalWindowVariance(user.sequence, currentMode);
  const userMaxGap = computeMaxReturnGap(user.sequence, currentMode);

  const percentiles = {
    shifts: getMidRankPercentile(shiftArr, user.shifts),
    streaks: getMidRankPercentile(streakArr, user.maxStreak),
    entropy: getMidRankPercentile(entropyArr, user.entropy),
    bigramEntropy: getMidRankPercentile(bigramArr, user.bigramEntropy),
    lz: getMidRankPercentile(lzArr, user.lzComplexity),
    lag1Autocorr: getMidRankPercentile(autocorrArr, user.lag1Autocorr),
    chiSquare: getMidRankPercentile(chi2Arr, user.chiSquare.stat),
    runTrend: getMidRankPercentile(runTrendArr, user.runLengthTrend.spearmanRho),
    localVar: getMidRankPercentile(localVarArr, userLocalVar),
    maxGap: getMidRankPercentile(maxGapArr, userMaxGap),
  };

  const extended = computeExtendedStats({
    sequence: user.sequence,
    labels: user.labels,
    mode: currentMode,
    cumulativeWalk: user.cumulativeWalk,
    simLocalVars: localVarArr,
    simMaxGaps: maxGapArr,
    localVarPercentile: percentiles.localVar,
    maxGapPercentile: percentiles.maxGap,
    keystrokeSamples,
  });

  const enrichedUser: UserStats = {
    ...user,
    runLengthTrend: {
      ...user.runLengthTrend,
      pValue: runTrendPValue,
      direction: runTrendDirection,
    },
    extended,
  };

  // Expected run lengths across simulations
  const expectedRunLengths: Record<string, number> = {};
  sims.forEach((sim) => {
    Object.entries(sim.runLengths).forEach(([len, count]) => {
      expectedRunLengths[len] = (expectedRunLengths[len] || 0) + count;
    });
  });
  Object.keys(expectedRunLengths).forEach((k) => {
    expectedRunLengths[k] = expectedRunLengths[k] / sims.length;
  });

  // 5 Radar Dimensions (0..100) incorporating the extended bias suite
  const rawBalanceScore = balancePlausibility(user.chiSquare.pValue, user.length);
  const localBalancePlaus = twoTailedPlausibility(percentiles.localVar);
  const balanceScore = Math.round(rawBalanceScore * 0.68 + localBalancePlaus * 0.32);

  const mindReaderPenalty =
    extended.mindReader.pValue < 0.01
      ? 35
      : extended.mindReader.pValue < 0.05
        ? 18
        : 0;
  const independenceScore = Math.max(
    5,
    Math.round(
      twoTailedPlausibility(percentiles.shifts) * 0.55 +
        twoTailedPlausibility(percentiles.lag1Autocorr) * 0.25 +
        twoTailedPlausibility(percentiles.maxGap) * 0.2 -
        mindReaderPenalty * 0.5
    )
  );
  const streakScore = Math.round(
    twoTailedPlausibility(percentiles.streaks) * 0.72 +
      twoTailedPlausibility(percentiles.runTrend) * 0.28
  );
  const serialPenalty = extended.serialPattern.pValue < 0.05 ? 16 : 0;
  const unpredictabilityScore = Math.max(
    5,
    Math.round(twoTailedPlausibility(percentiles.bigramEntropy) - mindReaderPenalty * 0.65 - serialPenalty)
  );
  const spectralPenalty = extended.spectral.pValue < 0.05 ? 18 : 0;
  const complexityScore = Math.max(
    5,
    Math.round(twoTailedPlausibility(percentiles.lz) - spectralPenalty)
  );

  const radarDimensions: RadarDimension[] = [
    {
      key: 'balance',
      label: 'Balance',
      score: balanceScore,
      summary:
        user.chiSquare.pValue < 0.05
          ? 'Heavily skewed distribution'
          : user.length >= 24 && user.chiSquare.pValue > 0.94
            ? 'Suspiciously over-balanced'
            : 'Natural outcome spread',
    },
    {
      key: 'independence',
      label: 'Independence',
      score: independenceScore,
      summary:
        percentiles.shifts > 90
          ? 'Alternating too often'
          : percentiles.shifts < 10
            ? 'Clumping too heavily'
            : 'Natural transition rhythm',
    },
    {
      key: 'streakRealism',
      label: 'Streaks',
      score: streakScore,
      summary:
        runTrendDirection === 'increasing'
          ? 'Streaks grew longer over time'
          : runTrendDirection === 'decreasing'
            ? 'Streaks shrank over time'
            : percentiles.streaks < 12
              ? 'Avoiding natural streaks'
              : percentiles.streaks > 93
                ? 'Unusually long streak'
                : 'Stationary, realistic runs',
    },
    {
      key: 'unpredictability',
      label: 'Pair Flow',
      score: unpredictabilityScore,
      summary:
        percentiles.bigramEntropy < 12
          ? 'Predictable state pairs'
          : 'Unpredictable state pairs',
    },
    {
      key: 'complexity',
      label: 'Complexity',
      score: complexityScore,
      summary:
        percentiles.lz < 12
          ? 'Repeating mental motifs'
          : 'Rich non-repeating structure',
    },
  ];

  // Overall composite score: weighted mean tempered by worst weak-link tell
  const weightedMean =
    balanceScore * 0.18 +
    independenceScore * 0.28 +
    streakScore * 0.18 +
    unpredictabilityScore * 0.18 +
    complexityScore * 0.18;
  const minDim = Math.min(
    balanceScore,
    independenceScore,
    streakScore,
    unpredictabilityScore,
    complexityScore
  );
  // If any single test screams "human bias", pull overall score down honestly
  const overallScore = Math.round(weightedMean * 0.72 + minDim * 0.28);

  const classification: AnalysisResults['classification'] =
    overallScore >= 72
      ? 'Likely True Random'
      : overallScore >= 48
        ? 'Borderline / Subtle Bias'
        : 'Human Pattern Detected';

  // Build Specific Forensic Tells
  const tells: ForensicTell[] = [];
  const ciBound = 1.96 / Math.sqrt(user.length);

  // 1. Gambler's Fallacy / Alternation Bias
  if (percentiles.shifts > 90 || user.lag1Autocorr < -ciBound) {
    tells.push({
      id: 'gamblers-fallacy',
      severity: 'bias',
      title: "Gambler's Fallacy (Alternation Bias)",
      metricTag: `r₁ = ${user.lag1Autocorr.toFixed(2)} · ${percentiles.shifts}th %ile shifts`,
      detail: `You switched outcomes ${user.shifts} times (repeat rate ${(user.repeatRate * 100).toFixed(1)}% vs ${(user.expectedRepeatRate * 100).toFixed(1)}% expected). Humans instinctively avoid repeating the previous symbol because repeats don't "feel" random.`,
    });
  } else if (percentiles.shifts < 10 || user.lag1Autocorr > ciBound) {
    tells.push({
      id: 'sticky-clustering',
      severity: 'bias',
      title: 'Over-Clustering / Sticky Runs',
      metricTag: `r₁ = +${user.lag1Autocorr.toFixed(2)} · ${percentiles.shifts}th %ile shifts`,
      detail: `You repeated consecutive values ${(user.repeatRate * 100).toFixed(1)}% of the time (expected ${(user.expectedRepeatRate * 100).toFixed(1)}%), creating artificially long blocks rather than organic jitter.`,
    });
  } else {
    tells.push({
      id: 'independence-pass',
      severity: 'pass',
      title: 'Independent Transitions',
      metricTag: `Z = ${user.runsTest.zScore >= 0 ? '+' : ''}${user.runsTest.zScore.toFixed(2)} · p = ${user.runsTest.pValue.toFixed(2)}`,
      detail: `Your switch rate (${user.shifts} shifts) and lag-1 autocorrelation (${user.lag1Autocorr.toFixed(2)}) sit squarely inside true random expectations.`,
    });
  }

  // 2. Streak Avoidance / Unnatural Runs
  if (percentiles.streaks < 12) {
    tells.push({
      id: 'streak-avoidance',
      severity: 'bias',
      title: 'Streak Avoidance',
      metricTag: `Max streak ${user.maxStreak} · ${percentiles.streaks}th %ile`,
      detail: `Your longest identical run was only ${user.maxStreak}. Real random sequences of length ${user.length} almost always produce longer clumps by pure chance.`,
    });
  } else if (percentiles.streaks > 95) {
    tells.push({
      id: 'forced-streak',
      severity: 'caution',
      title: 'Extreme Streak Outlier',
      metricTag: `Max streak ${user.maxStreak} · ${percentiles.streaks}th %ile`,
      detail: `A run of ${user.maxStreak} identical outcomes is rarer than 95% of random trials of this length—either wild luck or an intentional fake streak.`,
    });
  }

  // 2b. Run-Length Escalation / Fatigue Drift Over Time
  if (runTrendDirection === 'increasing') {
    tells.push({
      id: 'run-escalation-bias',
      severity: runTrendPValue < 0.05 ? 'bias' : 'caution',
      title: 'Escalating Streak Drift (Fatigue / Late Compensation)',
      metricTag: `ρ = +${enrichedUser.runLengthTrend.spearmanRho.toFixed(2)} · p = ${runTrendPValue.toFixed(3)}`,
      detail: `Your streaks grew noticeably longer over time (first-half avg ${enrichedUser.runLengthTrend.earlyMean.toFixed(2)} → second-half avg ${enrichedUser.runLengthTrend.lateMean.toFixed(2)}). Humans often start cautiously alternating, then get "stickier" from cognitive fatigue or add longer streaks later to look more random.`,
    });
  } else if (runTrendDirection === 'decreasing') {
    tells.push({
      id: 'run-decay-bias',
      severity: runTrendPValue < 0.05 ? 'bias' : 'caution',
      title: 'Shrinking Streak Drift (Late Over-Correction)',
      metricTag: `ρ = ${enrichedUser.runLengthTrend.spearmanRho.toFixed(2)} · p = ${runTrendPValue.toFixed(3)}`,
      detail: `Your streaks grew shorter as the sequence progressed (first-half avg ${enrichedUser.runLengthTrend.earlyMean.toFixed(2)} → second-half avg ${enrichedUser.runLengthTrend.lateMean.toFixed(2)}), suggesting tighter manual alternation near the end.`,
    });
  }

  // 3. Distribution Balance (Over-balanced vs Skewed)
  if (user.chiSquare.pValue < 0.05) {
    tells.push({
      id: 'skewed-dist',
      severity: 'bias',
      title: 'Biased Outcome Preference',
      metricTag: `χ² = ${user.chiSquare.stat.toFixed(2)} · p = ${user.chiSquare.pValue.toFixed(3)}`,
      detail: `Your counts deviate significantly from a fair ${currentMode === 'coin' ? '50/50 coin' : 'uniform 6-sided die'}. Subconscious favorite choices often tilt human output.`,
    });
  } else if (user.length >= 24 && user.chiSquare.pValue > 0.94) {
    tells.push({
      id: 'over-balanced',
      severity: 'caution',
      title: 'Uncanny Over-Balancing',
      metricTag: `χ² = ${user.chiSquare.stat.toFixed(2)} · p = ${user.chiSquare.pValue.toFixed(2)}`,
      detail: `Your symbol frequencies are almost too perfect. People subconsciously keep mental tally and "correct" imbalances, producing cleaner ratios than real chance usually allows.`,
    });
  } else {
    tells.push({
      id: 'balance-pass',
      severity: 'pass',
      title: 'Plausible Outcome Balance',
      metricTag: `χ² = ${user.chiSquare.stat.toFixed(2)} · p = ${user.chiSquare.pValue.toFixed(2)}`,
      detail: `The overall frequency distribution shows natural statistical wobble without excessive bias or artificial symmetry.`,
    });
  }

  // 4. Higher-Lag Mental Loops (Lags 2..6)
  let strongestLoopLag = -1;
  let strongestLoopVal = 0;
  for (let i = 1; i < user.autocorrelations.length; i++) {
    if (Math.abs(user.autocorrelations[i]) > Math.abs(strongestLoopVal)) {
      strongestLoopVal = user.autocorrelations[i];
      strongestLoopLag = i + 1;
    }
  }
  if (strongestLoopLag > 0 && Math.abs(strongestLoopVal) > ciBound * 1.15) {
    tells.push({
      id: 'rhythmic-loop',
      severity: 'caution',
      title: `Rhythmic ${strongestLoopLag}-Step Echo`,
      metricTag: `Lag-${strongestLoopLag} r = ${strongestLoopVal >= 0 ? '+' : ''}${strongestLoopVal.toFixed(2)}`,
      detail: `Your sequence echoes itself every ${strongestLoopLag} entries. Working memory tends to fall into short rhythmic cadences when improvising.`,
    });
  }

  // 5. Pattern Compressibility (LZ)
  if (percentiles.lz < 10) {
    tells.push({
      id: 'low-lz',
      severity: 'bias',
      title: 'Recycled Micro-Patterns',
      metricTag: `LZ = ${user.lzComplexity} · ${percentiles.lz}th %ile`,
      detail: `Lempel-Ziv complexity is unusually low—your brain recycled the same short building blocks${user.topMotifs[0] ? ` (especially "${user.topMotifs[0].pattern}" ×${user.topMotifs[0].count})` : ''}.`,
    });
  }

  // 6. Online Mind-Reader Predictability
  if (extended.mindReader.status === 'predictable') {
    tells.push({
      id: 'mind-reader-hit',
      severity: extended.mindReader.pValue < 0.01 ? 'bias' : 'caution',
      title: 'Predictable Personal Habits (Mind-Reader Hit)',
      metricTag: `${(extended.mindReader.accuracy * 100).toFixed(1)}% hit rate vs ${(extended.mindReader.chanceBaseline * 100).toFixed(1)}% chance · p = ${extended.mindReader.pValue.toFixed(3)}`,
      detail: `Mr. Random's online predictor learned your habits as you went and correctly guessed ${extended.mindReader.correctPredictions} of ${extended.mindReader.totalPredictions} upcoming symbols.`,
    });
  }

  // 7. Local Window Over-Balancing (Law of Small Numbers)
  if (extended.localBalance.status === 'over-balanced') {
    tells.push({
      id: 'local-over-balance',
      severity: 'bias',
      title: 'Law of Small Numbers (Local Over-Balancing)',
      metricTag: `Window σ = ${extended.localBalance.observedStd.toFixed(3)} vs ${extended.localBalance.expectedStd.toFixed(3)} · ${percentiles.localVar}th %ile`,
      detail: `Every sliding ${extended.localBalance.windowSize}-step chunk stayed artificially close to the center. Real randomness frequently produces lopsided short windows.`,
    });
  }

  // 8. Forced Coverage / Gap Drought Avoidance
  if (extended.gapCoverage.status === 'forced-coverage') {
    tells.push({
      id: 'forced-coverage',
      severity: 'bias',
      title: 'Forced Coverage (Shortened Dry Spells)',
      metricTag: `Max gap ${extended.gapCoverage.maxGap} vs ${extended.gapCoverage.expectedMaxGap.toFixed(1)} exp · ${percentiles.maxGap}th %ile`,
      detail: `You didn't let symbols stay absent long enough. People mentally track "overdue" outcomes and force them back in far sooner than chance would.`,
    });
  }

  // 9. Dice-Specific Step/Counting & Edge Avoidance
  if (extended.diceSteps && extended.diceSteps.status !== 'natural') {
    tells.push({
      id: 'dice-step-bias',
      severity: 'bias',
      title:
        extended.diceSteps.status === 'counting-bias'
          ? 'Sequential Counting Bias (±1 Steps)'
          : 'Adjacent-Number Avoidance',
      metricTag: `±1 steps: ${(extended.diceSteps.adjacentRate * 100).toFixed(1)}% vs 27.8% · p = ${extended.diceSteps.pValue.toFixed(3)}`,
      detail:
        extended.diceSteps.status === 'counting-bias'
          ? `You slipped into ascending/descending step habits (${extended.diceSteps.countingTriples} counting triples like 2-3-4 or 5-4-3).`
          : `You actively avoided picking adjacent faces (±1), making artificially wide jumps across the die.`,
    });
  }

  if (extended.edgeBias && extended.edgeBias.status === 'edge-avoidance') {
    tells.push({
      id: 'edge-avoidance',
      severity: 'caution',
      title: 'Endpoint / Edge Avoidance (1 & 6)',
      metricTag: `Edges: ${(extended.edgeBias.edgeRate * 100).toFixed(1)}% vs 33.3% · p = ${extended.edgeBias.pValue.toFixed(3)}`,
      detail: `You favored middle numbers (2–5) and under-selected extreme faces (1 and 6), a classic human "center bias."`,
    });
  }

  // 10. Hidden Spectral Periodicity
  if (extended.spectral.status === 'periodic') {
    tells.push({
      id: 'spectral-rhythm',
      severity: 'caution',
      title: `Hidden Periodic Cadence (~${extended.spectral.peakPeriod.toFixed(1)}-Step Rhythm)`,
      metricTag: `Peak ${extended.spectral.peakPower.toFixed(1)}× noise · p = ${extended.spectral.pValue.toFixed(3)}`,
      detail: `Fourier spectral analysis detected a repeating rhythm every ~${extended.spectral.peakPeriod.toFixed(1)} entries above the 95% white-noise ceiling.`,
    });
  }

  // 11. End-Game Correction
  if (extended.endGameBias.status === 'over-correcting') {
    tells.push({
      id: 'endgame-correction',
      severity: 'caution',
      title: 'End-Game Balance Steering',
      metricTag: `Pull Z = +${extended.endGameBias.pullZ.toFixed(2)} · p = ${extended.endGameBias.pValue.toFixed(3)}`,
      detail: `In the final 20% of your sequence, you steered strongly back toward 0 drift—likely trying to "even up" your total before finishing.`,
    });
  }

  // 12. Live Keystroke Hesitation
  if (extended.keystrokeTiming.available && extended.keystrokeTiming.pValue < 0.08 && extended.keystrokeTiming.diffMs > 25) {
    tells.push({
      id: 'keystroke-hesitation',
      severity: 'caution',
      title: 'Repeat Hesitation (Keystroke Timing)',
      metricTag: `+${Math.round(extended.keystrokeTiming.diffMs)}ms slower on repeats · p = ${extended.keystrokeTiming.pValue.toFixed(3)}`,
      detail: `You paused noticeably longer before repeating a symbol (${Math.round(extended.keystrokeTiming.repeatAvgMs)}ms) than before switching (${Math.round(extended.keystrokeTiming.switchAvgMs)}ms).`,
    });
  }

  // Narrative Verdict from Mr. Random
  let verdict =
    "Impressive sleight of hand—Mr. Random can't reliably separate your sequence from pure mathematical chance. Either you have uncanny chaos intuition, or you flipped a real coin.";

  if (classification === 'Human Pattern Detected') {
    if (percentiles.shifts > 90 || user.lag1Autocorr < -ciBound) {
      verdict =
        "Caught red-handed! Mr. Random spotted classic Gambler's Fallacy—you alternated far too eagerly because consecutive repeats feel unnatural to the human brain.";
    } else if (percentiles.streaks < 12) {
      verdict =
        'Caught! Your streaks are suspiciously short. True randomness loves awkward clumps, while humans rush to break them up before they look "too patterned."';
    } else if (user.chiSquare.pValue < 0.05) {
      verdict =
        'Caught! Your outcome distribution leans too heavily toward preferred choices—far beyond normal statistical luck.';
    } else if (percentiles.lz < 10) {
      verdict =
        'Caught! Your sequence is overly compressible—your subconscious kept recycling the same familiar mental motifs.';
    } else if (runTrendDirection === 'increasing' && runTrendPValue < 0.05) {
      verdict =
        'Caught! Your streaks drifted steadily longer over time—a classic human tell caused by cognitive fatigue or late-stage streak compensation after starting out too cautious.';
    } else if (percentiles.shifts < 10) {
      verdict =
        'Caught! Too few transitions—you clustered outcomes into deliberate blocks rather than letting independent chance wander.';
    } else {
      verdict =
        'Caught! Across multiple forensic signals, your sequence carries clear fingerprints of human improvisation rather than raw chance.';
    }
  } else if (classification === 'Borderline / Subtle Bias') {
    if (user.length >= 24 && user.chiSquare.pValue > 0.94) {
      verdict =
        'Almost fooled Mr. Random—but your totals are eerily well-balanced. Real chance drifts messier than your careful mental ledger.';
    } else {
      verdict =
        'A close duel! Parts of your sequence mimic genuine chance well, but subtle human fingerprints show up in the detailed forensic charts below.';
    }
  }

  const simMeanLocalVar = localVarArr.reduce((a, b) => a + b, 0) / sims.length;
  const simAverages = {
    shifts: (shiftArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    maxStreak: (streakArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    entropy: (entropyArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(3),
    bigramEntropy: (bigramArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(3),
    lzComplexity: (lzArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    lag1Autocorr: (autocorrArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(3),
    chiSquareStat: (chi2Arr.reduce((a, b) => a + b, 0) / sims.length).toFixed(2),
    runTrendRho: (runTrendArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(3),
    localStd: Math.sqrt(Math.max(0, simMeanLocalVar)).toFixed(3),
    maxGap: (maxGapArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    frequencies: (currentMode === 'dice'
      ? { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
      : { 0: 0, 1: 0 }) as Record<string, number | string>,
    expectedRunLengths,
  };

  if (currentMode === 'dice') {
    for (let i = 1; i <= 6; i++) {
      const sum = sims.reduce((acc, sim) => acc + (sim.frequencies[i] || 0), 0);
      simAverages.frequencies[i] = (sum / sims.length).toFixed(1);
    }
  } else {
    for (let i = 0; i <= 1; i++) {
      const sum = sims.reduce((acc, sim) => acc + (sim.frequencies[i] || 0), 0);
      simAverages.frequencies[i] = (sum / sims.length).toFixed(1);
    }
  }

  return {
    mode: currentMode,
    simRuns: sims.length,
    user: enrichedUser,
    extended,
    simulations: {
      shiftData: shiftArr,
      streakData: streakArr,
      lzData: lzArr,
      autocorrData: autocorrArr,
      runTrendData: runTrendArr,
      averages: simAverages,
    },
    percentiles,
    overallScore,
    classification,
    radarDimensions,
    tells,
    verdict,
  };
};
