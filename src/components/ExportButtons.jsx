import { BENCHMARK_HEADERS, RESULTS_HEADERS, resultRows } from '../physics/simulate.js';
import { downloadText, toCsv } from '../utils/csv.js';

// The two download buttons from the "Export Results" section.
export default function ExportButtons({ sim, benchRows }) {
  const hasResults = sim.results.some((r) => !r.failure);
  return (
    <div className="exports">
      <button
        type="button"
        className="button"
        disabled={!hasResults}
        onClick={() => downloadText(toCsv(RESULTS_HEADERS, resultRows(sim)), 'circuit_doctor_results.csv')}
      >
        📥 Download CSV (All Methods)
      </button>
      <button
        type="button"
        className="button"
        disabled={benchRows.length === 0}
        onClick={() => downloadText(toCsv(BENCHMARK_HEADERS, benchRows), 'circuit_doctor_benchmark.csv')}
      >
        📊 Download Benchmark Table
      </button>
    </div>
  );
}
