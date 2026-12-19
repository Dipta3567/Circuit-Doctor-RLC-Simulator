// The RLC circuit physics from circuit.py.
//
//   L·q'' + R·q' + q/C = Vin(t)
//
// becomes two first-order equations with the state y = [q, i]:
//   dq/dt = i
//   di/dt = (1/L)·(Vin(t) − R·i − q/C)

/** The right-hand side f(t, y) of the system (rlc_ode in Python). */
export function rlcOde(t, y, R, L, C, vin) {
  const [q, i] = y;
  const dqdt = i;
  const didt = (1.0 / L) * (vin(t) - R * i - q / C);
  return [dqdt, didt];
}

/** np.isclose(a, b, rtol) with numpy's default atol = 1e-8. */
export function isClose(a, b, rtol = 1e-5, atol = 1e-8) {
  return Math.abs(a - b) <= atol + rtol * Math.abs(b);
}

/**
 * α = R/(2L), ω₀ = 1/√(LC), ζ = α/ω₀ and the damping type.
 * "Critically Damped" is checked first, so α within 0.1% of ω₀ counts on both
 * sides. (The Python version checked α < ω₀ first, so α just below ω₀ was
 * called underdamped while α just above it was called critical.)
 */
export function getDampingInfo(R, L, C) {
  const alpha = R / (2 * L);
  const omega0 = 1.0 / Math.sqrt(L * C);
  let dampingType;
  if (isClose(alpha, omega0, 1e-3)) dampingType = 'Critically Damped';
  else if (alpha < omega0) dampingType = 'Underdamped';
  else dampingType = 'Overdamped';
  return { alpha, omega0, dampingType, dampingRatio: alpha / omega0 };
}

/** The two eigenvalues λ = −α ± √(α² − ω₀²) of the system, as { re, im }. */
export function eigenvalues(R, L, C) {
  const alpha = R / (2 * L);
  const omega0Sq = 1 / (L * C);
  const disc = alpha * alpha - omega0Sq;
  if (disc < 0) {
    const wd = Math.sqrt(-disc);
    return [{ re: -alpha, im: wd }, { re: -alpha, im: -wd }];
  }
  const root = Math.sqrt(disc);
  return [{ re: -alpha + root, im: 0 }, { re: -alpha - root, im: 0 }];
}

/**
 * The largest Euler step that does not blow up: h < min over λ of 2·(−Re λ)/|λ|².
 *  - overdamped (real λ):     h < 2 / (α + √(α² − ω₀²))
 *  - critically damped:       h < 2 / α
 *  - underdamped (complex λ): h < 2α / ω₀²
 * The Python version used 2 / (α + ω₀) for the underdamped case. That is far
 * too big when the damping is light (0.273 s instead of 0.05 s for R = 1 Ω,
 * L = 0.5 H, C = 0.05 F), so it called diverging step sizes stable.
 */
export function eulerStabilityLimit(R, L, C) {
  let limit = Infinity;
  for (const { re, im } of eigenvalues(R, L, C)) {
    const magSq = re * re + im * im;
    if (re < 0 && magSq > 0) limit = Math.min(limit, (2 * -re) / magSq);
  }
  return Number.isFinite(limit) ? limit : 1.0;
}

// Small complex-number helpers for the stability polynomials.
const cmul = (a, b) => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const cabs = (a) => Math.hypot(a.re, a.im);

/** How much one step multiplies a mode e^{λt} by, as a function of z = h·λ. */
export const AMPLIFICATION = {
  Euler: [1, 1],
  Heun: [1, 1, 1 / 2],
  RK4: [1, 1, 1 / 2, 1 / 6, 1 / 24],
};

export function amplification(method, z) {
  const coeffs = AMPLIFICATION[method];
  let sum = { re: 0, im: 0 };
  let power = { re: 1, im: 0 };
  for (const c of coeffs) {
    sum = { re: sum.re + c * power.re, im: sum.im + c * power.im };
    power = cmul(power, z);
  }
  return cabs(sum);
}

/**
 * The largest step size for which a method stays stable on this circuit:
 * the first h where |R(h·λ)| goes above 1 for either eigenvalue. Found by a
 * scan and then bisection, so it works for Euler, Heun and RK4 alike.
 */
export function stabilityLimit(method, R, L, C) {
  let best = Infinity;
  for (const lambda of eigenvalues(R, L, C)) {
    const mag = cabs(lambda);
    if (!(lambda.re < 0) || mag === 0) continue;
    const dir = { re: lambda.re / mag, im: lambda.im / mag };
    const unstable = (x) => amplification(method, { re: x * dir.re, im: x * dir.im }) > 1 + 1e-12;
    // x = h·|λ|. Walk up from a tiny x until the step stops being stable.
    let lo = 1e-9;
    let hi = null;
    for (let x = lo; x <= 20; x *= 1.002) {
      if (unstable(x)) { hi = x; break; }
      lo = x;
    }
    if (hi === null) continue;
    for (let n = 0; n < 80; n++) {
      const mid = (lo + hi) / 2;
      if (unstable(mid)) hi = mid; else lo = mid;
    }
    best = Math.min(best, lo / mag);
  }
  return Number.isFinite(best) ? best : 1.0;
}

/**
 * The exact solution for a DC step Vin = V0, starting from q = 0, i = 0.
 * One formula covers all three cases, using D = α² − ω₀²:
 *   q(t) = C·V0·[1 − e^{−αt}(c(t) + α·s(t))]
 *   i(t) = (V0/L)·e^{−αt}·s(t)
 * with c = cos(ω_d t), s = sin(ω_d t)/ω_d when underdamped (ω_d = √(−D)),
 *      c = cosh(βt),   s = sinh(βt)/β   when overdamped (β = √D),
 *      c = 1,          s = t            when D = 0.
 * The current comes from the formula, not from np.gradient: the Python version
 * differentiated q numerically, which was off by 0.005 A at t = 0.
 */
export function analyticalPoint(t, R, L, C, V0 = 1.0) {
  const alpha = R / (2 * L);
  const disc = alpha * alpha - 1 / (L * C);
  const decay = Math.exp(-alpha * t);
  let g; // e^{−αt}(c + α·s)
  let es; // e^{−αt}·s
  if (disc < 0) {
    const wd = Math.sqrt(-disc);
    const s = Math.sin(wd * t) / wd;
    g = decay * (Math.cos(wd * t) + alpha * s);
    es = decay * s;
  } else if (disc === 0) {
    g = decay * (1 + alpha * t);
    es = decay * t;
  } else {
    const beta = Math.sqrt(disc);
    if (beta * t < 20) {
      const s = Math.sinh(beta * t) / beta;
      g = decay * (Math.cosh(beta * t) + alpha * s);
      es = decay * s;
    } else {
      // Split into two exponentials so cosh(βt) can't overflow for stiff circuits.
      const slow = Math.exp((beta - alpha) * t);
      const fast = Math.exp(-(alpha + beta) * t);
      es = (slow - fast) / (2 * beta);
      g = (slow + fast) / 2 + alpha * es;
    }
  }
  const q = C * V0 * (1 - g);
  return { q, vc: q / C, i: (V0 / L) * es };
}

/** analytical_solution(): q, Vc and i at every time in tArr. */
export function analyticalSolution(tArr, R, L, C, V0 = 1.0) {
  const q = new Array(tArr.length);
  const vc = new Array(tArr.length);
  const i = new Array(tArr.length);
  tArr.forEach((t, k) => {
    const p = analyticalPoint(t, R, L, C, V0);
    q[k] = p.q;
    vc[k] = p.vc;
    i[k] = p.i;
  });
  return { q, vc, i };
}

/** np.linspace(start, stop, num). */
export function linspace(start, stop, num) {
  if (num === 1) return [start];
  const step = (stop - start) / (num - 1);
  const out = new Array(num);
  for (let k = 0; k < num; k++) out[k] = start + k * step;
  out[num - 1] = stop;
  return out;
}
