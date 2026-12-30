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
  r1: "0.000",
  r2: "0.000",
  r3: "0.000",
  r4: "0.000",
};

export default function ResistorsInSeriesCalculator({ faqs }) {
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
        resistors.push(0);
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

    const activeResistors = resistors.filter((value) => value > 0);
    if (activeResistors.length === 0) {
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Please enter at least one resistor value greater than zero." });
      return;
    }

    const totalResistance = resistors.reduce((sum, value) => sum + value, 0);
    if (!Number.isFinite(totalResistance)) {
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Total resistance is outside the supported numerical range." });
      return;
    }

    setInvalid(nextInvalid);
    setResults({
      totalResistance: format(totalResistance),
      resistorCount: activeResistors.length,
      r1: format(resistors[0]),
      r2: format(resistors[1]),
      r3: format(resistors[2]),
      r4: format(resistors[3]),
    });

    setLastResult(
      "Project Mitra Shop - Resistors in Series Calculator\n" +
      `Resistor R1: ${format(resistors[0])} Ω\n` +
      `Resistor R2: ${format(resistors[1])} Ω\n` +
      `Resistor R3: ${format(resistors[2])} Ω\n` +
      `Resistor R4: ${format(resistors[3])} Ω\n` +
      `Number of Resistors: ${activeResistors.length}\n` +
      `Total Resistance: ${format(totalResistance)} Ω`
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
        <h2 className="calc-card__heading">Enter resistor values to calculate total resistance.</h2>
        <div className="calc-layout">
          <div>
            {[0, 1, 2, 3].map((idx) => (
              <div className="calc-field" key={idx}>
                <label htmlFor={`series-r${idx + 1}`}>Resistor {idx + 1} (Ω)</label>
                <input
                  id={`series-r${idx + 1}`}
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
                <div className="calc-result-label">Total Resistance</div>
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
                    {results[key]}<span className="calc-result-unit">Ω</span>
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
        <h2>Resistors in Series Circuit Diagram</h2>
        <div className="calc-circuit-box">
          <h3>Series Resistor Connection</h3>
          <div className="calc-circuit">
            <div className="calc-circuit-node">(+)<small>Supply</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">R1<small>Resistor 1</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">R2<small>Resistor 2</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">R3<small>Resistor 3</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">R4<small>Resistor 4</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">(-)<small>Return</small></div>
          </div>
          <p className="calc-circuit-caption">All resistors are connected one after another in a single path.</p>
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
            <li>View the total resistance instantly.</li>
            <li>Click Copy Value to copy the result.</li>
            <li>Click Clear All to reset the calculator.</li>
          </ol>
          <p>
            You can calculate using 1, 2, 3 or 4 resistors.
            Empty fields are treated as zero.
          </p>
        </section>

        <section className="calc-info-card">
          <h2>Resistors in Series Explanation</h2>
          <p>
            In a series circuit, resistors are connected one after
            another in a single electrical path.
          </p>
          <p>
            The total resistance is calculated by adding
            the individual resistor values.
          </p>
          <p><b>R1:</b> First resistor.</p>
          <p><b>R2:</b> Second resistor.</p>
          <p><b>R3:</b> Third resistor.</p>
          <p><b>R4:</b> Fourth resistor.</p>
          <p>
            Current remains the same through all resistors,
            while voltage divides across them.
          </p>
        </section>
      </div>

      <section className="calc-info-card">
        <h2>Series Resistance Formula Table</h2>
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
                <td>Total Resistance (4 Resistors)</td>
                <td className="calc-formula-cell">R = R1 + R2 + R3 + R4</td>
              </tr>
              <tr>
                <td>Total Resistance (2 Resistors)</td>
                <td className="calc-formula-cell">R = R1 + R2</td>
              </tr>
              <tr>
                <td>Total Resistance (3 Resistors)</td>
                <td className="calc-formula-cell">R = R1 + R2 + R3</td>
              </tr>
              <tr>
                <td>Current</td>
                <td className="calc-formula-cell">I = V / R</td>
              </tr>
              <tr>
                <td>Voltage</td>
                <td className="calc-formula-cell">V = I × R</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <FaqAccordion faqs={faqs} />
    </>
  );
}
