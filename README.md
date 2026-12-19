# ⚡ The Circuit Doctor

An interactive, browser-based simulator for the transient response of a series RLC circuit that compares the Euler, Heun and RK4 ODE solvers against the exact solution.

**⚡ Live demo: [circuit-doctor-rlc-simulator.diptadhor2002.workers.dev](https://circuit-doctor-rlc-simulator.diptadhor2002.workers.dev/)** (hosted on Cloudflare Workers)

Users set R, L and C, choose an input voltage, and see the capacitor voltage and loop current computed by three numerical methods side by side. The app reports each method's error, runtime and step count, and shows where each method's step size makes it unstable. All computation runs in the browser; there is no backend.

## Features

**Circuit and solver settings**

- Resistance R (0.1–10,000 Ω), inductance L (0.0001–100 H) and capacitance C (0.00001–10 F), with validation on every field. An invalid entry shows a message, and the last valid value stays in use.
- Simulation time (0.1–10 s), an Euler step size, and a shared step size for RK4 and Heun.
- Four input voltages: DC step (1 V), sine (1 V, 1 Hz), square wave (1 Hz) and a ramp from 0 to 1 V over 1 s.
- Toggles to show or hide Euler, RK4, Heun and the analytical solution.

**Results**

- Cards for the damping coefficient α, natural frequency ω₀, damping ratio ζ and the damping type (underdamped, critically damped or overdamped).
- Linked charts of capacitor voltage Vc(t) and loop current i(t) for every method, with the exact solution as a dashed line. Charts support zoom, pan, hover and PNG export (powered by Plotly).
- A log-scale error chart comparing each method with the exact solution (DC step input only).
- A benchmark table with steps taken, runtime, maximum error and step size for each method.
- Warnings when a step size is near or past a method's stability limit, and a message naming any solver that diverges and when.
- CSV export of every computed point from every method, and of the benchmark table.

**Euler stability diagnostics**

- Euler runs at 0.5×, 0.9×, 1.0× and 1.5× its stability limit, plotted together to show the transition from decaying to diverging.

**Theory reference**

- The governing equation, the critically damped solution, and the current circuit's parameters and stability limits for all three methods.

## How it works

Kirchhoff's voltage law around the loop gives a second-order ODE in the capacitor charge q:

```
L·q'' + R·q' + q/C = Vin(t)
```

With the state y = [q, i], it becomes the first-order system the solvers integrate:

```
dq/dt = i
di/dt = (Vin(t) − R·i − q/C) / L
```

- α = R / 2L is the damping coefficient and ω₀ = 1 / √(LC) the natural frequency. α < ω₀ is underdamped (oscillating), α = ω₀ (within 0.1%) is critically damped, and α > ω₀ is overdamped.
- For the DC step input, a closed-form solution exists, so each method's error is measured against the exact value at every time step.
- Each method is stable only below a certain step size. For Euler the limit is h < 2·(−Re λ) / |λ|² over the eigenvalues λ = −α ± √(α² − ω₀²), which is 2α/ω₀² for an underdamped circuit. Lightly damped circuits therefore need very small Euler steps. The Heun and RK4 limits are found numerically from their stability polynomials.

## Tech stack

| Part | Technology |
| --- | --- |
| UI | [React](https://react.dev) 19 (JavaScript/JSX) |
| Charts | [Plotly.js](https://plotly.com/javascript/) (`plotly.js-basic-dist-min`), loaded on demand |
| Build tool and dev server | [Vite](https://vite.dev) 8 |
| Physics and solvers | Plain JavaScript modules in `src/physics/`, independent of React |
| Tests | [Vitest](https://vitest.dev) 5, [Testing Library](https://testing-library.com), jsdom |

## Requirements

- [Node.js](https://nodejs.org) 22.12 or newer (22.x) or 24 or newer, with npm.
  - Some test dependencies (jsdom) declare Node 22.22.2+ or 24.15+. On earlier 22.x versions, `npm install` prints `EBADENGINE` warnings.
  - The project has been tested on Windows 11 with Node 22.20.0, where installation printed those warnings and the build and all tests passed. It has not been tested on macOS or Linux, but it uses no platform-specific code or scripts.

No database, API keys or other services are required.

## Installation

### Windows (PowerShell)

```powershell
git clone https://github.com/Dipta3567/Circuit-Doctor-RLC-Simulator.git
cd Circuit-Doctor-RLC-Simulator
node -v
npm install
```

### macOS / Linux

```bash
git clone https://github.com/Dipta3567/Circuit-Doctor-RLC-Simulator.git
cd Circuit-Doctor-RLC-Simulator
node -v
npm install
```

`node -v` should print a version that meets the requirements above.

## Configuration

The app needs no environment variables or `.env` file. The available settings are:

- **Dev server port:** Vite uses port 5173 by default and picks the next free port if it is taken. To choose a port: `npm run dev -- --port 3000`.
- **Base path:** `vite.config.js` sets `base: './'`, so the production build works from any folder, including a GitHub Pages project subpath.

## Running the app

Start the development server:

```bash
npm run dev
```

Then open the address it prints (usually http://localhost:5173). Press `Ctrl + C` in the terminal to stop the server.

### Production build

```bash
npm run build
```

This writes a static site (HTML, CSS and JavaScript) to `dist/`. It can be served by any static host, such as GitHub Pages or Netlify. To preview the built site locally:

```bash
npm run preview
```

## Running the tests

```bash
npm test
```

This runs 64 tests in four files:

- `tests/solvers.test.js`: the Euler, Heun and RK4 solvers, checked against reference outputs in `tests/original-python-outputs.json` (recorded from an earlier NumPy implementation of the same solvers) across 11 scenarios. Also checks the time grid and each method's order of convergence.
- `tests/circuit.test.js`: damping parameters, stability limits (verified by running Euler just below and just above them), and the analytical solution.
- `tests/simulate.test.js`: the simulation pipeline: method selection, error measurement, blow-up detection, stability diagnostics, benchmark table, CSV export, number formatting and chart data.
- `tests/app.test.jsx`: the full page rendered in jsdom with real Plotly charts: input validation, warnings, toggles, input sources, downloads and the expandable panels.

To re-run the tests whenever a file is saved:

```bash
npm run test:watch
```

## Project structure

```
.
├── index.html                    HTML entry point
├── public/favicon.svg
├── src/
│   ├── main.jsx                  React entry point
│   ├── App.jsx                   page layout; reruns the simulation when settings change
│   ├── styles.css                dark "oscilloscope" theme
│   ├── physics/
│   │   ├── circuit.js            RLC equations, damping, stability limits, exact solution
│   │   ├── solvers.js            Euler, Heun and RK4
│   │   ├── sources.js            the four input voltages
│   │   └── simulate.js           runs and times the solvers; errors, benchmark and CSV rows
│   ├── components/
│   │   ├── Sidebar.jsx           all settings
│   │   ├── NumberField.jsx       validated number input
│   │   ├── SliderField.jsx       slider with its current value
│   │   ├── MetricCards.jsx       α, ω₀, ζ and damping type cards
│   │   ├── Notices.jsx           warnings and messages
│   │   ├── Plot.jsx              React wrapper around Plotly
│   │   ├── chartTheme.js         shared chart colours and layout
│   │   ├── WaveformChart.jsx     voltage and current charts
│   │   ├── ErrorChart.jsx        log-scale error chart
│   │   ├── BenchmarkTable.jsx    benchmark table
│   │   ├── ExportButtons.jsx     CSV downloads
│   │   ├── StabilityDiagnostics.jsx  Euler at four step sizes
│   │   └── TheoryReference.jsx   theory panel
│   └── utils/                    number formatting, CSV building, trace downsampling
├── tests/                        Vitest test suites and reference data
├── package.json                  dependencies and npm scripts
└── vite.config.js                Vite and Vitest configuration
```

## Design notes

- **Defaults:** R = 10 Ω, L = 0.5 H, C = 0.05 F, 2 s simulation, Euler h = 0.005 s, RK4/Heun h = 0.01 s, DC step input. This circuit is overdamped (ζ ≈ 1.58).
- **Heun shares the RK4 step size.**
- **Blow-up detection:** a solver is considered to have diverged when a value becomes infinite or NaN, or |Vc| exceeds 1,000,000 V. No input exceeds 1 V and no allowed circuit can reach that voltage, so only a diverging solver gets there. The curve is drawn up to that point; the CSV export still contains every value.
- **Downsampling:** long runs (up to 100,001 points) are thinned for drawing only, keeping the minimum and maximum of each small group so that spikes remain visible. Error figures and CSV exports use every point.
- **Time grid:** the grid never passes the simulation end time. If the end time is not a whole number of steps, the last step is shorter.
- **Stability diagnostics window:** min(simulation time, 0.5 s), extended to at least 4 stability limits so that every labelled step size is actually used, and capped at 1,000 stability limits so very stiff circuits stay responsive.
- **Privacy:** Plotly's "Share chart" (upload to Plotly Cloud) button is disabled. No data leaves the browser.

## Troubleshooting

- **`npm` is not recognized:** Node.js is not installed or not on `PATH`. Install it from [nodejs.org](https://nodejs.org) and open a new terminal.
- **PowerShell says "running scripts is disabled on this system" when running `npm`:** run `npm.cmd install` / `npm.cmd run dev` instead, or allow local scripts for the current user with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **`EBADENGINE` warnings during `npm install`:** the installed Node.js version is older than some dependencies declare. Upgrading to Node 22.22+ or 24.15+ removes them.
- **Opening `dist/index.html` directly shows a blank page:** browsers block ES module scripts loaded from `file://`. Serve the folder instead, for example with `npm run preview`.
- **Port 5173 is already in use:** Vite switches to the next free port automatically and prints it, or a port can be set with `npm run dev -- --port <port>`.

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
