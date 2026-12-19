import { useMemo } from 'react';
import Plot from './Plot.jsx';
import { axis, baseLayout } from './chartTheme.js';
import { COLORS } from '../physics/simulate.js';
import { downsample } from '../utils/downsample.js';

const LAYOUT = {
  ...baseLayout(520),
  margin: { l: 60, r: 20, t: 40, b: 50 },
  xaxis: axis('Time (s)', { anchor: 'y2' }),
  yaxis: axis('Voltage (V)', { domain: [0.56, 1] }),
  yaxis2: axis('Current (A)', { domain: [0, 0.44] }),
  annotations: [
    { text: 'Capacitor Voltage  Vc(t) = q(t)/C', x: 0.5, y: 1.0, xref: 'paper', yref: 'paper', xanchor: 'center', yanchor: 'bottom', showarrow: false, font: { size: 14 } },
    { text: 'Loop Current  i(t)', x: 0.5, y: 0.44, xref: 'paper', yref: 'paper', xanchor: 'center', yanchor: 'bottom', showarrow: false, font: { size: 14 } },
  ],
};

/**
 * The main figure: capacitor voltage on top, loop current below, sharing the
 * time axis (make_subplots(rows=2, shared_xaxes=True) in Python).
 */
export function waveformFigure(sim) {
  const data = [];
  for (const r of sim.results) {
    if (r.failure) continue;
    // A solver that blew up is drawn up to that point, so the others stay readable.
    const end = r.blowUp ? r.blowUp.index : r.t.length;
    const t = r.t.slice(0, end);
    const line = { color: COLORS[r.method], width: 2 };
    const v = downsample(t, r.vc.slice(0, end));
    const i = downsample(t, r.i.slice(0, end));
    data.push({ x: v.x, y: v.y, name: r.method, type: 'scatter', mode: 'lines', line, legendgroup: r.method });
    data.push({ x: i.x, y: i.y, name: r.method, type: 'scatter', mode: 'lines', line, legendgroup: r.method, showlegend: false, yaxis: 'y2' });
  }
  if (sim.analytic) {
    const line = { color: COLORS.Analytical, width: 1.5, dash: 'dash' };
    const { t, vc, i } = sim.analytic;
    data.push({ x: t, y: vc, name: 'Analytical', type: 'scatter', mode: 'lines', line, legendgroup: 'Analytical' });
    data.push({ x: t, y: i, name: 'Analytical', type: 'scatter', mode: 'lines', line, legendgroup: 'Analytical', showlegend: false, yaxis: 'y2' });
  }
  return { data, layout: LAYOUT };
}

export default function WaveformChart({ sim }) {
  const { data, layout } = useMemo(() => waveformFigure(sim), [sim]);
  return <Plot data={data} layout={layout} label="Capacitor voltage and loop current over time for each method" />;
}
