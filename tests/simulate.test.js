import { describe, expect, it } from 'vitest';
import {
  benchmarkRows,
  DEFAULT_PARAMS,
  eulerWarning,
  findBlowUp,
  resultRows,
  RESULTS_HEADERS,
  runSimulation,
} from '../src/physics/simulate.js';
import { downsample } from '../src/utils/downsample.js';
import { csvCell, toCsv } from '../src/utils/csv.js';
import { fixed, pyExp, stepText } from '../src/utils/format.js';
import { waveformFigure } from '../src/components/WaveformChart.jsx';
import { errorFigure } from '../src/components/ErrorChart.jsx';
import { diagnosticsFigure } from '../src/components/StabilityDiagnostics.jsx';

const withParams = (changes) => ({ ...DEFAULT_PARAMS, ...changes, show: { ...DEFAULT_PARAMS.show, ...changes.show } });

describe('runSimulation', () => {
  it('runs Euler, RK4 and Heun in that order with the default settings', () => {
    const sim = runSimulation(DEFAULT_PARAMS);
    expect(sim.results.map((r) => r.method)).toEqual(['Euler', 'RK4', 'Heun']);
    expect(sim.results.map((r) => r.t.length)).toEqual([401, 201, 201]);
    expect(sim.info.dampingType).toBe('Overdamped');
    expect(sim.analytic.t.length).toBe(2000);
  });

  it('really hides Heun when "Show Heun\'s" is unticked (the Python version ran it anyway)', () => {
    const sim = runSimulation(withParams({ show: { heun: false } }));
    expect(sim.results.map((r) => r.method)).toEqual(['Euler', 'RK4']);
  });

  it('runs nothing, and does not crash, with every method unticked', () => {
    const sim = runSimulation(withParams({ show: { euler: false, rk4: false, heun: false } }));
    expect(sim.results).toEqual([]);
    expect(benchmarkRows(sim)).toEqual([]);
  });

  it('times each method on its own', () => {
    const sim = runSimulation(DEFAULT_PARAMS);
    for (const r of sim.results) {
      expect(r.runtimeMs).toBeGreaterThanOrEqual(0);
      expect(r.runtimeMs).toBeLessThan(2000);
    }
  });

  it('only has an exact solution and errors for the DC step', () => {
    for (const source of ['sine', 'square', 'ramp']) {
      const sim = runSimulation(withParams({ source }));
      expect(sim.analytic).toBeNull();
      expect(sim.analyticUnavailable).toBe(true);
      expect(sim.results.every((r) => r.error === null && r.maxError === null)).toBe(true);
    }
    expect(runSimulation(withParams({ show: { analytic: false } })).analyticUnavailable).toBe(false);
  });

  it('measures RK4 error against the exact value, not a line through 2000 points', () => {
    // R = 1 Ω, 10 s: interpolating the 2000-point curve reported 1.7e-5 for RK4;
    // the real error is 3.1e-7 (worked out with numpy from the original code).
    const sim = runSimulation(withParams({ R: 1, tEnd: 10 }));
    const rk4 = sim.results.find((r) => r.method === 'RK4');
    expect(rk4.maxError).toBeGreaterThan(2e-7);
    expect(rk4.maxError).toBeLessThan(4e-7);
    const euler = sim.results.find((r) => r.method === 'Euler');
    expect(euler.maxError).toBeGreaterThan(rk4.maxError * 100);
  });

  it('notices when a solver blows up and says when', () => {
    // A stiff circuit: every method with these step sizes is far past its limit.
    const sim = runSimulation(withParams({ L: 0.0001, C: 0.00001, tEnd: 0.2 }));
    for (const r of sim.results) {
      expect(r.blowUp).not.toBeNull();
      expect(r.blowUp.time).toBeLessThan(0.2);
      expect(r.maxError).toBe(Infinity);
    }
    expect(benchmarkRows(sim).every((row) => row['Max |Error|'] === 'blew up')).toBe(true);
    expect(runSimulation(DEFAULT_PARAMS).results.every((r) => r.blowUp === null)).toBe(true);
  });

  it('runs the four stability test step sizes with clipping and honest labels', () => {
    const sim = runSimulation(withParams({ R: 1 }));
    const runs = sim.diagnostics.runs;
    expect(runs.map((r) => r.status)).toEqual(['stable', 'stable', 'at the limit', 'UNSTABLE']);
    expect(runs[0].h).toBeCloseTo(0.025, 12);
    expect(runs[0].label).toBe('h=0.0250 (stable)');
    expect(sim.diagnostics.window).toBe(0.5);
    for (const run of runs) expect(Math.max(...run.vc.map(Math.abs))).toBeLessThanOrEqual(50);
  });

  it('keeps the stability test short for very stiff circuits instead of freezing', () => {
    const sim = runSimulation(withParams({ R: 10000, L: 0.0001, C: 0.00001 }));
    expect(sim.limits.Euler).toBeLessThan(1e-7);
    expect(sim.diagnostics.window).toBeCloseTo(1000 * sim.limits.Euler, 15);
    expect(sim.diagnostics.runs[0].t.length).toBeLessThanOrEqual(2002);
    expect(sim.diagnostics.runs[0].label).toMatch(/^h=\d\.\d\de-\d\d \(stable\)$/);
  });

  it('really uses the labelled step sizes when the stability limit is longer than 0.5 s', () => {
    // R·C = 1 s, so the Euler limit is 1 s. A 0.5 s window would give every run
    // one 0.5 s step, and all four lines would be the same.
    const sim = runSimulation(withParams({ R: 0.1, L: 100, C: 10 }));
    expect(sim.limits.Euler).toBeCloseTo(1, 9);
    expect(sim.diagnostics.window).toBeCloseTo(4 * sim.limits.Euler, 9);
    for (const run of sim.diagnostics.runs) {
      expect(run.t.length).toBeGreaterThanOrEqual(4);
      expect(run.t[1] - run.t[0]).toBeCloseTo(run.h, 12);
    }
  });
});

describe('warnings, table and export', () => {
  it('uses the Python thresholds for the Euler warning', () => {
    expect(eulerWarning(0.06, 0.05)).toBe('error');
    expect(eulerWarning(0.05, 0.05)).toBe('error');
    expect(eulerWarning(0.04, 0.05)).toBe('warning');
    expect(eulerWarning(0.03, 0.05)).toBeNull();
  });

  it('builds the benchmark rows like the Python DataFrame', () => {
    const rows = benchmarkRows(runSimulation(DEFAULT_PARAMS));
    expect(rows.map((r) => r.Method)).toEqual(['Euler', 'RK4', 'Heun']);
    expect(rows[0]['Steps Taken']).toBe(400); // 401 time points, 400 steps
    expect(rows[1]['Steps Taken']).toBe(200);
    expect(rows[0]['Step Size h']).toBe('0.00500');
    expect(rows[1]['Step Size h']).toBe('0.01000');
    expect(rows[0]['Max |Error|']).toMatch(/^\d\.\d\de-0\d$/);
    expect(rows[0]['Runtime (ms)']).toMatch(/^\d+\.\d\d$/);
    expect(benchmarkRows(runSimulation(withParams({ source: 'sine' })))[0]['Max |Error|']).toBe('-');
  });

  it('exports every point of every method in one CSV', () => {
    const sim = runSimulation(DEFAULT_PARAMS);
    const rows = resultRows(sim);
    expect(rows.length).toBe(401 + 201 + 201);
    const csv = toCsv(RESULTS_HEADERS, rows);
    const lines = csv.trim().split('\n');
    expect(lines[0]).toBe('Time (s),Charge q (C),Current i (A),Voltage Vc (V),Method');
    expect(lines[1]).toBe('0,0,0,0,Euler');
    expect(lines.length).toBe(rows.length + 1);
    expect(lines[lines.length - 1].endsWith(',Heun')).toBe(true);
  });

  it('writes CSV cells the way pandas does', () => {
    expect(csvCell(NaN)).toBe('');
    expect(csvCell(Infinity)).toBe('inf');
    expect(csvCell('Max |Error|')).toBe('Max |Error|');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
  });

  it('formats numbers like the Python f-strings', () => {
    expect(pyExp(3.1303e-7)).toBe('3.13e-07');
    expect(pyExp(12345)).toBe('1.23e+04');
    expect(pyExp(Infinity)).toBe('inf');
    expect(fixed(6.324555, 3)).toBe('6.325');
    expect(stepText(0.1127016)).toBe('0.11270');
    expect(stepText(2.25e-5)).toBe('2.25e-05');
  });
});

describe('charts', () => {
  it('keeps every spike when thinning a long trace for drawing', () => {
    const n = 100001;
    const x = Array.from({ length: n }, (_, k) => k);
    const y = x.map((k) => (k === 54321 ? 99 : k === 12345 ? -99 : Math.sin(k / 1000)));
    const d = downsample(x, y, 2400);
    expect(d.x.length).toBeLessThanOrEqual(2401);
    expect(d.y).toContain(99);
    expect(d.y).toContain(-99);
    expect(d.x[0]).toBe(0);
    expect(d.x[d.x.length - 1]).toBe(n - 1);
    expect(downsample([1, 2], [3, 4])).toEqual({ x: [1, 2], y: [3, 4] });
  });

  it('builds figures that Plotly accepts, with one legend entry per method', async () => {
    const m = await import('plotly.js-basic-dist-min');
    const Plotly = m.default ?? m;
    const sim = runSimulation(withParams({ R: 1, tEnd: 10, hEuler: 0.0001 }));
    for (const build of [waveformFigure, errorFigure, diagnosticsFigure]) {
      const { data, layout } = build(sim);
      expect(Plotly.validate(data, layout)).toBeUndefined();
    }
    const wave = waveformFigure(sim);
    expect(wave.data.filter((t) => t.showlegend !== false).map((t) => t.name)).toEqual(['Euler', 'RK4', 'Heun', 'Analytical']);
    expect(wave.data[0].x.length).toBeLessThanOrEqual(2401); // 100,001 Euler points thinned for drawing
    expect(errorFigure(sim).data.every((t) => t.y.every((v) => v > 0))).toBe(true);
  });

  it('stops a blown-up curve where it blew up', () => {
    const sim = runSimulation(withParams({ L: 0.0001, C: 0.00001, tEnd: 0.2 }));
    const euler = sim.results[0];
    const trace = waveformFigure(sim).data[0];
    expect(trace.x.length).toBe(euler.blowUp.index);
    expect(findBlowUp([0, 1e9], [0, 0], 1)).toBe(1);
    expect(findBlowUp([0, NaN], [0, 0], 1)).toBe(1);
    expect(findBlowUp([0, 1], [0, 0], 1)).toBe(-1);
  });
});
