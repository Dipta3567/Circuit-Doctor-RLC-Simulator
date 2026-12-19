import { useDeferredValue, useMemo, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import MetricCards from './components/MetricCards.jsx';
import Notices from './components/Notices.jsx';
import WaveformChart from './components/WaveformChart.jsx';
import ErrorChart from './components/ErrorChart.jsx';
import BenchmarkTable from './components/BenchmarkTable.jsx';
import ExportButtons from './components/ExportButtons.jsx';
import StabilityDiagnostics from './components/StabilityDiagnostics.jsx';
import TheoryReference from './components/TheoryReference.jsx';
import { benchmarkRows, DEFAULT_PARAMS, runSimulation } from './physics/simulate.js';

// Streamlit reran the whole script top to bottom on every change. React does
// the same idea with state: the sidebar changes `params`, and everything below
// is worked out again from it.
export default function App() {
  const [params, setParams] = useState(DEFAULT_PARAMS);
  // While a slider is dragged, keep the page responsive and catch up after.
  const deferred = useDeferredValue(params);
  const sim = useMemo(() => runSimulation(deferred), [deferred]);
  const benchRows = useMemo(() => benchmarkRows(sim), [sim]);
  const updating = deferred !== params;

  return (
    <div className="app">
      <Sidebar params={params} onChange={setParams} />
      <main className="main" aria-busy={updating}>
        <header className="header">
          <h1>⚡ The Circuit Doctor</h1>
          <p>Interactive Numerical ODE Solver for RLC Circuit Transient Analysis</p>
        </header>

        <MetricCards info={sim.info} />
        <Notices sim={sim} />

        <section className="panel" aria-label="Waveforms">
          <WaveformChart sim={sim} />
        </section>

        {sim.analytic && sim.results.some((r) => r.error) && (
          <section className="panel">
            <h2>📊 Error Analysis vs Analytical Solution</h2>
            <ErrorChart sim={sim} />
          </section>
        )}

        <section className="panel">
          <h2>🏁 Performance Benchmarking</h2>
          <BenchmarkTable rows={benchRows} />
        </section>

        <section className="panel">
          <h2>💾 Export Results</h2>
          <ExportButtons sim={sim} benchRows={benchRows} />
        </section>

        <StabilityDiagnostics sim={sim} />
        <TheoryReference sim={sim} />
      </main>
    </div>
  );
}
