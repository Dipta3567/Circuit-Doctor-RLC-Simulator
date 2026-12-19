// Number formatting that looks like the Python version's f-strings.

/** f"{x:.{digits}f}" */
export function fixed(x, digits) {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  return x.toFixed(digits);
}

/** f"{x:.2e}": 3.13e-07 (JavaScript's toExponential gives 3.13e-7). */
export function pyExp(x, digits = 2) {
  if (Number.isNaN(x)) return 'nan';
  if (!Number.isFinite(x)) return x > 0 ? 'inf' : '-inf';
  const [mantissa, exponent] = x.toExponential(digits).split('e');
  const sign = exponent.startsWith('-') ? '-' : '+';
  const digitsPart = exponent.replace(/^[-+]/, '').padStart(2, '0');
  return `${mantissa}e${sign}${digitsPart}`;
}

/**
 * A step size in seconds, readable at any size: 0.11270, or 2.25e-05 when it
 * is too small for five decimals (the Python version printed 0.00002 there).
 */
export function stepText(h, digits = 5) {
  if (!Number.isFinite(h)) return fixed(h, digits);
  if (h !== 0 && Math.abs(h) < 10 ** -(digits - 1)) return pyExp(h, 2);
  return h.toFixed(digits);
}
