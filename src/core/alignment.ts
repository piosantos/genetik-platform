export interface IndelEvent {
  kind: 'insertion' | 'deletion';
  wtStart0Based: number;
  mutStart0Based: number;
  length: number;
  bases: string;
}

export interface NucleotideAlignment {
  alignedWt: string;
  alignedMut: string;
  indels: IndelEvent[];
  isFrameshift: boolean;
  firstFrameshiftNucleotideIndex1Based: number | null;
  firstFrameshiftMutNucleotideIndex1Based: number | null;
  isApproximateAlignment: boolean;
}

const MATCH = 2;
const MISMATCH = -2;
const GAP_OPEN = -5;
const GAP_EXTEND = -1;
const NEG_INF = -1_000_000_000;
const MAX_DP_CELLS = 1_500_000;

// State encodings for traceback
const STATE_M = 0;
const STATE_D = 1;
const STATE_I = 2;

/**
 * Banded Gotoh affine-gap global alignment.
 *
 * Deterministic tie-breaking convention:
 * - Outer `alignNucleotides` trims the longest identical prefix first, then
 *   longest identical suffix, which deterministically right-aligns (3'-shifts)
 *   indels inside homopolymers and tandem repeats.
 * - Inside DP transitions, strict `>` comparisons prefer extending an active
 *   gap (`D` or `I`) over opening a new gap, and prefer `M > D > I` on equal
 *   scores (including at the terminal cell `(n, m)`).
 */
function runGotohDp(
  a: string,
  b: string,
  band: number
): { alignedA: string; alignedB: string; touchedBandEdge: boolean; bestScore: number } {
  const n = a.length;
  const m = b.length;
  const width = 2 * band + 1;
  const rows = n + 1;
  const totalCells = rows * width;

  const scoreM = new Int32Array(totalCells);
  const scoreD = new Int32Array(totalCells);
  const scoreI = new Int32Array(totalCells);
  scoreM.fill(NEG_INF);
  scoreD.fill(NEG_INF);
  scoreI.fill(NEG_INF);

  const traceM = new Uint8Array(totalCells);
  const traceD = new Uint8Array(totalCells);
  const traceI = new Uint8Array(totalCells);

  scoreM[band] = 0;

  const jInitMax = Math.min(m, band);
  for (let j = 1; j <= jInitMax; j++) {
    const idx = j + band;
    scoreI[idx] = GAP_OPEN + j * GAP_EXTEND;
    traceI[idx] = j === 1 ? STATE_M : STATE_I;
  }

  const iInitMax = Math.min(n, band);
  for (let i = 1; i <= iInitMax; i++) {
    const col = band - i;
    const idx = i * width + col;
    scoreD[idx] = GAP_OPEN + i * GAP_EXTEND;
    traceD[idx] = i === 1 ? STATE_M : STATE_D;
  }

  for (let i = 1; i <= n; i++) {
    const jMin = Math.max(1, i - band);
    const jMax = Math.min(m, i + band);
    const rowOffset = i * width;
    const prevRowOffset = (i - 1) * width;
    const aChar = a.charCodeAt(i - 1);

    for (let j = jMin; j <= jMax; j++) {
      const col = j - i + band;
      const idx = rowOffset + col;

      const colUp = col + 1;
      if (colUp < width) {
        const upIdx = prevRowOffset + colUp;
        const fromM = scoreM[upIdx] + GAP_OPEN + GAP_EXTEND;
        const fromD = scoreD[upIdx] + GAP_EXTEND;
        const fromI = scoreI[upIdx] + GAP_OPEN + GAP_EXTEND;

        let bestD = fromD;
        let prevD = STATE_D;
        if (fromM > bestD) {
          bestD = fromM;
          prevD = STATE_M;
        }
        if (fromI > bestD) {
          bestD = fromI;
          prevD = STATE_I;
        }
        scoreD[idx] = bestD;
        traceD[idx] = prevD;
      }

      const colLeft = col - 1;
      if (colLeft >= 0) {
        const leftIdx = rowOffset + colLeft;
        const fromM = scoreM[leftIdx] + GAP_OPEN + GAP_EXTEND;
        const fromI = scoreI[leftIdx] + GAP_EXTEND;
        const fromD = scoreD[leftIdx] + GAP_OPEN + GAP_EXTEND;

        let bestI = fromI;
        let prevI = STATE_I;
        if (fromM > bestI) {
          bestI = fromM;
          prevI = STATE_M;
        }
        if (fromD > bestI) {
          bestI = fromD;
          prevI = STATE_D;
        }
        scoreI[idx] = bestI;
        traceI[idx] = prevI;
      }

      const diagIdx = prevRowOffset + col;
      const mVal = scoreM[diagIdx];
      const dVal = scoreD[diagIdx];
      const iVal = scoreI[diagIdx];

      let bestPrev = mVal;
      let prevM = STATE_M;
      if (dVal > bestPrev) {
        bestPrev = dVal;
        prevM = STATE_D;
      }
      if (iVal > bestPrev) {
        bestPrev = iVal;
        prevM = STATE_I;
      }
      const subScore = aChar === b.charCodeAt(j - 1) ? MATCH : MISMATCH;
      scoreM[idx] = bestPrev + subScore;
      traceM[idx] = prevM;
    }
  }

  const endCol = m - n + band;
  const endIdx = n * width + endCol;
  let state = STATE_M;
  let bestEnd = scoreM[endIdx];
  if (scoreD[endIdx] > bestEnd) {
    bestEnd = scoreD[endIdx];
    state = STATE_D;
  }
  if (scoreI[endIdx] > bestEnd) {
    bestEnd = scoreI[endIdx];
    state = STATE_I;
  }

  const alignedAChars: string[] = [];
  const alignedBChars: string[] = [];
  let i = n;
  let j = m;
  let touchedBandEdge = false;

  while (i > 0 || j > 0) {
    const col = j - i + band;
    if (col === 0 || col === width - 1) {
      touchedBandEdge = true;
    }
    const idx = i * width + col;

    if (state === STATE_M) {
      const nextState = traceM[idx];
      alignedAChars.push(a[i - 1]);
      alignedBChars.push(b[j - 1]);
      i--;
      j--;
      state = nextState;
    } else if (state === STATE_D) {
      const nextState = traceD[idx];
      alignedAChars.push(a[i - 1]);
      alignedBChars.push('-');
      i--;
      state = nextState;
    } else {
      const nextState = traceI[idx];
      alignedAChars.push('-');
      alignedBChars.push(b[j - 1]);
      j--;
      state = nextState;
    }
  }

  alignedAChars.reverse();
  alignedBChars.reverse();

  return {
    alignedA: alignedAChars.join(''),
    alignedB: alignedBChars.join(''),
    touchedBandEdge,
    bestScore: bestEnd,
  };
}

function alignLinearFallback(wtCore: string, mutCore: string): [string, string] {
  const minLen = Math.min(wtCore.length, mutCore.length);
  const diff = wtCore.length - mutCore.length;
  if (diff > 0) {
    return [wtCore, mutCore.slice(0, minLen) + '-'.repeat(diff)];
  }
  if (diff < 0) {
    return [wtCore.slice(0, minLen) + '-'.repeat(-diff), mutCore];
  }
  return [wtCore, mutCore];
}

export function alignNucleotides(wt: string, mut: string): NucleotideAlignment {
  const n = wt.length;
  const m = mut.length;

  // O(n) fast paths
  if (wt === mut) {
    return {
      alignedWt: wt,
      alignedMut: mut,
      indels: [],
      isFrameshift: false,
      firstFrameshiftNucleotideIndex1Based: null,
      firstFrameshiftMutNucleotideIndex1Based: null,
      isApproximateAlignment: false,
    };
  }

  if (n === 0) {
    const isFrameshift = m % 3 !== 0;
    return {
      alignedWt: '-'.repeat(m),
      alignedMut: mut,
      indels: [
        {
          kind: 'insertion',
          wtStart0Based: 0,
          mutStart0Based: 0,
          length: m,
          bases: mut,
        },
      ],
      isFrameshift,
      firstFrameshiftNucleotideIndex1Based: isFrameshift ? 1 : null,
      firstFrameshiftMutNucleotideIndex1Based: isFrameshift ? 1 : null,
      isApproximateAlignment: false,
    };
  }

  if (m === 0) {
    const isFrameshift = n % 3 !== 0;
    return {
      alignedWt: wt,
      alignedMut: '-'.repeat(n),
      indels: [
        {
          kind: 'deletion',
          wtStart0Based: 0,
          mutStart0Based: 0,
          length: n,
          bases: wt,
        },
      ],
      isFrameshift,
      firstFrameshiftNucleotideIndex1Based: isFrameshift ? 1 : null,
      firstFrameshiftMutNucleotideIndex1Based: isFrameshift ? 1 : null,
      isApproximateAlignment: false,
    };
  }

  // Trim identical leading prefix and trailing suffix before DP
  const minTotal = Math.min(n, m);
  let prefixLen = 0;
  while (prefixLen < minTotal && wt.charCodeAt(prefixLen) === mut.charCodeAt(prefixLen)) {
    prefixLen++;
  }

  let suffixLen = 0;
  while (
    suffixLen < minTotal - prefixLen &&
    wt.charCodeAt(n - 1 - suffixLen) === mut.charCodeAt(m - 1 - suffixLen)
  ) {
    suffixLen++;
  }

  const prefix = prefixLen > 0 ? wt.slice(0, prefixLen) : '';
  const suffix = suffixLen > 0 ? wt.slice(n - suffixLen) : '';
  const wtCore = wt.slice(prefixLen, n - suffixLen);
  const mutCore = mut.slice(prefixLen, m - suffixLen);

  // Pure insertion or deletion after trimming prefix/suffix
  if (wtCore.length === 0) {
    const alignedWt = prefix + '-'.repeat(mutCore.length) + suffix;
    const alignedMut = prefix + mutCore + suffix;
    return summarizeAlignment(alignedWt, alignedMut, false);
  }

  if (mutCore.length === 0) {
    const alignedWt = prefix + wtCore + suffix;
    const alignedMut = prefix + '-'.repeat(wtCore.length) + suffix;
    return summarizeAlignment(alignedWt, alignedMut, false);
  }

  const coreN = wtCore.length;
  const coreM = mutCore.length;
  const maxCoreLen = Math.max(coreN, coreM);
  const isBanded = maxCoreLen > 400;
  const band = isBanded ? Math.max(64, Math.abs(coreN - coreM) + 32) : maxCoreLen;
  const width = 2 * band + 1;
  const rows = coreN + 1;

  let alignedWtCore: string;
  let alignedMutCore: string;
  let isApproximateAlignment = false;

  const minOutsideGapBases = 2 * band - Math.abs(coreN - coreM);
  const maxOutsideMatches = maxCoreLen - band;
  const outsideBandUpperBound =
    maxOutsideMatches * MATCH + 2 * GAP_OPEN + minOutsideGapBases * GAP_EXTEND;

  if (rows * width <= MAX_DP_CELLS) {
    const dp = runGotohDp(wtCore, mutCore, band);
    alignedWtCore = dp.alignedA;
    alignedMutCore = dp.alignedB;
    isApproximateAlignment =
      isBanded &&
      band < maxCoreLen &&
      (dp.touchedBandEdge || dp.bestScore <= outsideBandUpperBound);
  } else if (coreN > coreM && (coreM + 1) * width <= MAX_DP_CELLS) {
    const dp = runGotohDp(mutCore, wtCore, band);
    alignedWtCore = dp.alignedB;
    alignedMutCore = dp.alignedA;
    isApproximateAlignment =
      isBanded &&
      band < maxCoreLen &&
      (dp.touchedBandEdge || dp.bestScore <= outsideBandUpperBound);
  } else {
    [alignedWtCore, alignedMutCore] = alignLinearFallback(wtCore, mutCore);
    isApproximateAlignment = true;
  }

  return summarizeAlignment(
    prefix + alignedWtCore + suffix,
    prefix + alignedMutCore + suffix,
    isApproximateAlignment
  );
}

function summarizeAlignment(
  alignedWt: string,
  alignedMut: string,
  isApproximateAlignment: boolean
): NucleotideAlignment {
  const indels: IndelEvent[] = [];
  let wtPos = 0;
  let mutPos = 0;
  let cumulativeInsertions = 0;
  let cumulativeDeletions = 0;
  let isFrameshift = false;
  let firstFrameshiftNucleotideIndex1Based: number | null = null;
  let firstFrameshiftMutNucleotideIndex1Based: number | null = null;

  const len = alignedWt.length;
  let k = 0;

  while (k < len) {
    if (alignedMut[k] === '-') {
      const wtStart0Based = wtPos;
      const mutStart0Based = mutPos;
      let bases = '';
      while (k < len && alignedMut[k] === '-') {
        bases += alignedWt[k];
        wtPos++;
        k++;
      }
      cumulativeDeletions += bases.length;
      indels.push({
        kind: 'deletion',
        wtStart0Based,
        mutStart0Based,
        length: bases.length,
        bases,
      });

      const netOffset = cumulativeInsertions - cumulativeDeletions;
      if (netOffset % 3 !== 0 && !isFrameshift) {
        isFrameshift = true;
        firstFrameshiftNucleotideIndex1Based = wtStart0Based + 1;
        firstFrameshiftMutNucleotideIndex1Based = mutStart0Based + 1;
      }
    } else if (alignedWt[k] === '-') {
      const wtStart0Based = wtPos;
      const mutStart0Based = mutPos;
      let bases = '';
      while (k < len && alignedWt[k] === '-') {
        bases += alignedMut[k];
        mutPos++;
        k++;
      }
      cumulativeInsertions += bases.length;
      indels.push({
        kind: 'insertion',
        wtStart0Based,
        mutStart0Based,
        length: bases.length,
        bases,
      });

      const netOffset = cumulativeInsertions - cumulativeDeletions;
      if (netOffset % 3 !== 0 && !isFrameshift) {
        isFrameshift = true;
        firstFrameshiftNucleotideIndex1Based = wtStart0Based + 1;
        firstFrameshiftMutNucleotideIndex1Based = mutStart0Based + 1;
      }
    } else {
      wtPos++;
      mutPos++;
      k++;
    }
  }

  return {
    alignedWt,
    alignedMut,
    indels,
    isFrameshift,
    firstFrameshiftNucleotideIndex1Based,
    firstFrameshiftMutNucleotideIndex1Based,
    isApproximateAlignment,
  };
}
