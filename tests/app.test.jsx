import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App.jsx';

// These tests use the real page in a fake browser (jsdom), with the real
// Plotly drawing the charts as SVG.

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const card = (label) => screen.getByText(label).closest('.metric-card').querySelector('h3').textContent;
const tableMethods = () =>
  within(screen.getByRole('table'))
    .getAllByRole('rowheader')
    .map((th) => th.textContent);

describe('The Circuit Doctor page', () => {
  it('shows the default circuit and draws the charts', async () => {
    const { container } = render(<App />);
    expect(screen.getByRole('heading', { name: /The Circuit Doctor/ })).toBeTruthy();
    expect(card('Damping Coeff α (rad/s)')).toBe('10.000');
    expect(card('Natural Freq ω₀ (rad/s)')).toBe('6.325');
    expect(card('Damping Ratio ζ')).toBe('1.581');
    expect(card('System Behavior')).toBe('Overdamped');
    expect(tableMethods()).toEqual(['Euler', 'RK4', 'Heun']);
    expect(screen.getByRole('heading', { name: /Error Analysis/ })).toBeTruthy();

    // Waveforms, error chart and the stability test chart.
    await waitFor(() => expect(container.querySelectorAll('.plot .main-svg').length).toBeGreaterThanOrEqual(3));
    const legend = [...container.querySelectorAll('.plot')[0].querySelectorAll('.legendtext')].map((t) => t.textContent);
    expect(legend).toEqual(['Euler', 'RK4', 'Heun', 'Analytical']);
  });

  it('has no chart button that uploads the data to Plotly Cloud', async () => {
    const { container } = render(<App />);
    await waitFor(() => expect(container.querySelectorAll('.plot .modebar-btn').length).toBeGreaterThan(0));
    expect(container.querySelector('.plot .modebar-btn[data-title="Download plot as a PNG"]')).not.toBeNull();
    expect(container.querySelector('.plot .modebar-btn[data-title="Share chart..."]')).toBeNull();
  });

  it('updates the damping type and warns when the Euler step passes the true limit', async () => {
    render(<App />);
    const r = screen.getByLabelText('Resistance R (Ω)');
    await userEvent.clear(r);
    await userEvent.type(r, '1');
    await waitFor(() => expect(card('System Behavior')).toBe('Underdamped'));

    // For R = 1 Ω the limit is 0.05 s. The Python version said 0.273 s here.
    fireEvent.change(screen.getByLabelText('Euler Step Size h'), { target: { value: '0.04' } });
    expect(await screen.findByText(/approaching the stability limit \(0\.05000\)/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Euler Step Size h'), { target: { value: '0.06' } });
    expect(await screen.findByText(/Euler Instability Detected!/)).toBeTruthy();
    expect(screen.getByText(/h_stable=0\.05000/)).toBeTruthy();
  });

  it('refuses a resistance that is not a number or below 0.1 Ω and keeps the last good one', async () => {
    render(<App />);
    const r = screen.getByLabelText('Resistance R (Ω)');
    await userEvent.clear(r);
    expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Enter a number. Still using 10.0000.');
    await userEvent.type(r, '0.05');
    expect(screen.getByText('Must be at least 0.1. Still using 10.0000.')).toBeTruthy();
    expect(card('Damping Coeff α (rad/s)')).toBe('10.000');
    fireEvent.blur(r);
    expect(r.value).toBe('10.0000');
  });

  it('hides Heun from the chart and the table when it is unticked', async () => {
    const { container } = render(<App />);
    await userEvent.click(screen.getByLabelText("Show Heun's"));
    await waitFor(() => expect(tableMethods()).toEqual(['Euler', 'RK4']));
    await waitFor(() => {
      const legend = [...container.querySelectorAll('.plot')[0].querySelectorAll('.legendtext')].map((t) => t.textContent);
      expect(legend).toEqual(['Euler', 'RK4', 'Analytical']);
    });
  });

  it('explains that there is no exact solution for a sine input', async () => {
    render(<App />);
    await userEvent.selectOptions(screen.getByLabelText('Source Type'), 'sine');
    expect(await screen.findByText(/only available for the DC step input/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /Error Analysis/ })).toBeNull();
    const firstRow = within(screen.getByRole('table')).getAllByRole('row')[1];
    expect(within(firstRow).getAllByRole('cell')[2].textContent).toBe('-');
  });

  it('says which solvers blew up for a stiff circuit', async () => {
    render(<App />);
    const l = screen.getByLabelText('Inductance L (H)');
    await userEvent.clear(l);
    await userEvent.type(l, '0.0001');
    const c = screen.getByLabelText('Capacitance C (F)');
    await userEvent.clear(c);
    await userEvent.type(c, '0.00001');
    expect(await screen.findByText(/Euler blew up at t =/)).toBeTruthy();
    expect(screen.getByText(/RK4 blew up at t =/)).toBeTruthy();
    expect(screen.getByText(/RK4 Instability Detected!/)).toBeTruthy();
  });

  it('downloads the results and the benchmark table as CSV files', async () => {
    const saved = [];
    URL.createObjectURL = vi.fn((blob) => {
      saved.push(blob);
      return 'blob:test';
    });
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /Download CSV \(All Methods\)/ }));
    await userEvent.click(screen.getByRole('button', { name: /Download Benchmark Table/ }));
    expect(click).toHaveBeenCalledTimes(2);
    const [results, bench] = await Promise.all(saved.map((b) => b.text()));
    expect(results.split('\n')[0]).toBe('Time (s),Charge q (C),Current i (A),Voltage Vc (V),Method');
    expect(results.trim().split('\n').length).toBe(1 + 401 + 201 + 201);
    expect(bench.split('\n')[0]).toBe('Method,Steps Taken,Runtime (ms),Max |Error|,Step Size h');
    expect(bench.split('\n')[1]).toMatch(/^Euler,400,\d+\.\d\d,\d\.\d\de-0\d,0\.00500$/);
  });

  it('disables both downloads when every method is unticked', async () => {
    render(<App />);
    for (const name of ['Show Euler', 'Show RK4', "Show Heun's"]) await userEvent.click(screen.getByLabelText(name));
    await waitFor(() => expect(screen.getByRole('button', { name: /Download Benchmark Table/ }).disabled).toBe(true));
    expect(screen.getByRole('button', { name: /Download CSV \(All Methods\)/ }).disabled).toBe(true);
  });

  it('shows the stability test and the theory with the current numbers', async () => {
    render(<App />);
    await userEvent.click(screen.getByText('🔬 Euler Stability Diagnostics'));
    expect(screen.getByText('h_stable = 0.11270 s')).toBeTruthy();
    await userEvent.click(screen.getByText('📚 Theory Reference - Critical Damping'));
    expect(screen.getByText('10.0000')).toBeTruthy();
    expect(screen.getByText('Overdamped', { selector: 'strong' })).toBeTruthy();
  });
});
