import { useMemo } from 'react';
import Plot from './Plot.jsx';
import { axis, baseLayout } from './chartTheme.js';
import { stepText } from '../utils/format.js';

const LINE_COLORS = ['#3fb950', '#58a6ff', '#d29922', '#f85149'];

const LAYOUT = {
  ...baseLayout(280),
  margin: { l: 60, r: 20, t: 20, b: 40 },
  xaxis: axis('Time (s)'),
  yaxis: axis('Vc(t)'),
};

/** Euler at four step sizes around the limit, one line each. */
export function diagnosticsFigure(sim) {
  const data = sim.diagnostics.runs.map((run, k) => ({
    x: run.t,
    y: run.vc,
    name: run.label,
    type: 'scatter',
    mode: 'lines',
    line: { color: LINE_COLORS[k], width: 1.5 },
  }));
  return { data, layout: LAYOUT };
}

// The "Euler Stability Diagnostics" expander: watch Euler go from settling to
// blowing up as the step size passes the limit.
export default function StabilityDiagnostics({ sim }) {
  const { diagnostics, limits } = sim;
  const { data, layout } = useMemo(() => diagnosticsFigure(sim), [sim]);
  return (
    <details className="expander">
      <summary>🔬 Euler Stability Diagnostics</summary>
      <div className="expander-body">
        <p>
          <strong>Stability limit for current circuit:</strong> <code>h_stable = {stepText(limits.Euler)} s</code>
        </p>
        <p>
          The Euler method becomes unstable when <code>h &gt; h_stable</code>. Below you can see how different step
          sizes affect stability over the first {stepText(diagnostics.window, 4)} s (values clipped to ±50 V).
        </p>
        <Plot data={data} layout={layout} label="Euler at half, 0.9, 1 and 1.5 times the stability limit" />
      </div>
    </details>
  );
}
