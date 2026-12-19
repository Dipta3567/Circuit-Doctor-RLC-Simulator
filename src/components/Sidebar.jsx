import NumberField from './NumberField.jsx';
import SliderField from './SliderField.jsx';
import { SOURCES } from '../physics/sources.js';

// Everything that was inside `with st.sidebar:` in app.py.
export default function Sidebar({ params, onChange }) {
  const set = (key) => (value) => onChange((p) => ({ ...p, [key]: value }));
  const toggle = (key) => (e) => {
    const checked = e.target.checked;
    onChange((p) => ({ ...p, show: { ...p.show, [key]: checked } }));
  };

  return (
    <aside className="sidebar" aria-label="Simulation settings">
      <section>
        <h2>🔧 Circuit Parameters</h2>
        <NumberField label="Resistance R (Ω)" value={params.R} min={0.1} max={10000} step={0.0001} decimals={4} onChange={set('R')} />
        <NumberField label="Inductance L (H)" value={params.L} min={0.0001} max={100} step={0.0001} decimals={4} onChange={set('L')} />
        <NumberField label="Capacitance C (F)" value={params.C} min={0.00001} max={10} step={0.00001} decimals={5} onChange={set('C')} />
      </section>

      <section>
        <h2>⚙️ Solver Settings</h2>
        <SliderField label="Simulation Time (s)" value={params.tEnd} min={0.1} max={10} step={0.1} decimals={1} onChange={set('tEnd')} />
        <SliderField label="Euler Step Size h" value={params.hEuler} min={0.0001} max={0.1} step={0.0001} decimals={4} onChange={set('hEuler')} />
        <SliderField
          label="RK4 and Heun Step Size h"
          value={params.hRk4}
          min={0.0001}
          max={0.1}
          step={0.0001}
          decimals={4}
          onChange={set('hRk4')}
          hint="Heun's method uses this step size too."
        />
      </section>

      <section>
        <h2>📡 Input Voltage Vin(t)</h2>
        <div className="field">
          <label htmlFor="source">Source Type</label>
          <select id="source" value={params.source} onChange={(e) => set('source')(e.target.value)}>
            {SOURCES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
      </section>

      <section>
        <h2>🎛️ Display Options</h2>
        <fieldset className="checks">
          <legend className="visually-hidden">Methods to show</legend>
          <label><input type="checkbox" checked={params.show.euler} onChange={toggle('euler')} /> Show Euler</label>
          <label><input type="checkbox" checked={params.show.rk4} onChange={toggle('rk4')} /> Show RK4</label>
          <label><input type="checkbox" checked={params.show.heun} onChange={toggle('heun')} /> Show Heun&apos;s</label>
          <label><input type="checkbox" checked={params.show.analytic} onChange={toggle('analytic')} /> Show Analytical</label>
        </fieldset>
      </section>
    </aside>
  );
}
