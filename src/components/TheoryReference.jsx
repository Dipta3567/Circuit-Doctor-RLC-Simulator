import { fixed, stepText } from '../utils/format.js';

// The "Theory Reference" expander, with the current circuit's numbers.
export default function TheoryReference({ sim }) {
  const { info, limits } = sim;
  return (
    <details className="expander">
      <summary>📚 Theory Reference - Critical Damping</summary>
      <div className="expander-body theory">
        <div>
          <p>
            <strong>Critically Damped System (α = ω₀):</strong>
          </p>
          <p>
            When R/(2L) = 1/√(LC), the system exhibits critical damping: the fastest decay without oscillation.
          </p>
          <p>
            <strong>Governing ODE:</strong>
          </p>
          <p className="formula">L·(d²q/dt²) + R·(dq/dt) + q/C = Vin(t)</p>
          <p>
            <strong>Analytical Solution (DC Step):</strong>
          </p>
          <p className="formula">q(t) = C·V₀·[1 − e^(−αt)·(1 + αt)]</p>
          <p>
            <strong>Key Characteristic:</strong>
          </p>
          <ul>
            <li>No overshoot or oscillation</li>
            <li>Fastest settling without ringing</li>
            <li>Damping ratio ζ = 1.0</li>
          </ul>
        </div>
        <div>
          <p>
            <strong>Current Circuit Analysis:</strong>
          </p>
          <ul>
            <li>Damping coefficient α = <code>{fixed(info.alpha, 4)}</code> rad/s</li>
            <li>Natural frequency ω₀ = <code>{fixed(info.omega0, 4)}</code> rad/s</li>
            <li>Damping ratio ζ = <code>{fixed(info.dampingRatio, 4)}</code></li>
            <li>
              Current Type: <strong>{info.dampingType}</strong>
            </li>
            <li>Euler stability: h &lt; <code>{stepText(limits.Euler)}</code> s</li>
            <li>Heun stability: h &lt; <code>{stepText(limits.Heun)}</code> s</li>
            <li>RK4 stability: h &lt; <code>{stepText(limits.RK4)}</code> s</li>
          </ul>
          <p>
            <strong>Numerical Methods:</strong>
          </p>
          <ul>
            <li>
              <strong>Euler</strong>: 1st order, prone to instability
            </li>
            <li>
              <strong>RK4</strong>: 4th order, excellent for this problem
            </li>
            <li>
              <strong>Heun&apos;s</strong>: 2nd order (local error O(h³)), better than Euler
            </li>
          </ul>
        </div>
      </div>
    </details>
  );
}
