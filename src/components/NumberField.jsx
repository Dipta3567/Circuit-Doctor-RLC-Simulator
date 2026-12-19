import { useEffect, useId, useState } from 'react';

// st.number_input: a number box with a minimum. While you type, the text is
// kept as it is (so "0." or an empty box doesn't jump back), and the circuit
// only changes when the text is a valid number at or above the minimum.
export default function NumberField({ label, value, min, max, step, decimals, onChange }) {
  const id = useId();
  const [text, setText] = useState(value.toFixed(decimals));
  const [problem, setProblem] = useState(null);

  // When the value changes from outside, show it.
  useEffect(() => {
    setText((current) => (Number(current) === value ? current : value.toFixed(decimals)));
  }, [value, decimals]);

  function handleChange(e) {
    const next = e.target.value;
    setText(next);
    const n = Number(next);
    if (next.trim() === '' || !Number.isFinite(n)) setProblem('Enter a number.');
    else if (n < min) setProblem(`Must be at least ${min}.`);
    else if (max !== undefined && n > max) setProblem(`Must be at most ${max}.`);
    else {
      setProblem(null);
      onChange(n);
    }
  }

  function handleBlur() {
    // Leaving the box with a bad value puts the last good one back.
    setText(value.toFixed(decimals));
    setProblem(null);
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={min}
        max={max}
        step={step}
        value={text}
        onChange={handleChange}
        onBlur={handleBlur}
        aria-invalid={problem ? 'true' : 'false'}
        aria-describedby={problem ? `${id}-problem` : undefined}
      />
      {problem && (
        <p id={`${id}-problem`} className="field-problem" role="alert">
          {problem} Still using {value.toFixed(decimals)}.
        </p>
      )}
    </div>
  );
}
