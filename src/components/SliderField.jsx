import { useId } from 'react';

// st.slider: a range slider with its value shown next to the label.
// Arrow keys move it one step at a time, for exact values.
export default function SliderField({ label, value, min, max, step, decimals, onChange, hint }) {
  const id = useId();
  return (
    <div className="field">
      <div className="slider-label">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{value.toFixed(decimals)}</output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(Number(e.target.value).toFixed(decimals)))}
      />
      <div className="slider-ends" aria-hidden="true">
        <span>{min.toFixed(decimals)}</span>
        <span>{max.toFixed(decimals)}</span>
      </div>
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}
