import {
  GameMode,
  ExtendedStats,
  LocalBalanceStats,
  GapCoverageStats,
  DiceStepStats,
  EdgeBiasStats,
  MindReaderStats,
  SerialPatternStats,
  SpectralStats,
  EndGameBiasStats,
  KeystrokeTimingStats,
  KeystrokeSample,
} from '../types';

// --- Shared Probability Helpers ---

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

export function normalTwoTailedP(z: number): number {
  if (!isFinite(z)) return 1;
  return Math.max(0, Math.min(1, 1 - erf(Math.abs(z) / Math.SQRT2)));
}

export function normalUpperTailP(z: number): number {
  if (!isFinite(z)) return 0.5;
  return Math.max(0, Math.min(1, 0.5 * (1 - erf(z / Math.SQRT2))));
}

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
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  const zm = z - 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (zm + i);
  const t = zm + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (zm + 0.5) * Math.log(t) - t + Math.log(x);
}

export function chiSquareUpperP(chi2: number, df: number): number {
  if (chi2 <= 0) return 1;
  if (!isFinite(chi2)) return 0;
  const a = df / 2;
  const x = chi2 / 2;
  if (x < a + 1) {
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

// --- Fast Helpers Shared with Monte Carlo Loop ---

export function getLocalWindowSize(n: number, mode: GameMode): number {
  if (mode === 'dice') {
    return Math.min(8, Math.max(5, Math.floor(n / 5)));
  }
  return Math.min(10, Math.max(5, Math.floor(n / 4)));
}

export function computeLocalWindowVariance(arr: number[], mode: GameMode): number {
  const n = arr.length;
  const w = getLocalWindowSize(n, mode);
  const count = n - w + 1;
  if (count < 2) return 0;

  let winSum = 0;
  for (let i = 0; i < w; i++) winSum += arr[i];

  const means = new Float64Array(count);
  means[0] = winSum / w;
  let totalMean = means[0];
  for (let i = 1; i < count; i++) {
    winSum += arr[i + w - 1] - arr[i - 1];
    const m = winSum / w;
    means[i] = m;
    totalMean += m;
  }
  const avg = totalMean / count;
  let sq = 0;
  for (let i = 0; i < count; i++) {
    const d = means[i] - avg;
    sq += d * d;
  }
  return sq / count;
}

export function computeMaxReturnGap(arr: number[], mode: GameMode): number {
  const kStates = mode === 'dice' ? 6 : 2;
  const offset = mode === 'dice' ? 1 : 0;
  const lastSeen = new Int32Array(kStates).fill(-1);
  let maxGap = 1;

  for (let i = 0; i < arr.length; i++) {
    const idx = arr[i] - offset;
    if (lastSeen[idx] !== -1) {
      const gap = i - lastSeen[idx];
      if (gap > maxGap) maxGap = gap;
    }
    lastSeen[idx] = i;
  }
  return maxGap;
}

// --- 1. Local Representativeness / Sliding-Window Variance ---

function computeLocalBalance(
  arr: number[],
  mode: GameMode,
  simLocalVars: number[],
  percentile: number
): LocalBalanceStats {
  const n = arr.length;
  const windowSize = getLocalWindowSize(n, mode);
  const windowMeans: number[] = [];
  let winSum = 0;
  for (let i = 0; i < windowSize; i++) winSum += arr[i];
  windowMeans.push(winSum / windowSize);
  for (let i = 1; i <= n - windowSize; i++) {
    winSum += arr[i + windowSize - 1] - arr[i - 1];
    windowMeans.push(winSum / windowSize);
  }

  const obsVar = computeLocalWindowVariance(arr, mode);
  const simMeanVar =
    simLocalVars.length > 0
      ? simLocalVars.reduce((a, b) => a + b, 0) / simLocalVars.length
      : (mode === 'dice' ? 35 / 12 : 0.25) / windowSize;

  const observedStd = Math.sqrt(obsVar);
  const expectedStd = Math.sqrt(Math.max(1e-9, simMeanVar));
  const varianceRatio = simMeanVar > 0 ? obsVar / simMeanVar : 1;

  const status: LocalBalanceStats['status'] =
    percentile <= 8 ? 'over-balanced' : percentile >= 94 ? 'volatile' : 'natural';

  return {
    windowSize,
    windowMeans,
    observedStd,
    expectedStd,
    varianceRatio,
    percentile,
    status,
  };
}

// --- 2. Forced Coverage / Gap & Coupon-Collector Test ---

function computeGapCoverage(
  arr: number[],
  mode: GameMode,
  labels: string[],
  simMaxGaps: number[],
  maxGapPercentile: number
): GapCoverageStats {
  const isDice = mode === 'dice';
  const kStates = isDice ? 6 : 2;
  const offset = isDice ? 1 : 0;
  const p = 1 / kStates;

  const lastSeen = new Int32Array(kStates).fill(-1);
  const perSymbolMax = new Int32Array(kStates).fill(0);
  const gaps: number[] = [];

  for (let i = 0; i < arr.length; i++) {
    const idx = arr[i] - offset;
    if (lastSeen[idx] !== -1) {
      const gap = i - lastSeen[idx];
      gaps.push(gap);
      if (gap > perSymbolMax[idx]) perSymbolMax[idx] = gap;
    } else if (i + 1 > perSymbolMax[idx]) {
      // Initial waiting period before first appearance
      perSymbolMax[idx] = i + 1;
    }
    lastSeen[idx] = i;
  }

  // Also check trailing drought at the end of sequence for per-symbol drought readout
  for (let s = 0; s < kStates; s++) {
    const trailing = lastSeen[s] === -1 ? arr.length : arr.length - 1 - lastSeen[s];
    if (trailing > perSymbolMax[s]) perSymbolMax[s] = trailing;
  }

  const maxGap = gaps.length > 0 ? Math.max(...gaps) : 1;
  const meanGap = gaps.length > 0 ? gaps.reduce((a, b) => a + b, 0) / gaps.length : 1 / p;
  const gapVar =
    gaps.length > 1
      ? gaps.reduce((acc, g) => acc + (g - meanGap) ** 2, 0) / gaps.length
      : 0;
  const gapStd = Math.sqrt(gapVar);

  const expectedMeanGap = 1 / p;
  const expectedGapStd = Math.sqrt((1 - p) / (p * p));
  const expectedMaxGap =
    simMaxGaps.length > 0
      ? simMaxGaps.reduce((a, b) => a + b, 0) / simMaxGaps.length
      : expectedMeanGap;

  // Build gap histogram up to cap (with last bin = cap+)
  const cap = isDice ? 14 : 6;
  const obsBins = new Int32Array(cap + 1);
  gaps.forEach((g) => {
    obsBins[Math.min(cap, g)]++;
  });

  const totalGaps = Math.max(1, gaps.length);
  const gapHistogram: { gap: number; observed: number; expected: number }[] = [];
  for (let g = 1; g <= cap; g++) {
    const prob = g < cap ? p * Math.pow(1 - p, g - 1) : Math.pow(1 - p, cap - 1);
    gapHistogram.push({
      gap: g,
      observed: obsBins[g],
      expected: totalGaps * prob,
    });
  }

  // Coupon-collector cycles (steps needed to collect all k distinct states)
  const couponCycles: number[] = [];
  let seenMask = 0;
  const fullMask = (1 << kStates) - 1;
  let cycleLen = 0;
  for (let i = 0; i < arr.length; i++) {
    seenMask |= 1 << (arr[i] - offset);
    cycleLen++;
    if (seenMask === fullMask) {
      couponCycles.push(cycleLen);
      seenMask = 0;
      cycleLen = 0;
    }
  }

  // Expected coupon collector time = k * H_k
  let harmonic = 0;
  for (let i = 1; i <= kStates; i++) harmonic += 1 / i;
  const expectedCouponTime = kStates * harmonic;
  const meanCouponTime =
    couponCycles.length > 0
      ? couponCycles.reduce((a, b) => a + b, 0) / couponCycles.length
      : null;

  const status: GapCoverageStats['status'] =
    maxGapPercentile <= 10 || (meanCouponTime !== null && isDice && meanCouponTime < expectedCouponTime * 0.68)
      ? 'forced-coverage'
      : maxGapPercentile >= 95
        ? 'long-drought'
        : 'natural';

  return {
    meanGap,
    expectedMeanGap,
    maxGap,
    expectedMaxGap,
    gapStd,
    expectedGapStd,
    gapHistogram,
    perSymbolMaxGap: labels.map((label, idx) => ({
      label,
      maxGap: perSymbolMax[idx] || 0,
    })),
    couponCycles,
    meanCouponTime,
    expectedCouponTime,
    maxGapPercentile,
    status,
  };
}

// --- 3. Counting & Step-Size Bias (Dice Mode) ---

function computeDiceSteps(arr: number[]): DiceStepStats {
  const n = arr.length;
  const m = Math.max(1, n - 1);
  const obs = [0, 0, 0, 0, 0, 0];
  for (let i = 1; i < n; i++) {
    const d = Math.abs(arr[i] - arr[i - 1]);
    if (d >= 0 && d <= 5) obs[d]++;
  }

  // Exact probabilities for |X_i - X_{i-1}| on fair d6
  const probs = [6 / 36, 10 / 36, 8 / 36, 6 / 36, 4 / 36, 2 / 36];
  let chi2Stat = 0;
  const stepCounts = obs.map((observed, step) => {
    const expected = m * probs[step];
    chi2Stat += (observed - expected) ** 2 / Math.max(1e-6, expected);
    return { step, observed, expected };
  });
  const pValue = chiSquareUpperP(chi2Stat, 5);

  const adjacentRate = obs[1] / m;
  const expectedAdjacentRate = 10 / 36;

  // Monotonic +-1 counting triples (e.g. 1-2-3, 4-5-6, 5-4-3)
  let countingTriples = 0;
  for (let i = 2; i < n; i++) {
    const d1 = arr[i - 1] - arr[i - 2];
    const d2 = arr[i] - arr[i - 1];
    if ((d1 === 1 && d2 === 1) || (d1 === -1 && d2 === -1)) {
      countingTriples++;
    }
  }
  const expectedCountingTriples = Math.max(0, n - 2) * (8 / 216);

  // Turning points (strict local peaks or troughs)
  let turningPoints = 0;
  for (let i = 1; i < n - 1; i++) {
    if (
      (arr[i] > arr[i - 1] && arr[i] > arr[i + 1]) ||
      (arr[i] < arr[i - 1] && arr[i] < arr[i + 1])
    ) {
      turningPoints++;
    }
  }
  // Exact probability of strict turning point on discrete uniform 1..6:
  // Sum_{k=1..6} [((k-1)/6)^2 + ((6-k)/6)^2] / 6 = (0+1+4+9+16+25)*2 / 216 = 110/216
  const expectedTurningPoints = Math.max(0, n - 2) * (110 / 216);

  const status: DiceStepStats['status'] =
    (pValue < 0.05 && adjacentRate > expectedAdjacentRate * 1.25) ||
    countingTriples >= Math.max(3, expectedCountingTriples * 2.8)
      ? 'counting-bias'
      : pValue < 0.05 && adjacentRate < expectedAdjacentRate * 0.72
        ? 'adjacent-avoidance'
        : 'natural';

  return {
    stepCounts,
    adjacentRate,
    expectedAdjacentRate,
    countingTriples,
    expectedCountingTriples,
    turningPoints,
    expectedTurningPoints,
    chi2Stat,
    pValue,
    status,
  };
}

// --- 4. Endpoint / Edge Avoidance (Dice Mode) ---

function computeEdgeBias(arr: number[]): EdgeBiasStats {
  const n = arr.length;
  let edgeCount = 0;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (arr[i] === 1 || arr[i] === 6) edgeCount++;
    sum += arr[i];
  }
  const expectedEdgeRate = 1 / 3;
  const expectedEdgeCount = n * expectedEdgeRate;
  const edgeRate = edgeCount / n;
  const sd = Math.sqrt(n * expectedEdgeRate * (1 - expectedEdgeRate));
  const zScore = sd > 0 ? (edgeCount - expectedEdgeCount) / sd : 0;
  const pValue = normalTwoTailedP(zScore);

  // Sample excess kurtosis vs exact discrete uniform d6 (-1.2686)
  const mean = sum / n;
  let m2 = 0;
  let m4 = 0;
  for (let i = 0; i < n; i++) {
    const d = arr[i] - mean;
    const d2 = d * d;
    m2 += d2;
    m4 += d2 * d2;
  }
  m2 /= n;
  m4 /= n;
  const excessKurtosis = m2 > 0 ? m4 / (m2 * m2) - 3 : 0;
  const expectedKurtosis = -1.2686;

  const status: EdgeBiasStats['status'] =
    pValue < 0.08 && zScore < 0
      ? 'edge-avoidance'
      : pValue < 0.08 && zScore > 0
        ? 'edge-heavy'
        : 'natural';

  return {
    edgeCount,
    expectedEdgeCount,
    edgeRate,
    expectedEdgeRate,
    zScore,
    pValue,
    excessKurtosis,
    expectedKurtosis,
    status,
  };
}

// --- 5. Online Adaptive Predictor (Shannon's Mind-Reading Machine) ---

function computeMindReader(arr: number[], mode: GameMode): MindReaderStats {
  const isDice = mode === 'dice';
  const kStates = isDice ? 6 : 2;
  const offset = isDice ? 1 : 0;
  const n = arr.length;

  const order2 = new Map<string, Int32Array>();
  const order1 = Array.from({ length: kStates }, () => new Int32Array(kStates));
  const order0 = new Int32Array(kStates);

  const hits: boolean[] = [];
  const runningAccuracy: number[] = [];
  let correct = 0;
  let total = 0;

  for (let i = 0; i < n; i++) {
    const actualIdx = arr[i] - offset;

    // Only score predictions starting at index 3 using strictly past observations
    if (i >= 3) {
      const prev1 = arr[i - 1] - offset;
      const prev2 = arr[i - 2] - offset;
      const key2 = `${prev2}-${prev1}`;
      const counts2 = order2.get(key2);

      // Blend Order-2 (weight 2.2), Order-1 (weight 1.0), and Order-0 (weight 0.25)
      let bestChoice = 0;
      let bestScore = -1;
      let hasContext = false;

      const sum2 = counts2 ? counts2.reduce((a, b) => a + b, 0) : 0;
      const sum1 = order1[prev1].reduce((a, b) => a + b, 0);

      for (let s = 0; s < kStates; s++) {
        let score = (order0[s] + 0.01 * s) * 0.15;
        if (sum1 >= 1) {
          score += (order1[prev1][s] / sum1) * 1.1;
          hasContext = true;
        }
        if (counts2 && sum2 >= 2) {
          score += (counts2[s] / sum2) * 2.4;
          hasContext = true;
        }
        if (score > bestScore) {
          bestScore = score;
          bestChoice = s;
        }
      }

      if (!hasContext) {
        bestChoice = (prev1 + 1) % kStates;
      }

      const isHit = bestChoice === actualIdx;
      total++;
      if (isHit) correct++;
      hits.push(isHit);
      runningAccuracy.push(correct / total);
    }

    // Update strictly AFTER scoring step i
    order0[actualIdx]++;
    if (i >= 1) {
      order1[arr[i - 1] - offset][actualIdx]++;
    }
    if (i >= 2) {
      const key2 = `${arr[i - 2] - offset}-${arr[i - 1] - offset}`;
      let counts2 = order2.get(key2);
      if (!counts2) {
        counts2 = new Int32Array(kStates);
        order2.set(key2, counts2);
      }
      counts2[actualIdx]++;
    }
  }

  const chanceBaseline = 1 / kStates;
  const accuracy = total > 0 ? correct / total : chanceBaseline;
  const se = Math.sqrt((chanceBaseline * (1 - chanceBaseline)) / Math.max(1, total));
  const zScore = se > 0 ? (accuracy - chanceBaseline) / se : 0;
  const pValue = normalUpperTailP(zScore); // one-tailed: did Mr. Random beat chance?

  const status: MindReaderStats['status'] =
    pValue < 0.05
      ? 'predictable'
      : zScore < -1.96
        ? 'anti-predictable'
        : 'unpredictable';

  return {
    totalPredictions: total,
    correctPredictions: correct,
    accuracy,
    chanceBaseline,
    zScore,
    pValue,
    runningAccuracy,
    hits,
    status,
  };
}

// --- 6. Higher-Order Motif Balance (NIST Coin Serial / Dice 3-Roll Poker) ---

function computeSerialPattern(
  arr: number[],
  mode: GameMode,
  labels: string[]
): SerialPatternStats {
  const n = arr.length;
  if (mode === 'coin') {
    // Circular overlapping 3-bit counts (exact NIST SP 800-22 Serial Test)
    const c3 = new Int32Array(8);
    const c2 = new Int32Array(4);
    for (let i = 0; i < n; i++) {
      const b0 = arr[i];
      const b1 = arr[(i + 1) % n];
      const b2 = arr[(i + 2) % n];
      c3[(b0 << 2) | (b1 << 1) | b2]++;
      c2[(b0 << 1) | b1]++;
    }
    let sumSq3 = 0;
    for (let i = 0; i < 8; i++) sumSq3 += c3[i] * c3[i];
    let sumSq2 = 0;
    for (let i = 0; i < 4; i++) sumSq2 += c2[i] * c2[i];

    const psi3 = (8 / n) * sumSq3 - n;
    const psi2 = (4 / n) * sumSq2 - n;
    const deltaPsi = Math.max(0, psi3 - psi2);
    const df = 4;
    const pValue = chiSquareUpperP(deltaPsi, df);

    const expected = n / 8;
    const items = Array.from({ length: 8 }, (_, idx) => {
      const lbl =
        labels[(idx >> 2) & 1] + labels[(idx >> 1) & 1] + labels[idx & 1];
      return {
        label: lbl,
        observed: c3[idx],
        expected,
      };
    });

    return {
      kind: 'coin-trigrams',
      items,
      stat: deltaPsi,
      pValue,
      df,
      status: pValue < 0.05 ? 'patterned' : 'natural',
    };
  } else {
    // Non-overlapping 3-roll Knuth Poker Test for Dice
    const hands = Math.floor(n / 3);
    let allDiff = 0;
    let onePair = 0;
    let triple = 0;

    for (let i = 0; i + 2 < n; i += 3) {
      const a = arr[i];
      const b = arr[i + 1];
      const c = arr[i + 2];
      if (a === b && b === c) triple++;
      else if (a !== b && b !== c && a !== c) allDiff++;
      else onePair++;
    }

    const expDiff = hands * (120 / 216);
    const expPair = hands * (90 / 216);
    const expTriple = hands * (6 / 216);

    const stat =
      hands > 0
        ? (allDiff - expDiff) ** 2 / Math.max(1e-6, expDiff) +
          (onePair - expPair) ** 2 / Math.max(1e-6, expPair) +
          (triple - expTriple) ** 2 / Math.max(1e-6, expTriple)
        : 0;
    const pValue = hands >= 5 ? chiSquareUpperP(stat, 2) : 1;

    return {
      kind: 'dice-poker',
      items: [
        { label: 'All Different (ABC)', observed: allDiff, expected: expDiff },
        { label: 'One Pair (AAB)', observed: onePair, expected: expPair },
        { label: 'Triple (AAA)', observed: triple, expected: expTriple },
      ],
      stat,
      pValue,
      df: 2,
      status: pValue < 0.05 ? 'patterned' : 'natural',
    };
  }
}

// --- 7. Discrete Fourier Transform (NIST Spectral / Hidden Rhythm Test) ---

function computeSpectral(arr: number[]): SpectralStats {
  const n = arr.length;
  const mean = arr.reduce((a, b) => a + b, 0) / n;
  const centered = arr.map((v) => v - mean);
  const m = Math.floor(n / 2);

  const spectrum: { freqIndex: number; period: number; power: number }[] = [];
  let sumPower = 0;
  let peakPower = 0;
  let peakPeriod = 2;

  for (let k = 1; k <= m; k++) {
    let re = 0;
    let im = 0;
    const angleBase = (2 * Math.PI * k) / n;
    for (let t = 0; t < n; t++) {
      const a = angleBase * t;
      re += centered[t] * Math.cos(a);
      im -= centered[t] * Math.sin(a);
    }
    const power = (re * re + im * im) / n;
    const period = n / k;
    spectrum.push({ freqIndex: k, period, power });
    sumPower += power;
    if (power > peakPower) {
      peakPower = power;
      peakPeriod = period;
    }
  }

  const meanPower = sumPower > 0 ? sumPower / Math.max(1, m) : 1;
  // Normalize power relative to average spectral density (mean = 1.0 under white noise)
  const normalized = spectrum.map((pt) => ({
    ...pt,
    power: meanPower > 0 ? pt.power / meanPower : 0,
  }));
  const normPeak = meanPower > 0 ? peakPower / meanPower : 0;

  // Fisher's g-statistic for hidden periodicity in white noise
  const fisherG = sumPower > 0 ? peakPower / sumPower : 0;
  // Exact Fisher upper bound p <= m * (1 - g)^(m - 1)
  const pValue =
    m >= 3 && fisherG > 0
      ? Math.max(0.0001, Math.min(1, m * Math.pow(Math.max(0, 1 - fisherG), m - 1)))
      : 1;

  // 95% peak threshold for normalized power under exponential periodogram: -ln(1 - 0.95^(1/m))
  const threshold95 = m >= 2 ? -Math.log(1 - Math.pow(0.95, 1 / m)) : 3;

  return {
    spectrum: normalized,
    peakPeriod,
    peakPower: normPeak,
    threshold95,
    fisherG,
    pValue,
    status: pValue < 0.05 ? 'periodic' : 'white-noise',
  };
}

// --- 8. End-Game Correction Bias ---

function computeEndGameBias(cumulativeWalk: number[]): EndGameBiasStats {
  const n = cumulativeWalk.length;
  const tailLen = Math.max(4, Math.floor(n * 0.2));
  const cutIndex = Math.max(3, n - 1 - tailLen);
  const actualTail = n - 1 - cutIndex;

  const driftAtCut = cumulativeWalk[cutIndex] ?? 0;
  const driftAtEnd = cumulativeWalk[n - 1] ?? 0;
  const delta = driftAtEnd - driftAtCut;

  let pullZ = 0;
  if (Math.abs(driftAtCut) > 0.25 && actualTail > 0) {
    // Positive pullZ => closing segment pulled walk back toward 0
    pullZ = (-Math.sign(driftAtCut) * delta) / Math.sqrt(actualTail);
  }
  const pValue = normalUpperTailP(pullZ);

  return {
    cutIndex,
    driftAtCut,
    driftAtEnd,
    pullZ,
    pValue,
    status: pValue < 0.05 && Math.abs(driftAtCut) >= 1.0 ? 'over-correcting' : 'natural',
  };
}

// --- 9. Live Keystroke Hesitation Bias ---

export function computeKeystrokeTiming(rawSamples: KeystrokeSample[]): KeystrokeTimingStats {
  // Filter out idle breaks > 4000ms or accidental < 15ms double-fires
  const valid = rawSamples.filter((s) => s.ms >= 15 && s.ms <= 4000);
  const repeats = valid.filter((s) => s.isRepeat).map((s) => s.ms);
  const switches = valid.filter((s) => !s.isRepeat).map((s) => s.ms);

  if (valid.length < 8 || repeats.length < 2 || switches.length < 2) {
    return {
      available: false,
      sampleCount: valid.length,
      repeatAvgMs: 0,
      switchAvgMs: 0,
      repeatCount: repeats.length,
      switchCount: switches.length,
      diffMs: 0,
      hesitationRatio: 1,
      pValue: 1,
      samples: valid,
    };
  }

  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const variance = (xs: number[], m: number) =>
    xs.length > 1 ? xs.reduce((a, b) => a + (b - m) ** 2, 0) / (xs.length - 1) : 0;

  const repeatAvgMs = mean(repeats);
  const switchAvgMs = mean(switches);
  const diffMs = repeatAvgMs - switchAvgMs;
  const hesitationRatio = switchAvgMs > 0 ? repeatAvgMs / switchAvgMs : 1;

  const varR = variance(repeats, repeatAvgMs);
  const varS = variance(switches, switchAvgMs);
  const se = Math.sqrt(varR / repeats.length + varS / switches.length);
  const tStat = se > 0 ? diffMs / se : 0;
  const pValue = normalTwoTailedP(tStat);

  return {
    available: true,
    sampleCount: valid.length,
    repeatAvgMs,
    switchAvgMs,
    repeatCount: repeats.length,
    switchCount: switches.length,
    diffMs,
    hesitationRatio,
    pValue,
    samples: valid,
  };
}

// --- Unified Orchestrator ---

export function computeExtendedStats(params: {
  sequence: number[];
  labels: string[];
  mode: GameMode;
  cumulativeWalk: number[];
  simLocalVars: number[];
  simMaxGaps: number[];
  localVarPercentile: number;
  maxGapPercentile: number;
  keystrokeSamples: KeystrokeSample[];
}): ExtendedStats {
  const {
    sequence,
    labels,
    mode,
    cumulativeWalk,
    simLocalVars,
    simMaxGaps,
    localVarPercentile,
    maxGapPercentile,
    keystrokeSamples,
  } = params;

  return {
    localBalance: computeLocalBalance(sequence, mode, simLocalVars, localVarPercentile),
    gapCoverage: computeGapCoverage(sequence, mode, labels, simMaxGaps, maxGapPercentile),
    diceSteps: mode === 'dice' ? computeDiceSteps(sequence) : null,
    edgeBias: mode === 'dice' ? computeEdgeBias(sequence) : null,
    mindReader: computeMindReader(sequence, mode),
    serialPattern: computeSerialPattern(sequence, mode, labels),
    spectral: computeSpectral(sequence),
    endGameBias: computeEndGameBias(cumulativeWalk),
    keystrokeTiming: computeKeystrokeTiming(keystrokeSamples),
  };
}
