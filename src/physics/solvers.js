// The three ODE solvers from solvers.py: Euler, Heun and RK4.
//
// Each one solves y' = f(t, y) from tSpan[0] to tSpan[1] with step size h.
// y is a list of numbers (here [q, i]) and f returns a list of the same length,
// exactly like the numpy version. The result is { t, y }, where y[k] is the state
// at time t[k], so y[k][0] is the charge and y[k][1] the current.

/**
 * The time points, like np.arange(t_start, t_end + h, h) but never past t_end.
 * Full steps of size h, plus one shorter last step when t_end is not a whole
 * number of steps away (np.arange went past t_end there, for example to 2.002 s
 * for t_end = 2 and h = 0.007).
 */
export function timeGrid(tStart, tEnd, h) {
  if (!(h > 0) || !Number.isFinite(h)) throw new Error('The step size h must be a positive number.');
  if (!(tEnd > tStart)) throw new Error('The end time must be after the start time.');
  const ratio = (tEnd - tStart) / h;
  const nearest = Math.round(ratio);
  // 1.5 / 0.05 is 29.999999999999996 in floating point: that is 30 steps, not 29.
  const fullSteps = Math.abs(ratio - nearest) <= 1e-9 * Math.max(1, ratio) ? nearest : Math.floor(ratio);
  const t = new Array(fullSteps + 1);
  for (let k = 0; k <= fullSteps; k++) t[k] = tStart + k * h; // same as numpy: start + k*step
  if (fullSteps === 0 || tEnd - t[fullSteps] > 1e-12 * Math.max(1, Math.abs(tEnd))) t.push(tEnd);
  return { t, fullSteps };
}

// y + s*k, element by element (numpy: y[i] + h * np.array(k)).
function addScaled(y, s, k) {
  return y.map((value, j) => value + s * k[j]);
}

function stepSize(grid, h, k) {
  return k < grid.fullSteps ? h : grid.t[k + 1] - grid.t[k];
}

/** Forward Euler (1st order). Local error O(h²), global error O(h). */
export function eulerSolve(f, y0, tSpan, h) {
  const grid = timeGrid(tSpan[0], tSpan[1], h);
  const { t } = grid;
  const y = [y0.slice()];
  for (let k = 0; k < t.length - 1; k++) {
    const hk = stepSize(grid, h, k);
    y.push(addScaled(y[k], hk, f(t[k], y[k])));
  }
  return { t, y };
}

/**
 * Heun's method (improved Euler, a 2nd-order Runge-Kutta).
 * Predictor: an Euler step. Corrector: the average of the slopes at both ends.
 * Local error O(h³), global error O(h²).
 */
export function heunSolve(f, y0, tSpan, h) {
  const grid = timeGrid(tSpan[0], tSpan[1], h);
  const { t } = grid;
  const y = [y0.slice()];
  for (let k = 0; k < t.length - 1; k++) {
    const hk = stepSize(grid, h, k);
    const k1 = f(t[k], y[k]);
    const yPredict = addScaled(y[k], hk, k1);
    const k2 = f(t[k + 1], yPredict);
    y.push(y[k].map((value, j) => value + (hk / 2) * (k1[j] + k2[j])));
  }
  return { t, y };
}

/**
 * Classical 4th-order Runge-Kutta.
 * Local error O(h⁵), global error O(h⁴). (The Python docstring said the local
 * error was O(h⁴); that is the global error.)
 */
export function rk4Solve(f, y0, tSpan, h) {
  const grid = timeGrid(tSpan[0], tSpan[1], h);
  const { t } = grid;
  const y = [y0.slice()];
  for (let k = 0; k < t.length - 1; k++) {
    const hk = stepSize(grid, h, k);
    const k1 = f(t[k], y[k]);
    const k2 = f(t[k] + hk / 2, addScaled(y[k], hk / 2, k1));
    const k3 = f(t[k] + hk / 2, addScaled(y[k], hk / 2, k2));
    const k4 = f(t[k] + hk, addScaled(y[k], hk, k3));
    y.push(y[k].map((value, j) => value + (hk / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j])));
  }
  return { t, y };
}

export const SOLVERS = {
  Euler: eulerSolve,
  Heun: heunSolve,
  RK4: rk4Solve,
};
