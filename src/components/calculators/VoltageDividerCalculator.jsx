"use client";

import { useState } from "react";
import FaqAccordion from "./FaqAccordion.jsx";
import { copyToClipboard } from "./copyText.js";

function format(n) {
  if (!Number.isFinite(n)) return "Invalid";
  return n.toFixed(3);
}

const INITIAL_RESULTS = {
  vout: "0.000",
  vin: "0.000",
  current: "0.000",
  dropR1: "0.000",
  dropR2: "0.000",
  totalR: "0.000",
};

export default function VoltageDividerCalculator({ faqs }) {
  const [vin, setVin] = useState("");
  const [r1, setR1] = useState("");
  const [r2, setR2] = useState("");
  const [invalid, setInvalid] = useState({ vin: false, r1: false, r2: false });
  const [results, setResults] = useState(INITIAL_RESULTS);
  const [lastResult, setLastResult] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [copied, setCopied] = useState(false);

  function calculate() {
    setMessage({ type: "", text: "" });
    const nextInvalid = { vin: false, r1: false, r2: false };
    const entries = [
      ["vin", vin],
      ["r1", r1],
      ["r2", r2],
    ];
    const values = {};

    for (const [key, rawValue] of entries) {
      const raw = String(rawValue).trim();
      if (raw === "") {
        nextInvalid[key] = true;
        setInvalid(nextInvalid);
        setMessage({ type: "error", text: "Please fill in all three input values." });
        return;
      }
      const n = Number(raw);
      if (!Number.isFinite(n) || n < 0) {
        nextInvalid[key] = true;
        setInvalid(nextInvalid);
        setMessage({ type: "error", text: "Please enter valid non-negative values." });
        return;
      }
      values[key] = n;
    }

    if (values.r1 + values.r2 === 0) {
      nextInvalid.r1 = true;
      nextInvalid.r2 = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Total resistance must be greater than zero." });
      return;
    }

    const totalResistance = values.r1 + values.r2;
    const current = values.vin / totalResistance;
    const vout = values.vin * (values.r2 / totalResistance);
    const voltageR1 = values.vin * (values.r1 / totalResistance);
    const voltageR2 = vout;

    if (![current, vout, voltageR1, voltageR2].every(Number.isFinite)) {
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Calculation is outside the supported numerical range." });
      return;
    }

    setInvalid(nextInvalid);
    setResults({
      vout: format(vout),
      vin: format(values.vin),
      current: format(current),
      dropR1: format(voltageR1),
      dropR2: format(voltageR2),
      totalR: format(totalResistance),
    });

    setLastResult(
      "Project Mitra Shop - Voltage Divider Calculator\n" +
      `Input Voltage: ${format(values.vin)} V\n` +
      `Resistor R1: ${format(values.r1)} Ω\n` +
      `Resistor R2: ${format(values.r2)} Ω\n` +
      `Output Voltage: ${format(vout)} V\n` +
      `Circuit Current: ${format(current)} A\n` +
      `Voltage across R1: ${format(voltageR1)} V\n` +
      `Voltage across R2: ${format(voltageR2)} V\n` +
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
    setVin("");
    setR1("");
    setR2("");
    setInvalid({ vin: false, r1: false, r2: false });
    setResults(INITIAL_RESULTS);
    setMessage({ type: "", text: "" });
    setCopied(false);
    setLastResult(null);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") {
      calculate();
    }
  }

  return (
    <>
      <section className="calc-card">
        <h2 className="calc-card__heading">Calculate output voltage using two resistors.</h2>
        <div className="calc-layout">
          <div>
            <div className="calc-field">
              <label htmlFor="vd-vin">Input Voltage (Vin)</label>
              <input
                id="vd-vin"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.vin ? " is-invalid" : ""}`}
                placeholder="Enter Input Voltage (V)"
                value={vin}
                onChange={(e) => setVin(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            </div>

            <div className="calc-field">
              <label htmlFor="vd-r1">Resistor R1 (Ω)</label>
              <input
                id="vd-r1"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.r1 ? " is-invalid" : ""}`}
                placeholder="Enter Resistor R1 in Ohms"
                value={r1}
                onChange={(e) => setR1(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            </div>

            <div className="calc-field">
              <label htmlFor="vd-r2">Resistor R2 (Ω)</label>
              <input
                id="vd-r2"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.r2 ? " is-invalid" : ""}`}
                placeholder="Enter Resistor R2 in Ohms"
                value={r2}
                onChange={(e) => setR2(e.target.value)}
                onKeyDown={handleKeyDown}
              />
            </div>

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
                <div className="calc-result-label">Output Voltage</div>
                <div className="calc-result-value">
                  {results.vout}<span className="calc-result-unit">V</span>
                </div>
              </div>
              <div className="calc-result-tile calc-result-tile--compact">
                <div className="calc-result-label">Input Voltage</div>
                <div className="calc-result-value">
                  {results.vin}<span className="calc-result-unit">V</span>
                </div>
              </div>
              <div className="calc-result-tile calc-result-tile--compact">
                <div className="calc-result-label">Circuit Current</div>
                <div className="calc-result-value">
                  {results.current}<span className="calc-result-unit">A</span>
                </div>
              </div>
              <div className="calc-result-tile calc-result-tile--compact">
                <div className="calc-result-label">Voltage across R1</div>
                <div className="calc-result-value">
                  {results.dropR1}<span className="calc-result-unit">V</span>
                </div>
              </div>
              <div className="calc-result-tile calc-result-tile--compact">
                <div className="calc-result-label">Voltage across R2</div>
                <div className="calc-result-value">
                  {results.dropR2}<span className="calc-result-unit">V</span>
                </div>
              </div>
              <div className="calc-result-tile calc-result-tile--featured calc-result-tile--compact">
                <div className="calc-result-label">Total Resistance</div>
                <div className="calc-result-value">
                  {results.totalR}<span className="calc-result-unit">Ω</span>
                </div>
              </div>
            </div>

            <button type="button" className="calc-btn calc-btn--outline calc-btn--full" onClick={handleCopy}>
              {copied ? "Copied" : "Copy Value"}
            </button>
          </div>
        </div>
      </section>

      <section className="calc-info-card">
        <h2>Voltage Divider Circuit Diagram</h2>
        <div className="calc-circuit-box">
          <h3>Basic Resistor Divider Circuit</h3>
          <div className="calc-circuit">
            <div className="calc-circuit-node">Vin<small>Input</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">R1<small>Resistor 1</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">Vout<small>Output</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">R2<small>Resistor 2</small></div>
            <div className="calc-circuit-line" />
            <div className="calc-circuit-node">GND<small>0V</small></div>
          </div>
          <p className="calc-circuit-caption">Vout is measured across resistor R2.</p>
        </div>
      </section>

      <div className="calc-sections-grid">
        <section className="calc-info-card">
          <h2>How to Use</h2>
          <ol>
            <li>Enter input voltage (Vin).</li>
            <li>Enter resistor value R1.</li>
            <li>Enter resistor value R2.</li>
            <li>Click CALCULATE to get output voltage.</li>
            <li>View calculated output voltage and circuit current.</li>
            <li>Click Copy Value to copy the result.</li>
            <li>Click Clear All to reset the calculator.</li>
          </ol>
        </section>

        <section className="calc-info-card">
          <h2>Voltage Divider Explanation</h2>
          <p>
            A Voltage Divider is a simple electrical circuit that
            divides an input voltage into a smaller output voltage
            using two resistors connected in series.
          </p>
          <p><b>Vin:</b> Input voltage.</p>
          <p><b>R1:</b> First resistor.</p>
          <p><b>R2:</b> Second resistor.</p>
          <p><b>Vout:</b> Output voltage across R2.</p>
          <p>
            The output voltage depends on the ratio of R2
            to the total resistance.
          </p>
        </section>
      </div>

      <section className="calc-info-card">
        <h2>Voltage Divider Formula Table</h2>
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
                <td>Output Voltage</td>
                <td className="calc-formula-cell">Vout = Vin × (R2 / (R1 + R2))</td>
              </tr>
              <tr>
                <td>Circuit Current</td>
                <td className="calc-formula-cell">I = Vin / (R1 + R2)</td>
              </tr>
              <tr>
                <td>Total Resistance</td>
                <td className="calc-formula-cell">Rt = R1 + R2</td>
              </tr>
              <tr>
                <td>Voltage across R1</td>
                <td className="calc-formula-cell">VR1 = Vin × (R1 / (R1 + R2))</td>
              </tr>
              <tr>
                <td>Voltage across R2</td>
                <td className="calc-formula-cell">VR2 = Vin × (R2 / (R1 + R2))</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <FaqAccordion faqs={faqs} />
    </>
  );
}
