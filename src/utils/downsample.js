// A chart can't usefully draw 100,001 points on a screen 1,000 pixels wide, and
// trying makes the page slow. This keeps the shape: for each small group of
// points it keeps the lowest and the highest, so spikes never disappear.
// The full data is still used for the error numbers and the CSV export.

export function downsample(x, y, maxPoints = 2400) {
  const n = x.length;
  if (n <= maxPoints) return { x, y };
  const buckets = Math.floor(maxPoints / 2);
  const size = n / buckets;
  const outX = [];
  const outY = [];
  for (let b = 0; b < buckets; b++) {
    const start = Math.floor(b * size);
    const end = Math.min(n, Math.floor((b + 1) * size));
    let lo = start;
    let hi = start;
    for (let k = start; k < end; k++) {
      if (y[k] < y[lo]) lo = k;
      if (y[k] > y[hi]) hi = k;
    }
    const [first, second] = lo <= hi ? [lo, hi] : [hi, lo];
    outX.push(x[first]);
    outY.push(y[first]);
    if (second !== first) {
      outX.push(x[second]);
      outY.push(y[second]);
    }
  }
  if (outX[outX.length - 1] !== x[n - 1]) {
    outX.push(x[n - 1]);
    outY.push(y[n - 1]);
  }
  return { x: outX, y: outY };
}
