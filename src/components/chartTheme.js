// The dark "oscilloscope" colours from the Python version's Plotly layouts.
export const BG = '#0d1117';
export const GRID = '#21262d';
export const ZERO = '#30363d';
export const TEXT = '#e6edf3';

export const baseLayout = (height) => ({
  height,
  paper_bgcolor: BG,
  plot_bgcolor: BG,
  font: { color: TEXT, family: 'Inter, Segoe UI, system-ui, sans-serif' },
  legend: { bgcolor: GRID, bordercolor: ZERO, borderwidth: 1 },
  hovermode: 'x unified',
});

export const axis = (title, extra = {}) => ({
  title: { text: title },
  gridcolor: GRID,
  zerolinecolor: ZERO,
  ...extra,
});
