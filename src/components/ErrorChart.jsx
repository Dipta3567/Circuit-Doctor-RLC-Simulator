import { useMemo } from 'react';
import Plot from './Plot.jsx';
import { axis, baseLayout } from './chartTheme.js';
import { COLORS } from '../physics/simulate.js';
import { downsample } from '../utils/downsample.js';

const LAYOUT = {
  ...baseLayout(280),
  margin: { l: 60, r: 20, t: 20, b: 40 },
  xaxis: axis('Time (s)'),
  yaxis: axis('|Error| in Vc(t)', { type: 'log', exponentformat: 'e' }),
};

/**
 * |numerical − exact| in Vc(t) on a log scale. Zero errors (like at t = 0)
 * can't be drawn on a log axis, so they are left out.
 */
export function errorFigure(sim) {
  const data = sim.results
    .filter((r) => r.error)
    .map((r) => {
      const end = r.blowUp ? r.blowUp.index : r.t.length;
      const t = [];
      const e = [];
      for (let k = 0; k < end; k++) {
        if (r.error[k] > 0) {
          t.push(r.t[k]);
          e.push(r.error[k]);
        }
      }
      const d = downsample(t, e);
      return { x: d.x, y: d.y, name: r.method, type: 'scatter', mode: 'lines', line: { color: COLORS[r.method], width: 1.5 } };
    });
  return { data, layout: LAYOUT };
}

export default function ErrorChart({ sim }) {
  const { data, layout } = useMemo(() => errorFigure(sim), [sim]);
  return <Plot data={data} layout={layout} label="Error of each method against the exact solution, log scale" />;
}
