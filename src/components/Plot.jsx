import { useEffect, useRef, useState } from 'react';

// A small React wrapper around Plotly, the same chart library the Python
// version used (plotly.graph_objects). Plotly draws into a plain <div>, so
// React gives it the div with useRef and redraws it in useEffect whenever the
// data or layout change. Plotly is loaded on first use, so the page itself
// appears before the 1 MB chart library has finished downloading.

let plotlyPromise = null;
function loadPlotly() {
  if (!plotlyPromise) {
    plotlyPromise = import('plotly.js-basic-dist-min').then((m) => m.default ?? m);
  }
  return plotlyPromise;
}

// Plotly 4 shows a "Share chart..." button by default that uploads the chart's
// data to Plotly Cloud. Everything here stays in the browser, so it is off.
export const BASE_CONFIG = { responsive: true, displaylogo: false, showSendToCloud: false };

export default function Plot({ data, layout, config, label }) {
  const ref = useRef(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    loadPlotly()
      .then((Plotly) => {
        if (!cancelled && ref.current) Plotly.react(ref.current, data, layout, { ...BASE_CONFIG, ...config });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [data, layout, config]);

  // Free Plotly's memory when the chart leaves the page.
  useEffect(() => {
    const el = ref.current;
    return () => {
      if (plotlyPromise && el) plotlyPromise.then((Plotly) => Plotly.purge(el)).catch(() => {});
    };
  }, []);

  if (failed) return <p className="notice notice-error">The chart library could not be loaded.</p>;
  return <div ref={ref} className="plot" role="img" aria-label={label} style={{ minHeight: layout?.height }} />;
}
