import { BENCHMARK_HEADERS } from '../physics/simulate.js';

// The "Performance Benchmarking" table (st.dataframe in Python).
export default function BenchmarkTable({ rows }) {
  if (rows.length === 0) return <p className="muted">Tick at least one method in the sidebar to compare them.</p>;
  return (
    <div className="table-wrap">
      <table className="bench">
        <thead>
          <tr>
            {BENCHMARK_HEADERS.map((h) => (
              <th key={h} scope="col">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.Method}>
              {BENCHMARK_HEADERS.map((h) =>
                h === 'Method' ? <th key={h} scope="row">{row[h]}</th> : <td key={h}>{row[h]}</td>,
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
