export interface TestExplanation {
  title: string;
  biasName: string;
  aboutTest: string;
  humanBias: string;
  decisionImpact: string;
}

export type TestExplanationKey =
  | 'radarFingerprint'
  | 'lag1Autocorr'
  | 'runsZ'
  | 'chiSquare'
  | 'shannonEntropy'
  | 'bigramEntropy'
  | 'lzComplexity'
  | 'sequenceTape'
  | 'mindReader'
  | 'streakDrift'
  | 'endGameSteering'
  | 'keystrokeHesitation'
  | 'localWindowSpread'
  | 'returnGapCoverage'
  | 'markovMatrix'
  | 'multiLagAutocorr'
  | 'spectralDft'
  | 'serialCoinTrigrams'
  | 'serialDicePoker'
  | 'diceAdjacentSteps'
  | 'diceEdgeShare'
  | 'diceStepAndEdgePanel'
  | 'cumulativeDrift'
  | 'mcStateShifts'
  | 'mcMaxStreak'
  | 'mcLzComplexity'
  | 'outcomeFrequency'
  | 'runLengthDist';

export const TEST_EXPLANATIONS: Record<TestExplanationKey, TestExplanation> = {
  radarFingerprint: {
    title: 'Randomness Fingerprint',
    biasName: 'Multi-Dimensional Human Signature',
    aboutTest:
      'Combines five independent statistical axes—Fairness, Independence, Streak Realism, Complexity, and Stability—calibrated directly against your Monte Carlo baseline.',
    humanBias:
      'People often mask one tell (such as evening out overall counts) while inadvertently leaking another (such as cutting streaks short or falling into predictable rhythms).',
    decisionImpact:
      'In real-world risk assessment and auditing, evaluating a single headline metric hides structural flaws. Multi-factor checks expose blind spots in forecasting, fraud detection, and strategy reviews.',
  },

  lag1Autocorr: {
    title: 'Lag-1 Autocorrelation',
    biasName: "Gambler's Fallacy & Alternation Bias",
    aboutTest:
      'Measures the correlation between each entry and the immediately preceding entry. True independent chance centers near 0; negative values indicate switching too frequently, while positive values indicate sticky clustering.',
    humanBias:
      'Humans mistakenly feel that after an outcome appears, the opposite outcome is "due" next—so we systematically suppress consecutive repeats because repeats look artificial to our intuition.',
    decisionImpact:
      'Drives costly reversal bets in markets ("it dropped three days in a row, so it must bounce"), premature changes in A/B experiments, and misjudging independent events in underwriting, hiring, or sports.',
  },

  runsZ: {
    title: 'Wald-Wolfowitz Runs Test (Z)',
    biasName: 'Streak Suppression & Hot-Hand Misjudgment',
    aboutTest:
      'Compares your total count of unbroken runs against the exact theoretical distribution for an independent sequence. Large positive Z means too many short runs (hyper-alternation); large negative Z means overly long artificial blocks.',
    humanBias:
      'Our brains underestimate how often real streaks happen by pure chance. When fabricating randomness we break streaks early; when observing real streaks we over-interpret them as momentum or a "hot hand."',
    decisionImpact:
      'Causes investors to chase noise-driven fund managers after a lucky streak, operations teams to over-react to normal defect clusters, and leaders to mistake random variance for structural shifts.',
  },

  chiSquare: {
    title: 'Chi-Square Goodness of Fit',
    biasName: 'Favorite-Option Skew & Mental Accounting',
    aboutTest:
      'Evaluates how far your total symbol counts diverge from uniform expectation. Very low p-values (< 0.05) expose favoritism; eerily high p-values (> 0.94) expose artificial over-balancing.',
    humanBias:
      'People either lean unconsciously toward favored numbers/choices or keep a silent running ledger in their head to force an unnaturally exact 50/50 split.',
    decisionImpact:
      'Leads to false-balance bias in committees (giving weak options equal weight just to look fair), skewed sampling in surveys, and overlooking genuine base-rate skew when allocating budgets.',
  },

  shannonEntropy: {
    title: 'Shannon Entropy',
    biasName: 'Surface Uniformity Illusion',
    aboutTest:
      'Quantifies the average information (in bits) carried by each symbol based on overall proportions. Real finite random samples wobble slightly below the theoretical ceiling.',
    humanBias:
      'Humans equate randomness with visual evenness, often achieving suspiciously near-maximum first-order entropy while leaving strong sequential patterns untouched.',
    decisionImpact:
      'Encourages "spreadsheet certainty"—trusting top-line averages or balanced KPIs while missing underlying volatility, correlated risks, or hidden dependencies in portfolios and supply chains.',
  },

  bigramEntropy: {
    title: 'Bigram Entropy',
    biasName: 'Transition Avoidance & Habitual Pairs',
    aboutTest:
      'Measures the unpredictability of consecutive two-symbol pairs (such as HH, HT, TH, TT). Even if single-symbol frequencies are balanced, avoiding repeats or favoring specific transitions drops bigram entropy.',
    humanBias:
      'Working memory steers us toward familiar two-step rhythms and away from double-taps, compressing the diversity of transitions our minds actually generate.',
    decisionImpact:
      'In adversarial settings—negotiations, pricing moves, cybersecurity passwords, or competitive play—predictable follow-up reactions let counterparts anticipate your next move after observing your current one.',
  },

  lzComplexity: {
    title: 'Lempel-Ziv Complexity',
    biasName: 'Cognitive Routine & Pattern Recycling',
    aboutTest:
      'Parses your sequence using the LZ76 compression algorithm to count novel, never-before-seen sub-patterns. True chance constantly creates messy, incompressible combinations; recycled habits lower complexity.',
    humanBias:
      'Under cognitive load, human working memory cannot hold a long history, so it unknowingly replays favorite 3- to 5-step mental templates.',
    decisionImpact:
      'Causes decision-makers to recycle familiar playbooks when facing novel problems, underestimating tail scenarios and producing predictable strategic routines that competitors can exploit.',
  },

  sequenceTape: {
    title: 'Sequence Forensic Tape',
    biasName: 'Pattern Salience & Apophenia',
    aboutTest:
      'Maps your raw stream entry by entry, highlighting your longest identical streak, uninterrupted rapid-switching chains, and most frequently recycled mental motifs.',
    humanBias:
      'Humans are wired for apophenia—spotting meaningful shapes in noise—yet remain blind to our own repetitive micro-habits when generating sequences on the fly.',
    decisionImpact:
      'Seeing raw sequential evidence trains clearer statistical intuition: helping analysts separate true anomalies from ordinary clusters before pulling the trigger on costly interventions.',
  },

  mindReader: {
    title: "Online Mind-Reader Predictor",
    biasName: 'Exploitable Behavioral Reflexes',
    aboutTest:
      'Inspired by Claude Shannon’s 1950 Mind-Reading Machine, this causal adaptive predictor learns your personal 1-step and 2-step habits as your sequence unfolds and tries to guess your next symbol. True chance cannot be systematically beaten.',
    humanBias:
      'Even when trying to be erratic, people rely on consistent micro-rules (like switching after two repeats), which an adaptive observer can quickly lock onto.',
    decisionImpact:
      'Demonstrates why human intuition is vulnerable to algorithmic or strategic counterparties—in trading execution, auctions, poker, negotiations, and security—whenever decisions follow unexamined reflexes.',
  },

  streakDrift: {
    title: 'Streak Drift Over Time (Spearman ρ)',
    biasName: 'Cognitive Fatigue & Late Compensation',
    aboutTest:
      'Computes Spearman’s rank correlation between chronological run order and run length. True randomness is stationary (ρ ≈ 0), meaning streak lengths stay flat from start to finish.',
    humanBias:
      'People often begin cautiously with rapid alternations, then experience decision fatigue—slipping into stickier repeats or deliberately injecting longer streaks later to "look more random."',
    decisionImpact:
      'Mirrors real-world decision fatigue: judges, clinicians, reviewers, and managers make measurably different—often stickier, default-heavy, or over-corrective—choices late in a long session.',
  },

  endGameSteering: {
    title: 'End-Game Balance Steering',
    biasName: 'Closing Mental Accounting & Quota Chasing',
    aboutTest:
      'Checks whether the final 20% of your sequence systematically pulled cumulative drift back toward zero. A memoryless random walk shows no pull toward balance near the finish line (Pull Z ≈ 0).',
    humanBias:
      'As an endpoint approaches, people sense their running imbalance ("too many Heads so far") and steer their closing choices to make the final summary look fair.',
    decisionImpact:
      'Shows up as end-of-quarter quota distortion, "getting back to even" risk-taking in trading, and last-minute metric smoothing that sacrifices long-term value to make a closing report look tidy.',
  },

  keystrokeHesitation: {
    title: 'Keystroke Repeat Hesitation',
    biasName: 'Executive Conflict & Motor Friction',
    aboutTest:
      'Compares your live millisecond inter-keystroke intervals immediately before typing a consecutive repeat versus switching to a different symbol.',
    humanBias:
      'Generating an uncomfortable repeat triggers brief cognitive friction in executive control: your brain hesitates for extra milliseconds before overriding its default urge to switch.',
    decisionImpact:
      'Reveals how visceral discomfort slows down counter-intuitive decisions—such as sticking with a sound strategy after a loss or confirming an unexpected data point—even when logic supports it.',
  },

  localWindowSpread: {
    title: 'Local Window Spread (Law of Small Numbers)',
    biasName: 'Local Representativeness Bias',
    aboutTest:
      'Slides a short window across your sequence and measures how widely local averages fluctuate compared to Monte Carlo simulations. Unnaturally low variance exposes over-tight local balancing.',
    humanBias:
      'Described by Tversky & Kahneman as the "Law of Small Numbers": humans expect every tiny sample of 6–10 trials to mirror the long-run 50/50 average, even though small samples naturally swing wildly.',
    decisionImpact:
      'Causes teams to over-trust tiny pilot studies, read too much into one week of metrics, or abandon good processes too early because small-sample noise does not look "representative."',
  },

  returnGapCoverage: {
    title: 'Return-Gap & Coupon-Collector Coverage',
    biasName: 'Forced Coverage & "Overdue" Tracking',
    aboutTest:
      'Measures waiting times (gaps) between repeat appearances of each symbol against the theoretical Geometric distribution, alongside how many entries it takes to see every symbol at least once.',
    humanBias:
      'People monitor which options have been absent and feel an escalating urge to bring "overdue" symbols back in—artificially clipping the long dry spells that genuine chance routinely creates.',
    decisionImpact:
      'Fuels premature rotation in investing ("that sector hasn’t won in years, it’s overdue"), unnecessary vendor/strategy switching, and under-preparing cash reserves for real multi-period droughts.',
  },

  markovMatrix: {
    title: 'Markov Transition Matrix',
    biasName: 'State-Dependent Habit Bias',
    aboutTest:
      'Displays the conditional probability of choosing each symbol immediately after every other symbol. In true memoryless chance, every cell in a row converges toward the same uniform probability.',
    humanBias:
      'The dashed diagonal (consecutive repeats) is chronically under-populated in human data, while certain asymmetric jumps (like 1→4 or H→T) become subconscious comfort pathways.',
    decisionImpact:
      'Exposes path-dependent thinking: when our next decision is anchored to what just happened rather than forward-looking odds, we introduce systematic bias into sequential planning and pricing.',
  },

  multiLagAutocorr: {
    title: 'Multi-Lag Autocorrelation (Lags 1–6)',
    biasName: 'Short-Term Echoes & Working-Memory Loops',
    aboutTest:
      'Tests linear correlation between entries separated by 1 to 6 steps against a 95% white-noise confidence band. Bars escaping the band flag immediate reversals (Lag 1) or delayed rhythmic echoes (Lags 2–6).',
    humanBias:
      'Because human working memory holds roughly 3–5 recent items, we often echo or invert choices made 2–4 steps earlier without realizing it.',
    decisionImpact:
      'In forecasting and operations, mistaking cyclical mental anchors for independent judgment creates "bullwhip" oscillations—over-correcting every few periods instead of dampening noise.',
  },

  spectralDft: {
    title: 'Fourier Spectral Periodogram (DFT)',
    biasName: 'Unconscious Rhythmic Cadence',
    aboutTest:
      'Applies a Discrete Fourier Transform (related to the NIST Spectral test) and Fisher’s g-test to scan all cycle frequencies at once. True randomness produces flat white noise below the 95% ceiling.',
    humanBias:
      'Humans are rhythmic creatures: motor tapping and mental counting naturally lock into subtle 2-beat, 3-beat, or 4-beat periodic cadences that escape simple lag-1 checks.',
    decisionImpact:
      'Highlights how calendar habits and rhythmic review cycles can inject artificial periodicity into decisions—causing predictable rebalancing, budgeting, or trading patterns others can front-run.',
  },

  serialCoinTrigrams: {
    title: 'NIST 3-Bit Serial Test (Δψ²)',
    biasName: 'Higher-Order Motif Favoritism',
    aboutTest:
      'Implements the NIST SP 800-22 Serial Test across all 8 overlapping 3-flip triplets (HHH through TTT). In fair chance, all eight motifs appear with equal theoretical frequency.',
    humanBias:
      'Even after fixing single counts and pairs, humans disproportionately produce "pretty" alternating triplets (HTH, THT) while starving homogeneous clumps (HHH, TTT).',
    decisionImpact:
      'Shows how higher-order blind spots survive superficial checks: decision-makers often assume simple sanity checks guarantee fairness while complex compound scenarios remain severely under-weighted.',
  },

  serialDicePoker: {
    title: 'Knuth 3-Roll Poker Test (χ²)',
    biasName: 'Diversity Over-Engineering',
    aboutTest:
      'Groups consecutive 3-roll blocks into poker hands—All Different (55.6%), One Pair (41.7%), and Triple (2.8%)—and tests your mix against exact fair-die probabilities using Chi-Square.',
    humanBias:
      'Humans strongly over-produce All-Different triplets because repeating a face within three rolls feels "clumpy," dramatically under-estimating the 44.4% chance of getting at least a pair.',
    decisionImpact:
      'Mirrors the Birthday Paradox blind spot: planners underestimate how often coincidences, collisions, duplicate defects, or simultaneous risk events happen together in small groups.',
  },

  diceAdjacentSteps: {
    title: 'Adjacent Step Bias (±1) & Turning Points',
    biasName: 'Numerical Counting & Jump Over-Correction',
    aboutTest:
      'Compares consecutive jump distances |Xₜ − Xₜ₋₁| against the fair die’s triangular distribution (±1 happens 27.8% of the time) and counts local peaks/valleys (turning points).',
    humanBias:
      'When inventing numbers, people either slip into ascending/descending counting runs (2-3-4) or aggressively avoid adjacent numbers by making unnaturally wide jumps across the scale.',
    decisionImpact:
      'Affects numeric estimation, pricing tiers, and manual scoring: anchoring to the previous number biases sequential appraisals, grades, and forecasts either too close or reactively too far.',
  },

  diceEdgeShare: {
    title: 'Endpoint / Edge Share (1 & 6) & Kurtosis',
    biasName: 'Central Tendency & Extremeness Aversion',
    aboutTest:
      'Measures how often you chose the extreme boundary faces (1 and 6, expected 33.3%) versus interior faces (2–5), alongside excess kurtosis of your roll distribution.',
    humanBias:
      'Psychologists call this Central Tendency Bias: people subconsciously view middle values as "safer" and more typical, avoiding extremes even when every outcome is equally probable.',
    decisionImpact:
      'Causes forecasters and committees to compress probability estimates toward safe middle-ground scenarios, systematically under-pricing tail risks, best-case breakthroughs, and worst-case failures.',
  },

  diceStepAndEdgePanel: {
    title: 'Dice Step-Size & Endpoint Balance',
    biasName: 'Numerical Anchoring & Central Tendency',
    aboutTest:
      'Visualizes both consecutive jump distances |Xₜ − Xₜ₋₁| against the fair triangular curve and the balance between extreme faces (1 & 6) and interior faces (2–5).',
    humanBias:
      'Combines two classic numerical illusions: drifting along adjacent numbers (or over-jumping them) while treating middle numbers as more "random-looking" than edge outcomes.',
    decisionImpact:
      'Exposes why human-generated estimates and risk ranges are routinely too narrow and anchored to recent values—leading to under-hedged tails and miscalibrated contingency plans.',
  },

  cumulativeDrift: {
    title: 'Cumulative Drift & Random Walk',
    biasName: 'Mean-Reversion Fallacy (Tethered Walk)',
    aboutTest:
      'Plots your running average (inside a shrinking 95% funnel) or cumulative standardized walk (±1.96√n). True chance wanders freely and often stays on one side of zero for long stretches.',
    humanBias:
      'Humans mistakenly believe chance is self-correcting, so whenever our running split drifts noticeably off-center we nervously steer back toward the midline.',
    decisionImpact:
      'Explains why people misjudge long drawdowns or winning runs: assuming an immediate snap-back to zero leads to premature doubling-down (Martingale traps) or abandoning resilient long-term plans.',
  },

  mcStateShifts: {
    title: 'Monte Carlo: State Shifts',
    biasName: 'Hyper-Alternation Reflex',
    aboutTest:
      'Benchmarks your exact count of symbol-to-symbol switches against thousands of true random simulations of the same length. Shaded rose tails mark extreme 5% outliers.',
    humanBias:
      'Humans reliably land in the far right tail (too many switches) because alternating back and forth feels more unpredictable than letting outcomes cluster.',
    decisionImpact:
      'Translates into excessive tinkering in management and investing: constantly switching strategies, funds, or product directions after single data points destroys compounding and adds friction costs.',
  },

  mcMaxStreak: {
    title: 'Monte Carlo: Maximum Streak',
    biasName: 'Clustering Illusion & Streak Fear',
    aboutTest:
      'Compares your single longest unbroken streak against the simulated distribution of maximum runs across thousands of fair trials.',
    humanBias:
      'In 60 fair coin flips, a streak of 5 or 6 in a row is completely normal—yet humans routinely cap their invented streaks at 2 or 3 because longer runs feel rigged.',
    decisionImpact:
      'Leaves decision-makers psychologically unprepared for inevitable losing streaks in business, sales, or investing—triggering panic exits during statistically ordinary bad runs.',
  },

  mcLzComplexity: {
    title: 'Monte Carlo: Lempel-Ziv Complexity',
    biasName: 'Predictable Mental Templates',
    aboutTest:
      'Compares the number of novel LZ76 phrases in your sequence against thousands of random simulations. Falling into the left tail reveals structural compressibility.',
    humanBias:
      'When generating sequences under time pressure, our minds fall back on repeating cadence chunks instead of exploring the full combinatorial space.',
    decisionImpact:
      'Illustrates the gap between feeling creative and being genuinely unpredictable—critical in brainstorming, scenario planning, red-teaming, and designing resilient stress tests.',
  },

  outcomeFrequency: {
    title: 'Outcome Frequency Balance',
    biasName: 'Base-Rate & Salience Skew',
    aboutTest:
      'Compares your raw count for each symbol or die face against fair mathematical expectation (and reports skewness for 6-sided dice).',
    humanBias:
      'People often favor culturally salient numbers (like 3, 4, or 5) or over-engineer an unrealistically flat bar chart to prove fairness.',
    decisionImpact:
      'Reminds decision-makers to verify actual empirical base rates rather than relying on availability or gut feel—preventing skewed resource allocation and sampling blind spots.',
  },

  runLengthDist: {
    title: 'Run-Length Distribution',
    biasName: 'Singleton Overload & Tail Truncation',
    aboutTest:
      'Breaks down your exact count of Length-1 isolated outcomes, Length-2 pairs, Length-3 triples, and longer runs against the geometric Monte Carlo benchmark.',
    humanBias:
      'Human sequences almost always show a towering surplus of Length-1 singletons and a missing tail of Length 3+ streaks.',
    decisionImpact:
      'Understanding run distributions helps leaders distinguish expected multi-period slumps or surges from structural regime changes—preventing knee-jerk overreaction to normal clustering.',
  },
};
