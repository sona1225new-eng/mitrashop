"use client";

import { useState } from "react";
import FaqAccordion from "./FaqAccordion.jsx";
import { copyToClipboard } from "./copyText.js";

export default function LedResistorCalculator({ faqs }) {
  const [supplyVoltage, setSupplyVoltage] = useState("");
  const [ledVoltage, setLedVoltage] = useState("");
  const [ledCurrent, setLedCurrent] = useState("");
  const [invalid, setInvalid] = useState({ vs: false, vf: false, current: false });
  const [resistanceText, setResistanceText] = useState("0.000");
  const [powerText, setPowerText] = useState("0.000");
  const [calculatedData, setCalculatedData] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [copied, setCopied] = useState(false);

  function calculate() {
    setMessage({ type: "", text: "" });
    const nextInvalid = { vs: false, vf: false, current: false };

    if (
      supplyVoltage.trim() === "" ||
      ledVoltage.trim() === "" ||
      ledCurrent.trim() === ""
    ) {
      if (supplyVoltage.trim() === "") nextInvalid.vs = true;
      if (ledVoltage.trim() === "") nextInvalid.vf = true;
      if (ledCurrent.trim() === "") nextInvalid.current = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Please enter all three values." });
      return;
    }

    const vs = parseFloat(supplyVoltage);
    const vf = parseFloat(ledVoltage);
    const currentMA = parseFloat(ledCurrent);

    if (!Number.isFinite(vs) || !Number.isFinite(vf) || !Number.isFinite(currentMA)) {
      if (!Number.isFinite(vs)) nextInvalid.vs = true;
      if (!Number.isFinite(vf)) nextInvalid.vf = true;
      if (!Number.isFinite(currentMA)) nextInvalid.current = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Please enter valid numeric values." });
      return;
    }

    if (vs <= 0 || vf < 0 || currentMA <= 0) {
      if (vs <= 0) nextInvalid.vs = true;
      if (vf < 0) nextInvalid.vf = true;
      if (currentMA <= 0) nextInvalid.current = true;
      setInvalid(nextInvalid);
      setMessage({
        type: "error",
        text: "Supply voltage and current must be greater than zero. LED voltage cannot be negative.",
      });
      return;
    }

    if (vs <= vf) {
      nextInvalid.vs = true;
      nextInvalid.vf = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Supply voltage must be greater than LED forward voltage." });
      return;
    }

    const currentA = currentMA / 1000;
    const voltageDrop = vs - vf;
    const resistance = voltageDrop / currentA;
    const power = voltageDrop * currentA;

    setInvalid(nextInvalid);
    setResistanceText(resistance.toFixed(3));
    setPowerText(power.toFixed(3));
    setCalculatedData({ vs, vf, currentMA, resistance, power });
    setMessage({ type: "success", text: "Calculation completed successfully." });
  }

  async function handleCopy() {
    if (!calculatedData) {
      setMessage({ type: "error", text: "Please calculate the values first." });
      return;
    }

    const data =
      `LED Resistor Calculation\n` +
      `Supply Voltage (Vs): ${calculatedData.vs} V\n` +
      `LED Forward Voltage (Vf): ${calculatedData.vf} V\n` +
      `LED Current: ${calculatedData.currentMA} mA\n` +
      `Required Resistor: ${calculatedData.resistance.toFixed(3)} Ohms\n` +
      `Power Rating: ${calculatedData.power.toFixed(3)} W`;

    try {
      const ok = await copyToClipboard(data);
      if (!ok) throw new Error("Copy failed");
      setCopied(true);
      setMessage({ type: "success", text: "Values copied successfully!" });
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setMessage({ type: "error", text: "Unable to copy. Please copy manually." });
    }
  }

  function handleClear() {
    setSupplyVoltage("");
    setLedVoltage("");
    setLedCurrent("");
    setInvalid({ vs: false, vf: false, current: false });
    setResistanceText("0.000");
    setPowerText("0.000");
    setMessage({ type: "", text: "" });
    setCopied(false);
    setCalculatedData(null);
  }

  function handleKeyDown(e) {
    if (e.key === "Enter") {
      calculate();
    }
  }

  return (
    <>
      <section className="calc-card">
        <h2 className="calc-card__heading">LED Resistor Calculator</h2>
        <p className="calc-card__sub">Enter supply voltage, LED forward voltage, and current.</p>

        <div className="calc-layout">
          <div>
            <div className="calc-field">
              <label htmlFor="led-vs">Supply Voltage (Vs) - Volts</label>
              <input
                id="led-vs"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.vs ? " is-invalid" : ""}`}
                placeholder="Example: 5"
                value={supplyVoltage}
                onChange={(e) => setSupplyVoltage(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <span className="calc-hint">Enter your circuit supply voltage.</span>
            </div>

            <div className="calc-field">
              <label htmlFor="led-vf">LED Forward Voltage (Vf) - Volts</label>
              <input
                id="led-vf"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.vf ? " is-invalid" : ""}`}
                placeholder="Example: 2"
                value={ledVoltage}
                onChange={(e) => setLedVoltage(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <span className="calc-hint">Enter the forward voltage of your LED.</span>
            </div>

            <div className="calc-field">
              <label htmlFor="led-current">LED Current (mA)</label>
              <input
                id="led-current"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.current ? " is-invalid" : ""}`}
                placeholder="Example: 20"
                value={ledCurrent}
                onChange={(e) => setLedCurrent(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <span className="calc-hint">Enter LED current in milliamps (mA).</span>
            </div>

            <div className="calc-btn-row">
              <button type="button" className="calc-btn calc-btn--primary" onClick={calculate}>
                Calculate
              </button>
              <button type="button" className="calc-btn calc-btn--outline" onClick={handleClear}>
                Clear All
              </button>
            </div>
          </div>

          <div>
            <h3 className="calc-results-heading">Calculation Results</h3>
            <div className="calc-results-grid calc-results-grid--single">
              <div className="calc-result-tile calc-result-tile--featured">
                <div className="calc-result-label">Required Resistor</div>
                <div className="calc-result-value">
                  {resistanceText}<span className="calc-result-unit">Ω</span>
                </div>
              </div>
              <div className="calc-result-tile">
                <div className="calc-result-label">Power Rating</div>
                <div className="calc-result-value">
                  {powerText}<span className="calc-result-unit">W</span>
                </div>
              </div>
            </div>

            <button type="button" className="calc-btn calc-btn--outline calc-btn--full" onClick={handleCopy}>
              {copied ? "Copied" : "Copy Values"}
            </button>

            {message.text && (
              <div className={`calc-message calc-message--${message.type}`} role="status">
                {message.text}
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="calc-info-card">
        <h2>LED Resistor Formula</h2>
        <div className="calc-formula-block">R = (Vs − Vf) / I</div>
        <p>
          Here, I must be converted from milliamps (mA) into amps (A)
          before calculating resistance.
        </p>
        <div className="calc-formula-block">P = (Vs − Vf) × I</div>
        <p>The power formula calculates the power dissipated by the resistor.</p>
      </section>

      <div className="calc-sections-grid">
        <section className="calc-info-card">
          <h2>How to Use LED Resistor Calculator</h2>
          <ul>
            <li>Enter the supply voltage (Vs) of your circuit.</li>
            <li>Enter the LED forward voltage (Vf).</li>
            <li>Enter the LED current in milliamps (mA).</li>
            <li>Click the CALCULATE button.</li>
            <li>The required resistor value and power rating will be displayed.</li>
            <li>Use Copy Values to copy the calculated results.</li>
          </ul>
        </section>

        <section className="calc-info-card">
          <h2>LED Resistor Explanation</h2>
          <p>
            An LED (Light Emitting Diode) needs a current-limiting resistor
            in a typical voltage-driven circuit. The resistor controls the
            current flowing through the LED and helps prevent damage.
          </p>
          <p>
            The resistor value depends on the supply voltage, LED forward
            voltage and required LED current.
          </p>
          <p><strong>Vs:</strong> Supply Voltage</p>
          <p><strong>Vf:</strong> LED Forward Voltage</p>
          <p><strong>I:</strong> LED Current in Amps</p>
          <p><strong>R:</strong> Required Resistance in Ohms</p>
          <p><strong>P:</strong> Resistor Power Dissipation in Watts</p>
        </section>
      </div>

      <section className="calc-info-card">
        <h2>LED Formula Table</h2>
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
                <td>Resistance</td>
                <td className="calc-formula-cell">R = (Vs − Vf) / I</td>
              </tr>
              <tr>
                <td>Power</td>
                <td className="calc-formula-cell">P = (Vs − Vf) × I</td>
              </tr>
              <tr>
                <td>Current Conversion</td>
                <td className="calc-formula-cell">I (A) = I (mA) / 1000</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <FaqAccordion faqs={faqs} />
    </>
  );
}
