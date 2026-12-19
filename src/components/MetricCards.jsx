import { fixed } from '../utils/format.js';

const BADGE = {
  Underdamped: 'underdamped',
  Overdamped: 'overdamped',
  'Critically Damped': 'critical',
};

// The four cards at the top of the page.
export default function MetricCards({ info }) {
  return (
    <div className="metrics">
      <div className="metric-card">
        <h3>{fixed(info.alpha, 3)}</h3>
        <p>Damping Coeff α (rad/s)</p>
      </div>
      <div className="metric-card">
        <h3>{fixed(info.omega0, 3)}</h3>
        <p>Natural Freq ω₀ (rad/s)</p>
      </div>
      <div className="metric-card">
        <h3>{fixed(info.dampingRatio, 3)}</h3>
        <p>Damping Ratio ζ</p>
      </div>
      <div className="metric-card">
        <h3>
          <span className={`status-badge ${BADGE[info.dampingType]}`}>{info.dampingType}</span>
        </h3>
        <p>System Behavior</p>
      </div>
    </div>
  );
}
