import { GameMode, UserStats, AnalysisResults } from '../types';

export const parseInput = (str: string, currentMode: GameMode): number[] => {
  if (currentMode === 'dice') {
    const matches = str.match(/[1-6]/g);
    return matches ? matches.map(Number) : [];
  } else {
    const cleanStr = str.replace(/\s/g, '');
    const charCounts: Record<string, number> = {};
    for (const char of cleanStr) {
      charCounts[char] = (charCounts[char] || 0) + 1;
    }
    
    const sortedChars = Object.entries(charCounts).sort((a, b) => b[1] - a[1]);
    if (sortedChars.length < 2) {
      throw new Error('Need at least two different characters for a coin flip simulation.');
    }
    
    const charA = sortedChars[0][0];
    const charB = sortedChars[1][0];
    
    const parsed: number[] = [];
    for (const char of cleanStr) {
      if (char === charA) parsed.push(0);
      else if (char === charB) parsed.push(1);
    }
    return parsed;
  }
};

export const calculateStats = (arr: number[], currentMode: GameMode): UserStats => {
  let shifts = 0;
  let currentStreak = 1;
  let maxStreak = 1;
  const frequencies: Record<string, number> = currentMode === 'dice' ? {1:0, 2:0, 3:0, 4:0, 5:0, 6:0} : {0:0, 1:0};
  const runLengths: Record<string, number> = {};

  frequencies[arr[0]]++;

  for (let i = 1; i < arr.length; i++) {
    frequencies[arr[i]]++;
    if (arr[i] !== arr[i - 1]) {
      shifts++;
      runLengths[currentStreak] = (runLengths[currentStreak] || 0) + 1;
      currentStreak = 1;
    } else {
      currentStreak++;
      if (currentStreak > maxStreak) {
        maxStreak = currentStreak;
      }
    }
  }
  runLengths[currentStreak] = (runLengths[currentStreak] || 0) + 1;

  // 1. Shannon Entropy
  const total = arr.length;
  let entropy = 0;
  Object.values(frequencies).forEach(count => {
    if (count > 0) {
      const p = count / total;
      entropy -= p * Math.log2(p);
    }
  });

  // 2. Bigram Entropy (Pair Unpredictability)
  const bigrams: Record<string, number> = {};
  for (let i = 0; i < arr.length - 1; i++) {
    const pair = `${arr[i]}-${arr[i+1]}`;
    bigrams[pair] = (bigrams[pair] || 0) + 1;
  }
  let bigramEntropy = 0;
  const totalBigrams = arr.length - 1;
  if (totalBigrams > 0) {
    Object.values(bigrams).forEach(count => {
      const p = count / totalBigrams;
      bigramEntropy -= p * Math.log2(p);
    });
  }

  // 3. Running Mean for Timeline Tracking (Cumulative Drift)
  const runningMeans: number[] = [];
  let runningSum = 0;
  for (let i = 0; i < arr.length; i++) {
    runningSum += arr[i];
    runningMeans.push(runningSum / (i + 1));
  }

  // 4. Lempel-Ziv Complexity (Pattern Compressibility)
  let dictionary = new Set<string>();
  let currentStr = "";
  let lzComplexity = 0;
  for (let i = 0; i < arr.length; i++) {
    currentStr += arr[i];
    if (!dictionary.has(currentStr)) {
      dictionary.add(currentStr);
      lzComplexity++;
      currentStr = "";
    }
  }

  // Skewness
  let skewness = 0;
  if (currentMode === 'dice') {
    const mean = arr.reduce((a, b) => a + b, 0) / total;
    const variance = arr.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / total;
    const stdDev = Math.sqrt(variance);
    if (stdDev > 0) {
      skewness = arr.reduce((a, b) => a + Math.pow(b - mean, 3), 0) / (total * Math.pow(stdDev, 3));
    }
  }

  return { shifts, maxStreak, frequencies, runLengths, entropy, bigramEntropy, lzComplexity, skewness, runningMeans };
};

export const runSimulations = (length: number, runs: number, currentMode: GameMode): UserStats[] => {
  const simStats: UserStats[] = [];
  for (let r = 0; r < runs; r++) {
    const arr: number[] = [];
    for (let i = 0; i < length; i++) {
      if (currentMode === 'dice') {
        arr.push(Math.floor(Math.random() * 6) + 1);
      } else {
        arr.push(Math.floor(Math.random() * 2));
      }
    }
    simStats.push(calculateStats(arr, currentMode));
  }
  return simStats;
};

export const analyzeData = (user: UserStats, sims: UserStats[], currentMode: GameMode, length: number): AnalysisResults => {
  const shiftArr = sims.map(s => s.shifts).sort((a, b) => a - b);
  const streakArr = sims.map(s => s.maxStreak).sort((a, b) => a - b);
  const entropyArr = sims.map(s => s.entropy).sort((a, b) => a - b);
  const lzArr = sims.map(s => s.lzComplexity).sort((a, b) => a - b);
  const bigramArr = sims.map(s => s.bigramEntropy).sort((a, b) => a - b);

  const getPercentile = (arr: number[], val: number) => {
    const index = arr.findIndex(v => v >= val);
    if (index === -1) return 99.9;
    return ((index / arr.length) * 100).toFixed(1);
  };

  const shiftPercentile = getPercentile(shiftArr, user.shifts);
  const streakPercentile = getPercentile(streakArr, user.maxStreak);
  const entropyPercentile = getPercentile(entropyArr, user.entropy);
  const lzPercentile = getPercentile(lzArr, user.lzComplexity);

  const expectedRunLengths: Record<string, number> = {};
  sims.forEach(sim => {
    Object.entries(sim.runLengths).forEach(([len, count]) => {
      expectedRunLengths[len] = (expectedRunLengths[len] || 0) + count;
    });
  });
  Object.keys(expectedRunLengths).forEach(k => {
    expectedRunLengths[k] = expectedRunLengths[k] / sims.length;
  });

  let verdict = "Your sequence looks remarkably close to true mathematical randomness. The computer couldn't easily tell you apart from a random number generator.";
  
  if (parseFloat(shiftPercentile as string) > 90) {
    verdict = "Human bias detected! You alternated states significantly more often than true randomness would dictate. Humans inherently dislike 'streaks' and tend to force changes to keep things 'even'.";
  } else if (parseFloat(shiftPercentile as string) < 10) {
    verdict = "Unusual pattern: You have far fewer shifts than expected. You might have intentionally created overly long identical blocks, fighting the natural erratic nature of randomness.";
  } else if (parseFloat(streakPercentile as string) < 15) {
    verdict = "Human bias detected! Your maximum streak is suspiciously short. In true randomness, surprisingly long streaks are quite common, but humans usually stop themselves before writing identical values in a row.";
  } else if (parseFloat(lzPercentile as string) < 10) {
    verdict = "Low Compressibility Complexity: Your Lempel-Ziv score is low, meaning your sequence is highly compressible. You likely fell into a trap of repeating subconscious micro-patterns over and over.";
  } else if (parseFloat(entropyPercentile as string) > 95) {
    verdict = "Over-optimized Entropy: You tried so hard to balance every outcome that your distribution is unnaturally 'perfect'. True randomness actually has slightly lower entropy on average because of natural clumping.";
  }

  const simAverages = {
    shifts: (shiftArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    maxStreak: (streakArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    entropy: (entropyArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(3),
    bigramEntropy: (bigramArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(3),
    lzComplexity: (lzArr.reduce((a, b) => a + b, 0) / sims.length).toFixed(1),
    frequencies: currentMode === 'dice' ? {1:0, 2:0, 3:0, 4:0, 5:0, 6:0} as Record<string, number | string> : {0:0, 1:0} as Record<string, number | string>,
    expectedRunLengths
  };

  if (currentMode === 'dice') {
    for (let i = 1; i <= 6; i++) {
      const sum = sims.reduce((acc, sim) => acc + sim.frequencies[i], 0);
      simAverages.frequencies[i] = (sum / sims.length).toFixed(1);
    }
  }

  return {
    mode: currentMode,
    user,
    simulations: {
      shiftData: shiftArr,
      streakData: streakArr,
      lzData: lzArr,
      averages: simAverages
    },
    percentiles: {
      shifts: shiftPercentile as string,
      streaks: streakPercentile as string,
      entropy: entropyPercentile as string,
      lz: lzPercentile as string
    },
    verdict
  };
};
