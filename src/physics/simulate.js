// Everything app.py did between reading the sidebar and drawing the page:
// run the solvers, time them, compare them with the exact solution, build the
// benchmark table and the stability test. No React here, so it can be tested
// on its own.

import {
  analyticalPoint,
  analyticalSolution,
  eulerStabilityLimit,
  getDampingInfo,
  linspace,
  rlcOde,
  stabilityLimit,
} from './circuit.js';
import { eulerSolve, SOLVERS } from './solvers.js';
import { getSource } from './sources.js';
import { fixed, pyExp, stepText } from '../utils/format.js';

export const DEFAULT_PARAMS = {
  R: 10.0,
  L: 0.5,
  C: 0.05,
  tEnd: 2.0,
  hEuler: 0.005,
  hRk4: 0.01,
  source: 'dc',
  show: { euler: true, rk4: true, heun: true, analytic: true },
};

// The order the Python dictionary used: Euler, RK4, then Heun.
export const METHODS = [
  { name: 'Euler', key: 'euler', step: 'hEuler' },
  { name: 'RK4', key: 'rk4', step: 'hRk4' },
  { name: 'Heun', key: 'heun', step: 'hRk4' },
];

export const COLORS = {
  Euler: '#f85149', // red
  Heun: '#ffa657', // orange
  RK4: '#3fb950', // green
  Analytical: '#d2a8ff', // purple
};

// No input here is bigger than 1 V and the circuits allowed in the sidebar
// can't ring higher than about 32,000 V, so 1,000,000 V only happens when a
// solver has blown up.
export const BLOW_UP_VOLTS = 1e6;

/** The first index where a solution stops being a real number or blows up, or -1. */
export function findBlowUp(q, i, C) {
  for (let k = 0; k < q.length; k++) {
    if (!Number.isFinite(q[k]) || !Number.isFinite(i[k]) || Math.abs(q[k] / C) > BLOW_UP_VOLTS) return k;
  }
  return -1;
}

function now() {
  return typeof performance !== 'undefined' ? performance.now() : Date.now();
}

export const DIAGNOSTIC_FACTORS = [0.5, 0.9, 1.0, 1.5];

/**
 * The "Euler Stability Diagnostics" runs: Euler at 0.5, 0.9, 1.0 and 1.5 times
 * the limit. The window is min(t_end, 0.5 s) like the Python version, but also
 * at most 1000 stability limits long, so a very stiff circuit doesn't make the
 * page run millions of steps (the Python version would freeze there).
 * It is also at least 4 stability limits long: when the limit is close to or
 * longer than min(t_end, 0.5 s), a shorter window would make every run take
 * one shortened step, so all four lines would be the same and the labelled
 * step sizes would never actually be used.
 */
export function stabilityDiagnostics(f, C, hStable, tEnd) {
  const window = Math.min(Math.max(Math.min(tEnd, 0.5), 4 * hStable), 1000 * hStable);
  const runs = DIAGNOSTIC_FACTORS.map((factor) => {
    const h = hStable * factor;
    const status = factor < 1 ? 'stable' : factor === 1 ? 'at the limit' : 'UNSTABLE';
    const { t, y } = eulerSolve(f, [0.0, 0.0], [0.0, window], h);
    // Clipped to ±50 V for display, as in the Python version.
    const vc = y.map(([q]) => {
      const v = q / C;
      if (Number.isNaN(v)) return null;
      return Math.max(-50, Math.min(50, v));
    });
    return { factor, h, status, label: `h=${stepText(h, 4)} (${status})`, t, vc };
  });
  return { window, runs };
}

/** Runs the whole simulation for one set of sidebar values. */
export function runSimulation(params) {
  const { R, L, C, tEnd, source: sourceId, show } = params;
  const source = getSource(sourceId);
  const f = (t, y) => rlcOde(t, y, R, L, C, source.vin);
  const y0 = [0.0, 0.0];

  const info = getDampingInfo(R, L, C);
  const limits = {
    Euler: eulerStabilityLimit(R, L, C),
    Heun: stabilityLimit('Heun', R, L, C),
    RK4: stabilityLimit('RK4', R, L, C),
  };

  const isDc = sourceId === 'dc';
  const results = [];
  for (const method of METHODS) {
    if (!show[method.key]) continue; // Python ran Heun even when it was unticked
    const h = params[method.step];
    const start = now();
    let solved;
    let failure = null;
    try {
      solved = SOLVERS[method.name](f, y0, [0.0, tEnd], h);
    } catch (err) {
      failure = err.message;
    }
    const runtimeMs = now() - start; // each method gets its own start time
    if (failure) {
      results.push({ method: method.name, failure });
      continue;
    }
    const { t, y } = solved;
    const q = y.map((row) => row[0]);
    const i = y.map((row) => row[1]);
    const vc = q.map((value) => value / C);
    const blowUp = findBlowUp(q, i, C);
    let error = null;
    let maxError = null;
    if (isDc && show.analytic) {
      // Compared with the exact value at the same time, not a line drawn
      // between 2000 points (that added up to 50x error to RK4's numbers).
      error = t.map((time, k) => Math.abs(vc[k] - analyticalPoint(time, R, L, C, 1.0).vc));
      maxError = blowUp >= 0 ? Infinity : error.reduce((m, e) => (e > m ? e : m), 0);
    }
    results.push({
      method: method.name,
      h,
      t,
      q,
      i,
      vc,
      runtimeMs,
      blowUp: blowUp >= 0 ? { index: blowUp, time: t[blowUp] } : null,
      error,
      maxError,
    });
  }

  let analytic = null;
  if (show.analytic && isDc) {
    const tRef = linspace(0, tEnd, 2000);
    const exact = analyticalSolution(tRef, R, L, C, 1.0);
    analytic = { t: tRef, vc: exact.vc, i: exact.i };
  }

  return {
    params,
    info,
    limits,
    results,
    analytic,
    analyticUnavailable: show.analytic && !isDc,
    diagnostics: stabilityDiagnostics(f, C, limits.Euler, tEnd),
  };
}

/** The Euler warning from app.py: red at or past the limit, yellow past 70%. */
export function eulerWarning(hEuler, hStable) {
  if (hEuler >= hStable) return 'error';
  if (hEuler > 0.7 * hStable) return 'warning';
  return null;
}

export const BENCHMARK_HEADERS = ['Method', 'Steps Taken', 'Runtime (ms)', 'Max |Error|', 'Step Size h'];

export function benchmarkRows(sim) {
  return sim.results
    .filter((r) => !r.failure)
    .map((r) => ({
      Method: r.method,
      'Steps Taken': r.t.length - 1, // points minus the starting point
      'Runtime (ms)': fixed(r.runtimeMs, 2),
      'Max |Error|': r.maxError === null ? '-' : r.blowUp ? 'blew up' : pyExp(r.maxError),
      'Step Size h': stepText(r.h, 5),
    }));
}

export const RESULTS_HEADERS = ['Time (s)', 'Charge q (C)', 'Current i (A)', 'Voltage Vc (V)', 'Method'];

/** Every point of every solver that ran, one table (the "Download CSV" button). */
export function resultRows(sim) {
  const rows = [];
  for (const r of sim.results) {
    if (r.failure) continue;
    for (let k = 0; k < r.t.length; k++) {
      rows.push({
        'Time (s)': r.t[k],
        'Charge q (C)': r.q[k],
        'Current i (A)': r.i[k],
        'Voltage Vc (V)': r.vc[k],
        Method: r.method,
      });
    }
  }
  return rows;
}
