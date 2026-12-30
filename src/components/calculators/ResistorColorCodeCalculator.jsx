"use client";

import { useMemo, useState } from "react";
import { copyToClipboard } from "./copyText.js";

const COLORS = [
  { name: "Black", hex: "#171717", digit: 0, mul: 1 },
  { name: "Brown", hex: "#7b3f19", digit: 1, mul: 10, tol: 1, tcr: 100 },
  { name: "Red", hex: "#e32636", digit: 2, mul: 100, tol: 2, tcr: 50 },
  { name: "Orange", hex: "#f28c28", digit: 3, mul: 1000, tcr: 15 },
  { name: "Yellow", hex: "#f4d03f", digit: 4, mul: 10000, tcr: 25 },
  { name: "Green", hex: "#238b45", digit: 5, mul: 100000, tol: 0.5 },
  { name: "Blue", hex: "#2367c9", digit: 6, mul: 1000000, tol: 0.25, tcr: 10 },
  { name: "Violet", hex: "#8a45a5", digit: 7, mul: 10000000, tol: 0.1, tcr: 5 },
  { name: "Grey", hex: "#9299a3", digit: 8, mul: 100000000, tol: 0.05 },
  { name: "White", hex: "#f7f7f2", digit: 9, mul: 1000000000 },
  { name: "Gold", hex: "#c9a23f", mul: 0.1, tol: 5 },
  { name: "Silver", hex: "#bfc5cc", mul: 0.01, tol: 10 },
];

const BAND_LABELS = ["1st Band", "2nd Band", "3rd Band", "Multiplier", "Tolerance", "Temperature Coefficient"];

const CHART_ROWS = [
  { cls: "black", color: "Black", digit: "0", mul: "x1", tol: "-" },
  { cls: "brown", color: "Brown", digit: "1", mul: "x10", tol: "±1%" },
  { cls: "red", color: "Red", digit: "2", mul: "x100", tol: "±2%" },
  { cls: "orange", color: "Orange", digit: "3", mul: "x1k", tol: "-" },
  { cls: "yellow", color: "Yellow", digit: "4", mul: "x10k", tol: "-" },
  { cls: "green", color: "Green", digit: "5", mul: "x100k", tol: "±0.5%" },
  { cls: "blue", color: "Blue", digit: "6", mul: "x1M", tol: "±0.25%" },
  { cls: "violet", color: "Violet", digit: "7", mul: "x10M", tol: "±0.1%" },
  { cls: "grey", color: "Grey", digit: "8", mul: "x100M", tol: "±0.05%" },
  { cls: "white", color: "White", digit: "9", mul: "x1G", tol: "-" },
  { cls: "gold", color: "Gold", digit: "-", mul: "x0.1", tol: "±5%" },
  { cls: "silver", color: "Silver", digit: "-", mul: "x0.01", tol: "±10%" },
];

function fmt(n) {
  if (!Number.isFinite(n)) return "—";
  if (Math.abs(n) >= 1000000) return `${Number((n / 1000000).toPrecision(5))} MΩ`;
  if (Math.abs(n) >= 1000) return `${Number((n / 1000).toPrecision(5))} kΩ`;
  if (Math.abs(n) < 1 && n !== 0) return `${Number((n * 1000).toPrecision(5))} mΩ`;
  return `${Number(n.toPrecision(5))} Ω`;
}

function getKinds(count) {
  if (count === 4) return ["digit", "digit", "mul", "tol"];
  if (count === 5) return ["digit", "digit", "digit", "mul", "tol"];
  return ["digit", "digit", "digit", "mul", "tol", "tcr"];
}

function getOptions(kind) {
  return COLORS.filter((c) => {
    if (kind === "digit") return c.digit !== undefined;
    if (kind === "mul") return c.mul !== undefined;
    if (kind === "tol") return c.tol !== undefined;
    if (kind === "tcr") return c.tcr !== undefined;
    return false;
  });
}

function normalizeSelected(prevSelected, count) {
  const kinds = getKinds(count);
  const next = [...prevSelected];
  kinds.forEach((kind, i) => {
    if (!getOptions(kind).some((c) => COLORS.indexOf(c) === next[i])) {
      next[i] = kind === "tol" ? 10 : kind === "tcr" ? 1 : 0;
    }
  });
  return next;
}

function encodeResistor(value, count, tolerance) {
  if (!(value > 0) || !Number.isFinite(value)) {
    return { error: "Enter a valid resistance value" };
  }
  const digitCount = count === 4 ? 2 : 3;
  let exponent = Math.floor(Math.log10(value));
  let significant = Math.round((value / Math.pow(10, exponent)) * Math.pow(10, digitCount - 1));

  if (significant >= Math.pow(10, digitCount)) {
    significant /= 10;
    exponent += 1;
  }

  const digits = String(significant).padStart(digitCount, "0").slice(0, digitCount).split("").map(Number);
  const multExp = exponent - (digitCount - 1);
  const multIndex = COLORS.findIndex((c) => c.mul === Math.pow(10, multExp));

  if (multIndex < 0) {
    return { error: "Value outside supported range" };
  }

  const tolIndex = COLORS.findIndex((c) => c.tol === tolerance);
  const indices = [...digits.map((d) => COLORS.findIndex((c) => c.digit === d)), multIndex, tolIndex];
  if (count === 6) {
    indices.push(COLORS.findIndex((c) => c.tcr === 100));
  }

  const actual = Number(digits.join("")) * Math.pow(10, multExp);
  return {
    indices,
    actual,
    colorsText: indices.map((i) => COLORS[i].name).join(" · "),
    error: "",
  };
}

function ResistorSvg({ indices, gradientId, bandCount, isEncode }) {
  const kinds = getKinds(bandCount);
  const start = bandCount === 4 ? 205 : bandCount === 5 ? 180 : 165;
  const gap = bandCount === 4 ? 65 : bandCount === 5 ? 55 : 48;

  return (
    <svg viewBox="0 0 620 150" role="img" aria-label="Resistor color bands illustration">
      <defs>
        <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#e8d8b7" />
          <stop offset=".5" stopColor="#d6bd91" />
          <stop offset="1" stopColor="#bda078" />
        </linearGradient>
      </defs>
      <line x1="8" y1="75" x2="612" y2="75" stroke="#aab1bd" strokeWidth="5" />
      <rect x="100" y="38" width="420" height="74" rx="35" fill={`url(#${gradientId})`} stroke="#a88e68" strokeWidth="2" />
      {indices.map((colorIdx, i) => {
        let x = start + i * gap;
        if (isEncode) {
          if (i >= bandCount - 2) x += 12;
        } else {
          const kind = kinds[i];
          if (kind === "tol" || kind === "tcr") x += 12;
        }
        return (
          <rect
            key={`${i}-${colorIdx}`}
            x={x}
            y={37}
            width={20}
            height={76}
            rx={2}
            fill={COLORS[colorIdx]?.hex || "#171717"}
            stroke="#332b22"
            strokeOpacity={isEncode ? 1 : 0.3}
          />
        );
      })}
    </svg>
  );
}

export default function ResistorColorCodeCalculator() {
  const [tab, setTab] = useState("decode");
  const [bandCount, setBandCount] = useState(4);
  const [selected, setSelected] = useState([1, 0, 2, 10, 0, 0]);
  const [decodeMessage, setDecodeMessage] = useState({ type: "", text: "" });
  const [copied, setCopied] = useState(false);

  const [targetValue, setTargetValue] = useState("10000");
  const [encodeBands, setEncodeBands] = useState(4);
  const [encodeTolerance, setEncodeTolerance] = useState(5);
  const [encodeMessage, setEncodeMessage] = useState({ type: "", text: "" });
  const [encodeInvalid, setEncodeInvalid] = useState(false);
  const [encoded, setEncoded] = useState(() => encodeResistor(10000, 4, 5));

  const kinds = useMemo(() => getKinds(bandCount), [bandCount]);

  const decoded = useMemo(() => {
    const digits = bandCount === 4 ? selected.slice(0, 2) : selected.slice(0, 3);
    const number = Number(digits.map((i) => COLORS[i].digit).join(""));
    const multiplier = COLORS[selected[bandCount - 2]].mul;
    const value = number * multiplier;
    const tolerance = COLORS[selected[bandCount - 1]].tol ?? 20;
    const tcr = bandCount === 6 ? COLORS[selected[5]].tcr : null;
    return { value, multiplier, tolerance, tcr };
  }, [bandCount, selected]);

  function handleBandCountChange(nextCount) {
    setBandCount(nextCount);
    setSelected((prev) => normalizeSelected(prev, nextCount));
  }

  function handleBandChange(index, colorIndex) {
    setSelected((prev) => prev.map((item, i) => (i === index ? colorIndex : item)));
    setDecodeMessage({ type: "", text: "" });
  }

  function handleReset() {
    setBandCount(4);
    setSelected([1, 0, 2, 10, 0, 0]);
    setDecodeMessage({ type: "", text: "" });
    setCopied(false);
  }

  async function handleCopy() {
    const text = `${fmt(decoded.value)} ±${decoded.tolerance}%`;
    try {
      const ok = await copyToClipboard(text);
      if (!ok) throw new Error("Copy failed");
      setCopied(true);
      setDecodeMessage({ type: "success", text: `Copied: ${text}` });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setDecodeMessage({ type: "error", text: `Unable to copy automatically: ${text}` });
    }
  }

  function handleEncode() {
    setEncodeMessage({ type: "", text: "" });
    setEncodeInvalid(false);
    const num = Number(targetValue);
    const result = encodeResistor(num, encodeBands, encodeTolerance);
    if (result.error) {
      setEncodeInvalid(true);
      setEncodeMessage({ type: "error", text: result.error });
      return;
    }
    setEncoded(result);
    setEncodeMessage({ type: "success", text: "Color bands generated successfully." });
  }

  function handleEncodeKeyDown(e) {
    if (e.key === "Enter") {
      handleEncode();
    }
  }

  return (
    <>
      <div className="calc-tabs" role="tablist" aria-label="Resistor calculator mode">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "decode"}
          className={`calc-tab${tab === "decode" ? " is-active" : ""}`}
          onClick={() => setTab("decode")}
        >
          Color to Value
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "encode"}
          className={`calc-tab${tab === "encode" ? " is-active" : ""}`}
          onClick={() => setTab("encode")}
        >
          Value to Color
        </button>
      </div>

      {tab === "decode" ? (
        <section className="calc-card" role="tabpanel">
          <div className="calc-layout">
            <div>
              <h2 className="calc-card__heading">Resistor Color Selection</h2>
              <div className="calc-field">
                <label htmlFor="rcc-band-count">Number of Bands</label>
                <select
                  id="rcc-band-count"
                  className="calc-select"
                  value={bandCount}
                  onChange={(e) => handleBandCountChange(Number(e.target.value))}
                >
                  <option value={4}>4 Band</option>
                  <option value={5}>5 Band</option>
                  <option value={6}>6 Band</option>
                </select>
              </div>

              <div className="calc-resistor-wrap">
                <ResistorSvg
                  indices={selected.slice(0, bandCount)}
                  gradientId="rccBodyGradDecode"
                  bandCount={bandCount}
                  isEncode={false}
                />
              </div>

              <div className="calc-band-grid">
                {kinds.map((kind, i) => (
                  <div className="calc-band-select" key={`${bandCount}-${i}-${kind}`}>
                    <span
                      className="calc-swatch"
                      style={{ background: COLORS[selected[i]]?.hex || "#171717" }}
                      aria-hidden="true"
                    />
                    <select
                      aria-label={BAND_LABELS[i]}
                      value={selected[i]}
                      onChange={(e) => handleBandChange(i, Number(e.target.value))}
                    >
                      {getOptions(kind).map((c) => {
                        const idx = COLORS.indexOf(c);
                        const label =
                          kind === "digit"
                            ? `${c.name} (${c.digit})`
                            : kind === "mul"
                              ? `${c.name} (x${c.mul})`
                              : kind === "tol"
                                ? `${c.name} (±${c.tol}%)`
                                : `${c.name} (${c.tcr} ppm/K)`;
                        return (
                          <option key={c.name} value={idx}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                ))}
              </div>

              <span className="calc-hint">
                Select each color band. Resistor colors and resistance values will update automatically.
              </span>
            </div>

            <div>
              <h2 className="calc-card__heading">Calculated Resistance</h2>
              <div className="calc-results-grid">
                <div className="calc-result-tile calc-result-tile--featured">
                  <div className="calc-result-label">Resistance Value</div>
                  <div className="calc-result-value">{fmt(decoded.value)}</div>
                  <div className="calc-hint">±{decoded.tolerance}% Tolerance</div>
                </div>
                <div className="calc-result-tile calc-result-tile--compact">
                  <div className="calc-result-label">Minimum Value</div>
                  <div className="calc-result-value">{fmt(decoded.value * (1 - decoded.tolerance / 100))}</div>
                </div>
                <div className="calc-result-tile calc-result-tile--compact">
                  <div className="calc-result-label">Maximum Value</div>
                  <div className="calc-result-value">{fmt(decoded.value * (1 + decoded.tolerance / 100))}</div>
                </div>
                <div className="calc-result-tile calc-result-tile--compact">
                  <div className="calc-result-label">Multiplier</div>
                  <div className="calc-result-value">x{fmt(decoded.multiplier)}</div>
                </div>
                <div className="calc-result-tile calc-result-tile--compact">
                  <div className="calc-result-label">Temperature Coefficient</div>
                  <div className="calc-result-value">{decoded.tcr === null ? "—" : `${decoded.tcr} ppm/K`}</div>
                </div>
              </div>

              <div className="calc-btn-row">
                <button type="button" className="calc-btn calc-btn--outline" onClick={handleReset}>
                  Reset
                </button>
                <button type="button" className="calc-btn calc-btn--primary" onClick={handleCopy}>
                  {copied ? "Copied" : "Copy Result"}
                </button>
              </div>

              {decodeMessage.text && (
                <div className={`calc-message calc-message--${decodeMessage.type}`} role="status">
                  {decodeMessage.text}
                </div>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="calc-card" role="tabpanel">
          <div className="calc-layout">
            <div>
              <h2 className="calc-card__heading">Enter Resistance Value</h2>
              <div className="calc-field">
                <label htmlFor="rcc-target-value">Resistance (Ω)</label>
                <input
                  id="rcc-target-value"
                  type="number"
                  min="0.01"
                  step="any"
                  className={`calc-input${encodeInvalid ? " is-invalid" : ""}`}
                  value={targetValue}
                  onChange={(e) => {
                    setTargetValue(e.target.value);
                    setEncodeInvalid(false);
                  }}
                  onKeyDown={handleEncodeKeyDown}
                />
              </div>

              <div className="calc-field">
                <label htmlFor="rcc-encode-bands">Number of Bands</label>
                <select
                  id="rcc-encode-bands"
                  className="calc-select"
                  value={encodeBands}
                  onChange={(e) => setEncodeBands(Number(e.target.value))}
                >
                  <option value={4}>4 Band</option>
                  <option value={5}>5 Band</option>
                  <option value={6}>6 Band</option>
                </select>
              </div>

              <div className="calc-field">
                <label htmlFor="rcc-encode-tol">Tolerance</label>
                <select
                  id="rcc-encode-tol"
                  className="calc-select"
                  value={encodeTolerance}
                  onChange={(e) => setEncodeTolerance(Number(e.target.value))}
                >
                  <option value={5}>±5%</option>
                  <option value={10}>±10%</option>
                  <option value={1}>±1%</option>
                  <option value={2}>±2%</option>
                  <option value={0.5}>±0.5%</option>
                  <option value={0.25}>±0.25%</option>
                  <option value={0.1}>±0.1%</option>
                </select>
              </div>

              <div className="calc-btn-row">
                <button type="button" className="calc-btn calc-btn--primary" onClick={handleEncode}>
                  Generate Color Bands
                </button>
              </div>

              {encodeMessage.text && (
                <div className={`calc-message calc-message--${encodeMessage.type}`} role="status">
                  {encodeMessage.text}
                </div>
              )}
            </div>

            <div>
              <h2 className="calc-card__heading">Generated Resistor</h2>
              <div className="calc-resistor-wrap">
                <ResistorSvg
                  indices={encoded.indices || [1, 0, 2, 10]}
                  gradientId="rccBodyGradEncode"
                  bandCount={encoded.indices ? encoded.indices.length : encodeBands}
                  isEncode={true}
                />
              </div>

              <div className="calc-results-grid calc-results-grid--single">
                <div className="calc-result-tile calc-result-tile--featured">
                  <div className="calc-result-label">Generated Resistance</div>
                  <div className="calc-result-value">{fmt(encoded.actual)}</div>
                  <div className="calc-hint">{encoded.colorsText}</div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <section className="calc-info-card">
        <h2>Color Code Chart</h2>
        <div className="calc-table-wrap">
          <table className="calc-color-chart">
            <thead>
              <tr>
                <th>Color</th>
                <th>Digit</th>
                <th>Multiplier</th>
                <th>Tolerance</th>
              </tr>
            </thead>
            <tbody>
              {CHART_ROWS.map((row) => (
                <tr key={row.cls} className={row.cls}>
                  <td>{row.color}</td>
                  <td>{row.digit}</td>
                  <td>{row.mul}</td>
                  <td>{row.tol}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
