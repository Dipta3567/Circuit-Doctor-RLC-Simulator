import { describe, expect, it } from 'vitest';
import original from './original-python-outputs.json';
import {
  amplification,
  analyticalPoint,
  analyticalSolution,
  eigenvalues,
  eulerStabilityLimit,
  getDampingInfo,
  isClose,
  linspace,
  rlcOde,
  stabilityLimit,
} from '../src/physics/circuit.js';
import { eulerSolve, rk4Solve } from '../src/physics/solvers.js';

const circuits = original.circuits;
const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);

describe('damping info', () => {
  it('gives the same α, ω₀ and ζ as the Python version for every circuit', () => {
    for (const c of Object.values(circuits)) {
      const info = getDampingInfo(c.R, c.L, c.C);
      expect(info.alpha).toBe(c.alpha);
      expect(rel(info.omega0, c.omega0)).toBeLessThan(1e-15);
      expect(rel(info.dampingRatio, c.damping_ratio)).toBeLessThan(1e-15);
    }
  });

  it('gives the same damping type, except just below critical damping', () => {
    for (const [name, c] of Object.entries(circuits)) {
      const { dampingType } = getDampingInfo(c.R, c.L, c.C);
      if (name === 'near_critical_below') {
        // α is 0.07% below ω₀: inside the 0.1% band, so critical, like 0.09% above.
        expect(c.damping_type).toBe('Underdamped');
        expect(dampingType).toBe('Critically Damped');
      } else {
        expect(dampingType).toBe(c.damping_type);
      }
    }
    expect(getDampingInfo(6.33, 0.5, 0.05).dampingType).toBe('Critically Damped');
  });

  it('copies np.isclose, including its atol of 1e-8', () => {
    expect(isClose(1, 1.0009, 1e-3)).toBe(true);
    expect(isClose(1, 1.0011, 1e-3)).toBe(false);
    expect(isClose(0, 5e-9)).toBe(true);
  });
});

describe('Euler stability limit', () => {
  // Run Euler on the DC step and see whether the swing around 1 V shrinks or grows.
  const swing = (c, h, T) => {
    const f = (t, y) => rlcOde(t, y, c.R, c.L, c.C, () => 1.0);
    const { y } = eulerSolve(f, [0, 0], [0, T], h);
    const part = (from, to) => {
      let m = 0;
      for (let k = Math.floor(from * y.length); k < Math.floor(to * y.length); k++) {
        const v = Math.abs(y[k][0] / c.C - 1);
        m = Number.isFinite(v) && v > m ? v : Number.isFinite(v) ? m : Infinity;
      }
      return m;
    };
    return { early: part(0.25, 0.5), late: part(0.75, 1) };
  };
  const settles = (c, h, T) => {
    const { early, late } = swing(c, h, T);
    return late < early || late < 1e-9;
  };

  it('matches the Python value for strongly overdamped circuits, where its formula was right', () => {
    for (const name of ['default_overdamped', 'stiff']) {
      const c = circuits[name];
      expect(rel(eulerStabilityLimit(c.R, c.L, c.C), c.h_stable_original)).toBeLessThan(1e-12);
    }
  });

  it('is the true limit: just below it Euler settles, just above it Euler blows up', () => {
    for (const name of ['default_overdamped', 'underdamped', 'light_damping', 'critical', 'mild_overdamped']) {
      const c = circuits[name];
      const h = eulerStabilityLimit(c.R, c.L, c.C);
      const T = 4000 * h;
      expect(settles(c, 0.95 * h, T), `${name} below`).toBe(true);
      expect(settles(c, 1.05 * h, T), `${name} above`).toBe(false);
    }
  });

  it('shows the Python limit was 5 times too big for R = 1 Ω: Euler diverges at 90% of it', () => {
    const c = circuits.underdamped;
    expect(c.h_stable_original).toBeCloseTo(0.27305, 5);
    expect(eulerStabilityLimit(c.R, c.L, c.C)).toBeCloseTo(0.05, 12);
    expect(settles(c, 0.9 * c.h_stable_original, 10)).toBe(false);
    expect(swing(c, 0.9 * c.h_stable_original, 10).late).toBeGreaterThan(1e6);
  });

  it('is about 2/α at critical damping, where the Python version gave half of that', () => {
    const c = circuits.critical;
    const alpha = c.R / (2 * c.L);
    expect(eulerStabilityLimit(c.R, c.L, c.C)).toBeCloseTo(2 / alpha, 2);
    expect(c.h_stable_original).toBeCloseTo(1 / alpha, 3);
  });

  it('agrees with the general scan-and-bisect search', () => {
    for (const c of Object.values(circuits)) {
      expect(rel(stabilityLimit('Euler', c.R, c.L, c.C), eulerStabilityLimit(c.R, c.L, c.C))).toBeLessThan(1e-8);
    }
  });
});

describe('Heun and RK4 stability limits', () => {
  it('gives the textbook limits for a real eigenvalue: 2/|λ| for Heun, 2.785/|λ| for RK4', () => {
    const c = circuits.stiff; // overdamped, so both eigenvalues are real
    const lamMax = Math.max(...eigenvalues(c.R, c.L, c.C).map((l) => Math.abs(l.re)));
    expect(stabilityLimit('Heun', c.R, c.L, c.C) * lamMax).toBeCloseTo(2, 6);
    expect(stabilityLimit('RK4', c.R, c.L, c.C) * lamMax).toBeCloseTo(2.785293563, 6);
  });

  it('finds where |amplification| reaches 1', () => {
    const c = circuits.light_damping;
    const [lam] = eigenvalues(c.R, c.L, c.C);
    for (const method of ['Heun', 'RK4']) {
      const h = stabilityLimit(method, c.R, c.L, c.C);
      expect(amplification(method, { re: h * lam.re, im: h * lam.im })).toBeCloseTo(1, 9);
      expect(amplification(method, { re: 0.9 * h * lam.re, im: 0.9 * h * lam.im })).toBeLessThan(1);
    }
  });

  it('explains the stiff recording: RK4 at h = 0.01 is far past its limit, and it blew up to 1e202', () => {
    const c = circuits.stiff;
    expect(stabilityLimit('RK4', c.R, c.L, c.C)).toBeLessThan(0.0001);
    const s = original.solves.find((x) => x.circuit === 'stiff');
    expect(Math.abs(s.rk4.q[s.rk4.q.length - 1] / c.C)).toBeGreaterThan(1e200);
  });
});

describe('analytical solution (DC step)', () => {
  it('gives the same charge and voltage as the Python formulas', () => {
    for (const a of original.analytical) {
      const c = circuits[a.circuit];
      const t = linspace(0, a.tEnd, 2000);
      const { q, vc } = analyticalSolution(t, c.R, c.L, c.C, 1.0);
      a.idx.forEach((k, j) => {
        expect(Math.abs(t[k] - a.t[j])).toBeLessThan(1e-15);
        // For α within 0.1% of ω₀ Python used the α = ω₀ formula; this version
        // uses the exact one, so the two differ a little there (see the next test).
        const tol = { critical: 1e-5, near_critical_above: 1e-3 }[a.circuit] ?? 1e-12;
        expect(Math.abs(vc[k] - a.vc[j])).toBeLessThan(tol);
        expect(Math.abs(q[k] - a.q[j])).toBeLessThan(tol * c.C);
      });
    }
  });

  it('is exact near critical damping (the Python α = ω₀ shortcut was 0.0002 V off for R = 6.33 Ω)', () => {
    const a = original.analytical.find((x) => x.circuit === 'near_critical_above' && x.tEnd === 2);
    const c = circuits.near_critical_above;
    const f = (t, y) => rlcOde(t, y, c.R, c.L, c.C, () => 1.0);
    const { t, y } = rk4Solve(f, [0, 0], [0, 2], 2 / 1999);
    let worstPython = 0;
    a.idx.forEach((k, j) => {
      const truth = y[k][0] / c.C; // RK4 with a tiny step, same grid as linspace(0, 2, 2000)
      expect(Math.abs(analyticalPoint(t[k], c.R, c.L, c.C).vc - truth)).toBeLessThan(1e-9);
      worstPython = Math.max(worstPython, Math.abs(a.vc[j] - truth));
    });
    expect(worstPython).toBeGreaterThan(1e-4);
  });

  it('gives the current from the formula; Python got it from np.gradient, 0.005 A off at t = 0', () => {
    const a = original.analytical.find((x) => x.circuit === 'underdamped' && x.tEnd === 10);
    const c = circuits.underdamped;
    const { i } = analyticalSolution(linspace(0, 10, 2000), c.R, c.L, c.C);
    expect(i[0]).toBe(0); // the circuit starts with no current
    expect(Math.abs(a.i_gradient[0])).toBeGreaterThan(0.004);
    // In the middle np.gradient is close, so both agree there.
    a.idx.slice(1, -1).forEach((k, j) => expect(Math.abs(i[k] - a.i_gradient[j + 1])).toBeLessThan(1e-3));
  });

  it('current is the derivative of the charge, in every damping case', () => {
    for (const c of Object.values(circuits)) {
      const tau = 1 / getDampingInfo(c.R, c.L, c.C).omega0;
      for (const t of [0.3 * tau, tau, 3 * tau]) {
        const d = 1e-6 * tau;
        const slope = (analyticalPoint(t + d, c.R, c.L, c.C).q - analyticalPoint(t - d, c.R, c.L, c.C).q) / (2 * d);
        const { i } = analyticalPoint(t, c.R, c.L, c.C);
        expect(Math.abs(slope - i)).toBeLessThan(1e-6 * Math.max(Math.abs(i), c.C / tau));
      }
    }
  });

  it('agrees with RK4 at a tiny step for every damping case', () => {
    for (const c of Object.values(circuits)) {
      const tau = 1 / getDampingInfo(c.R, c.L, c.C).omega0;
      const h = Math.min(tau, eulerStabilityLimit(c.R, c.L, c.C)) / 50;
      const T = 300 * h;
      const f = (t, y) => rlcOde(t, y, c.R, c.L, c.C, () => 1.0);
      const { t, y } = rk4Solve(f, [0, 0], [0, T], h);
      t.forEach((time, k) => {
        expect(Math.abs(y[k][0] / c.C - analyticalPoint(time, c.R, c.L, c.C).vc)).toBeLessThan(1e-7);
      });
    }
  });

  it('stays finite for a stiff circuit long after cosh(βt) would overflow', () => {
    const c = circuits.stiff;
    const p = analyticalPoint(0.5, c.R, c.L, c.C);
    expect(p.vc).toBeCloseTo(1, 12);
    expect(Number.isFinite(p.i)).toBe(true);
  });
});
