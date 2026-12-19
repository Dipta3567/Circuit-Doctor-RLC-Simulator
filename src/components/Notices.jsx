import { eulerWarning } from '../physics/simulate.js';
import { fixed, stepText } from '../utils/format.js';

// The coloured boxes under the cards: the Euler step warning from the Python
// version, plus the warnings it didn't have (RK4/Heun past their limits, a
// solver that blew up, and no exact solution for non-DC inputs).
export default function Notices({ sim }) {
  const { params, limits, results } = sim;
  const notes = [];

  const euler = eulerWarning(params.hEuler, limits.Euler);
  if (euler === 'error') {
    notes.push({
      kind: 'error',
      key: 'euler',
      text: (
        <>
          ⚠️ <strong>Euler Instability Detected!</strong> Your step size h={fixed(params.hEuler, 4)} exceeds the
          stability limit h_stable={stepText(limits.Euler)}. Euler solution will diverge!
        </>
      ),
    });
  } else if (euler === 'warning') {
    notes.push({
      kind: 'warning',
      key: 'euler',
      text: (
        <>
          ⚠️ Euler step size h={fixed(params.hEuler, 4)} is approaching the stability limit ({stepText(limits.Euler)}).
          Results may be inaccurate.
        </>
      ),
    });
  }

  for (const method of ['RK4', 'Heun']) {
    const key = method === 'RK4' ? 'rk4' : 'heun';
    if (params.show[key] && params.hRk4 >= limits[method]) {
      notes.push({
        kind: 'error',
        key,
        text: (
          <>
            ⚠️ <strong>{method} Instability Detected!</strong> The step size h={fixed(params.hRk4, 4)} is past the{' '}
            {method} stability limit {stepText(limits[method])} for this circuit, so {method} will diverge too.
          </>
        ),
      });
    }
  }

  for (const r of results) {
    if (r.failure) {
      notes.push({ kind: 'error', key: `fail-${r.method}`, text: <>{r.method} failed: {r.failure}</> });
    } else if (r.blowUp) {
      notes.push({
        kind: 'error',
        key: `blow-${r.method}`,
        text: (
          <>
            💥 {r.method} blew up at t = {stepText(r.blowUp.time, 4)} s (|Vc| went past 1,000,000 V), so its curve stops
            there.
          </>
        ),
      });
    }
  }

  if (sim.analyticUnavailable) {
    notes.push({
      kind: 'info',
      key: 'analytic',
      text: <>ℹ️ The analytical solution and the error analysis are only available for the DC step input.</>,
    });
  }

  if (notes.length === 0) return null;
  return (
    <div className="notices">
      {notes.map((n) => (
        <p key={n.key} className={`notice notice-${n.kind}`} role={n.kind === 'error' ? 'alert' : 'status'}>
          {n.text}
        </p>
      ))}
    </div>
  );
}
