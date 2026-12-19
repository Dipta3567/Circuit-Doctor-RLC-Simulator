// The four input voltages Vin(t) from make_vin() in app.py.
export const SOURCES = [
  { id: 'dc', label: 'DC Step (V₀ = 1 V)', vin: () => 1.0 },
  { id: 'sine', label: 'Sinusoidal (1 V, 1 Hz)', vin: (t) => Math.sin(2 * Math.PI * 1.0 * t) },
  { id: 'square', label: 'Square Wave (1 Hz)', vin: (t) => ((t % 1.0) < 0.5 ? 1.0 : -1.0) },
  { id: 'ramp', label: 'Ramp (0→1 V over 1s)', vin: (t) => Math.min(t, 1.0) },
];

export function getSource(id) {
  const source = SOURCES.find((s) => s.id === id);
  if (!source) throw new Error(`Unknown source type: ${id}`);
  return source;
}
