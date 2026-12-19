import { describe, expect, it } from 'vitest';
import original from './original-python-outputs.json';
import { eulerSolve, heunSolve, rk4Solve, timeGrid } from '../src/physics/solvers.js';
import { analyticalPoint, rlcOde } from '../src/physics/circuit.js';
import { getSource } from '../src/physics/sources.js';

// original-python-outputs.json was made by running the unchanged circuit.py and
// solvers.py with numpy. "inf" and "nan" were saved as text.
const num = (v) => (v === 'inf' ? Infinity : v === '-inf' ? -Infinity : v === 'nan' ? NaN : v);

function expectClose(actual, expected, rel = 1e-9, abs = 1e-12) {
  const e = num(expected);
  if (!Number.isFinite(e)) {
    expect(actual).toBe(e);
    return;
  }
  const tol = abs + rel * Math.abs(e);
  if (Math.abs(actual - e) > tol) {
    throw new Error(`expected ${actual} to be within ${tol} of ${e}`);
  }
}

const SOLVE = { euler: eulerSolve, heun: heunSolve, rk4: rk4Solve };
const STEP = { euler: 'hEuler', heun: 'hRk4', rk4: 'hRk4' };

describe('time grid', () => {
  it('matches np.arange wherever t_end is a whole number of steps', () => {
    for (const a of original.arange) {
      const { t } = timeGrid(0, a.tEnd, a.h);
      const ratio = a.tEnd / a.h;
      if (Math.abs(ratio - Math.round(ratio)) < 1e-9) {
        expect(t.length).toBe(a.n);
        expect(t[t.length - 1]).toBe(a.last);
      }
    }
  });

  it('never runs past t_end (np.arange went to 2.001 s and 2.002 s here)', () => {
    const cases = original.arange.filter((a) => a.last > a.tEnd + 1e-9);
    expect(cases.length).toBe(2);
    for (const a of cases) {
      const { t } = timeGrid(0, a.tEnd, a.h);
      expect(t[t.length - 1]).toBe(a.tEnd);
      expect(t[t.length - 2]).toBeLessThan(a.tEnd);
      expect(t.length).toBe(a.n); // same number of points, the last one moved back to t_end
    }
  });

  it('counts 1.5 / 0.05 as 30 steps even though the division gives 29.999999999999996', () => {
    expect(timeGrid(0, 1.5, 0.05).t.length).toBe(31);
  });

  it('refuses a zero or negative step and an empty time span', () => {
    expect(() => timeGrid(0, 1, 0)).toThrow();
    expect(() => timeGrid(0, 1, -0.1)).toThrow();
    expect(() => timeGrid(1, 1, 0.1)).toThrow();
  });

  it('takes one short step when h is longer than the whole span', () => {
    expect(timeGrid(0, 0.05, 0.1).t).toEqual([0, 0.05]);
  });
});

describe('solvers give the same numbers as the original Python', () => {
  for (const s of original.solves) {
    const c = original.circuits[s.circuit];
    const vin = getSource(s.vin).vin;
    const f = (t, y) => rlcOde(t, y, c.R, c.L, c.C, vin);
    it(`${s.circuit}, ${s.vin}, t_end ${s.tEnd}: Euler, Heun and RK4`, () => {
      for (const method of ['euler', 'heun', 'rk4']) {
        const ref = s[method];
        const { t, y } = SOLVE[method](f, [0, 0], [0, s.tEnd], s[STEP[method]]);
        expect(t.length).toBe(ref.n);
        ref.idx.forEach((k, j) => {
          expectClose(t[k], ref.t[j], 1e-12);
          expectClose(y[k][0], ref.q[j]);
          expectClose(y[k][1], ref.i[j]);
        });
      }
    });
  }
});

describe('order of accuracy', () => {
  // Halving h should cut the error by about 2 (Euler), 4 (Heun) and 16 (RK4).
  const R = 1;
  const L = 0.5;
  const C = 0.05;
  const f = (t, y) => rlcOde(t, y, R, L, C, () => 1.0);
  const finalError = (solve, h) => {
    const { t, y } = solve(f, [0, 0], [0, 2], h);
    const k = t.length - 1;
    return Math.abs(y[k][0] / C - analyticalPoint(t[k], R, L, C).vc);
  };
  it.each([
    ['Euler', eulerSolve, 0.002, 2],
    ['Heun', heunSolve, 0.01, 4],
    ['RK4', rk4Solve, 0.02, 16],
  ])('%s', (_name, solve, h, expected) => {
    const ratio = finalError(solve, h) / finalError(solve, h / 2);
    expect(ratio).toBeGreaterThan(expected * 0.8);
    expect(ratio).toBeLessThan(expected * 1.25);
  });
});
