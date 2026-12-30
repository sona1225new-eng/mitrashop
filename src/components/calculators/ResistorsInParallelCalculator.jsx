"use client";

import { useState } from "react";
import FaqAccordion from "./FaqAccordion.jsx";
import { copyToClipboard } from "./copyText.js";

function format(n) {
  if (!Number.isFinite(n)) return "Invalid";
  return n.toFixed(3);
}

const INITIAL_RESULTS = {
  totalResistance: "0.000",
  resistorCount: 0,
  r1: { value: "0.000", unit: "Ω" },
  r2: { value: "0.000", unit: "Ω" },
  r3: { value: "0.000", unit: "Ω" },
  r4: { value: "0.000", unit: "Ω" },
};

export default function ResistorsInParallelCalculator({ faqs }) {
  const [inputs, setInputs] = useState(["", "", "", ""]);
  const [invalid, setInvalid] = useState([false, false, false, false]);
  const [results, setResults] = useState(INITIAL_RESULTS);
  const [lastResult, setLastResult] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [copied, setCopied] = useState(false);

  function calculate() {
    setMessage({ type: "", text: "" });
    const nextInvalid = [false, false, false, false];
    const resistors = [];

    for (let i = 0; i < 4; i += 1) {
      const raw = String(inputs[i]).trim();
      if (raw === "") {
        resistors.push(null);
        continue;
      }
      const value = Number(raw);
      if (!Number.isFinite(value) || value < 0) {
        nextInvalid[i] = true;
        setInvalid(nextInvalid);
        setMessage({ type: "error", text: "Please enter valid non-negative resistor values." });
        return;
      }
      resistors.push(value);
    }

    const activeResistors = resistors.filter((value) => value !== null);
    if (activeResistors.length === 0) {
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Please enter at least one resistor value." });
      return;
    }

    let totalResistance;
    if (activeResistors.includes(0)) {
      totalResistance = 0;
    } else {
      const reciprocalSum = activeResistors.reduce((sum, value) => sum + 1 / value, 0);
      totalResistance = 1 / reciprocalSum;
    }

    if (!Number.isFinite(totalResistance)) {
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Calculation is outside the supported numerical range." });
      return;
    }

    const toCell = (val) => (val === null ? { value: "Not entered", unit: "" } : { value: format(val), unit: "Ω" });
    const toText = (val) => (val === null ? "Not entered" : `${format(val)} Ω`);

    setInvalid(nextInvalid);
    setResults({
      totalResistance: format(totalResistance),
      resistorCount: activeResistors.length,
      r1: toCell(resistors[0]),
      r2: toCell(resistors[1]),
      r3: toCell(resistors[2]),
      r4: toCell(resistors[3]),
    });

    setLastResult(
      "Project Mitra Shop - Resistors in Parallel Calculator\n" +
      `Resistor R1: ${toText(resistors[0])}\n` +
      `Resistor R2: ${toText(resistors[1])}\n` +
      `Resistor R3: ${toText(resistors[2])}\n` +
      `Resistor R4: ${toText(resistors[3])}\n` +
      `Number of Resistors: ${activeResistors.length}\n` +
      `Equivalent Resistance: ${format(totalResistance)} Ω`
    );

    setMessage({ type: "success", text: "Calculation completed successfully." });
  }

  async function handleCopy() {
    if (!lastResult) {
      setMessage({ type: "error", text: "Please calculate values first." });
      return;
    }
    try {
      const ok = await copyToClipboard(lastResult);
      if (!ok) throw new Error("Copy failed");
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage({ type: "error", text: "Unable to copy values." });
    }
  }

  function handleClear() {
    setInputs(["", "", "", ""]);
    setInvalid([false, false, false, false]);
    setResults(INITIAL_RESULTS);
    setMessage({ type: "", text: "" });
    setCopied(false);
    setLastResult(null);
  }

  function updateInput(index, value) {
    setInputs((prev) => prev.map((item, i) => (i === index ? value : item)));
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") {
      calculate();
    }
  }

  return (
    <>
      <section className="calc-card">
        <h2 className="calc-card__heading">Enter resistor values to calculate equivalent resistance.</h2>
        <div className="calc-layout">
          <div>
            {[0, 1, 2, 3].map((idx) => (
              <div className="calc-field" key={idx}>
                <label htmlFor={`parallel-r${idx + 1}`}>Resistor {idx + 1} (Ω)</label>
                <input
                  id={`parallel-r${idx + 1}`}
                  type="number"
                  min="0"
                  step="any"
                  className={`calc-input${invalid[idx] ? " is-invalid" : ""}`}
                  placeholder={`Enter Resistor ${idx + 1} in Ohms`}
                  value={inputs[idx]}
                  onChange={(e) => updateInput(idx, e.target.value)}
                  onKeyDown={handleKeyDown}
                />
              </div>
            ))}

            <div className="calc-btn-row">
              <button type="button" className="calc-btn calc-btn--primary" onClick={calculate}>
                Calculate
              </button>
              <button type="button" className="calc-btn calc-btn--outline" onClick={handleClear}>
                Clear All
              </button>
            </div>

            {message.text && (
              <div className={`calc-message calc-message--${message.type}`} role="status">
                {message.text}
              </div>
            )}
          </div>

          <div>
            <h3 className="calc-results-heading">Calculation Results</h3>
            <div className="calc-results-grid">
              <div className="calc-result-tile calc-result-tile--featured">
                <div className="calc-result-label">Equivalent Resistance</div>
                <div className="calc-result-value">
                  {results.totalResistance}<span className="calc-result-unit">Ω</span>
                </div>
              </div>
              <div className="calc-result-tile calc-result-tile--featured calc-result-tile--compact">
                <div className="calc-result-label">Resistor Count</div>
                <div className="calc-result-value">{results.resistorCount}</div>
              </div>
              {["r1", "r2", "r3", "r4"].map((key, idx) => (
                <div className="calc-result-tile calc-result-tile--compact" key={key}>
                  <div className="calc-result-label">R{idx + 1}</div>
                  <div className="calc-result-value">
                    {results[key].value}
                    {results[key].unit && <span className="calc-result-unit">{results[key].unit}</span>}
                  </div>
                </div>
              ))}
            </div>

            <button type="button" className="calc-btn calc-btn--outline calc-btn--full" onClick={handleCopy}>
              {copied ? "Copied" : "Copy Value"}
            </button>
          </div>
        </div>
      </section>

      <section className="calc-info-card">
        <h2>Resistors in Parallel Circuit Diagram</h2>
        <div className="calc-circuit-box">
          <h3>Parallel Resistor Connection</h3>
          <div className="calc-parallel-diagram">
            <div className="calc-parallel-rail" />
            <div className="calc-parallel-branches">
              {["R1", "R2", "R3", "R4"].map((label) => (
                <div className="calc-parallel-branch" key={label}>
                  <div className="calc-parallel-line" />
                  <div className="calc-parallel-resistor">{label}</div>
                  <div className="calc-parallel-line" />
                </div>
              ))}
            </div>
            <div className="calc-parallel-rail" />
          </div>
          <p className="calc-circuit-caption">All resistors are connected across the same two electrical nodes.</p>
        </div>
      </section>

      <div className="calc-sections-grid">
        <section className="calc-info-card">
          <h2>How to Use</h2>
          <ol>
            <li>Enter the value of Resistor R1.</li>
            <li>Enter the value of Resistor R2.</li>
            <li>Enter R3 and R4 if required.</li>
            <li>Click CALCULATE.</li>
            <li>View the equivalent resistance instantly.</li>
            <li>Click Copy Value to copy the result.</li>
            <li>Click Clear All to reset the calculator.</li>
          </ol>
          <p>
            You can calculate using 1, 2, 3 or 4 resistors.
            Empty fields are ignored.
          </p>
        </section>

        <section className="calc-info-card">
          <h2>Resistors in Parallel Explanation</h2>
          <p>
            In a parallel circuit, resistors are connected across
            the same two electrical points.
          </p>
          <p>
            The reciprocal of the equivalent resistance is equal
            to the sum of the reciprocals of individual resistances.
          </p>
          <p><b>R1:</b> First resistor.</p>
          <p><b>R2:</b> Second resistor.</p>
          <p><b>R3:</b> Third resistor.</p>
          <p><b>R4:</b> Fourth resistor.</p>
          <p>
            Voltage remains the same across all parallel branches,
            while current divides between the branches.
          </p>
        </section>
      </div>

      <section className="calc-info-card">
        <h2>Parallel Resistance Formula Table</h2>
        <div className="calc-table-wrap">
          <table className="calc-formula-table">
            <thead>
              <tr>
                <th>Parameter</th>
                <th>Formula</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Equivalent Resistance (4 Resistors)</td>
                <td className="calc-formula-cell">1/R = 1/R1 + 1/R2 + 1/R3 + 1/R4</td>
              </tr>
              <tr>
                <td>Equivalent Resistance (2 Resistors)</td>
                <td className="calc-formula-cell">R = (R1 × R2) / (R1 + R2)</td>
              </tr>
              <tr>
                <td>Equivalent Resistance (3 Resistors)</td>
                <td className="calc-formula-cell">1/R = 1/R1 + 1/R2 + 1/R3</td>
              </tr>
              <tr>
                <td>Voltage</td>
                <td className="calc-formula-cell">V = Same across all branches</td>
              </tr>
              <tr>
                <td>Total Current</td>
                <td className="calc-formula-cell">Itotal = I1 + I2 + I3 + I4</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <FaqAccordion faqs={faqs} />
    </>
  );
}
