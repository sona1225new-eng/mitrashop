"use client";

import { useState } from "react";
import FaqAccordion from "./FaqAccordion.jsx";
import { copyToClipboard } from "./copyText.js";

export default function BatteryRuntimeCalculator({ faqs }) {
  const [capacity, setCapacity] = useState("");
  const [current, setCurrent] = useState("");
  const [efficiency, setEfficiency] = useState("");
  const [invalid, setInvalid] = useState({ capacity: false, current: false, efficiency: false });
  const [hoursText, setHoursText] = useState("0.000");
  const [minutesText, setMinutesText] = useState("0.000");
  const [calculatedData, setCalculatedData] = useState(null);
  const [message, setMessage] = useState({ type: "", text: "" });
  const [copied, setCopied] = useState(false);

  function calculate() {
    setMessage({ type: "", text: "" });
    const nextInvalid = { capacity: false, current: false, efficiency: false };
    const capacityInput = capacity.trim();
    const currentInput = current.trim();
    const efficiencyInput = efficiency.trim();

    if (capacityInput === "" || currentInput === "") {
      if (capacityInput === "") nextInvalid.capacity = true;
      if (currentInput === "") nextInvalid.current = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Please enter battery capacity and load current." });
      return;
    }

    const capacityNum = Number(capacityInput);
    const currentNum = Number(currentInput);
    const efficiencyNum = efficiencyInput === "" ? 100 : Number(efficiencyInput);

    if (!Number.isFinite(capacityNum) || !Number.isFinite(currentNum) || !Number.isFinite(efficiencyNum)) {
      if (!Number.isFinite(capacityNum)) nextInvalid.capacity = true;
      if (!Number.isFinite(currentNum)) nextInvalid.current = true;
      if (!Number.isFinite(efficiencyNum)) nextInvalid.efficiency = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Please enter valid numeric values." });
      return;
    }

    if (capacityNum <= 0 || currentNum <= 0) {
      if (capacityNum <= 0) nextInvalid.capacity = true;
      if (currentNum <= 0) nextInvalid.current = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Battery capacity and load current must be greater than zero." });
      return;
    }

    if (efficiencyNum <= 0 || efficiencyNum > 100) {
      nextInvalid.efficiency = true;
      setInvalid(nextInvalid);
      setMessage({ type: "error", text: "Efficiency must be greater than 0 and up to 100%." });
      return;
    }

    const efficiencyFactor = efficiencyNum / 100;
    const runtimeHours = (capacityNum * efficiencyFactor) / currentNum;
    const runtimeMinutes = runtimeHours * 60;

    setInvalid(nextInvalid);
    setHoursText(runtimeHours.toFixed(3));
    setMinutesText(runtimeMinutes.toFixed(3));
    setCalculatedData({
      capacity: capacityNum,
      current: currentNum,
      efficiency: efficiencyNum,
      hours: runtimeHours,
      minutes: runtimeMinutes,
    });
    setMessage({ type: "success", text: "Calculation completed successfully." });
  }

  async function handleCopy() {
    if (!calculatedData) {
      setMessage({ type: "error", text: "Please calculate the values first." });
      return;
    }

    const data =
      `Battery Runtime Calculation\n` +
      `Battery Capacity: ${calculatedData.capacity} mAh\n` +
      `Load Current: ${calculatedData.current} mA\n` +
      `Efficiency: ${calculatedData.efficiency}%\n` +
      `Runtime (Hours): ${calculatedData.hours.toFixed(3)} hr\n` +
      `Runtime (Minutes): ${calculatedData.minutes.toFixed(3)} min`;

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
    setCapacity("");
    setCurrent("");
    setEfficiency("");
    setInvalid({ capacity: false, current: false, efficiency: false });
    setHoursText("0.000");
    setMinutesText("0.000");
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
        <h2 className="calc-card__heading">Battery Runtime Calculator</h2>
        <p className="calc-card__sub">Enter battery capacity, load current and efficiency to calculate runtime.</p>

        <div className="calc-layout">
          <div>
            <div className="calc-field">
              <label htmlFor="bat-capacity">Battery Capacity (mAh)</label>
              <input
                id="bat-capacity"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.capacity ? " is-invalid" : ""}`}
                placeholder="Example: 5000"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <span className="calc-hint">Enter the rated capacity of your battery.</span>
            </div>

            <div className="calc-field">
              <label htmlFor="bat-current">Load Current (mA)</label>
              <input
                id="bat-current"
                type="number"
                min="0"
                step="any"
                className={`calc-input${invalid.current ? " is-invalid" : ""}`}
                placeholder="Example: 500"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <span className="calc-hint">Enter the current consumed by your device.</span>
            </div>

            <div className="calc-field">
              <label htmlFor="bat-efficiency">Efficiency (%)</label>
              <input
                id="bat-efficiency"
                type="number"
                min="0"
                max="100"
                step="any"
                className={`calc-input${invalid.efficiency ? " is-invalid" : ""}`}
                placeholder="Default: 100"
                value={efficiency}
                onChange={(e) => setEfficiency(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <span className="calc-hint">Optional: Enter efficiency from 1 to 100%. Empty means 100%.</span>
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
                <div className="calc-result-label">Runtime (Hours)</div>
                <div className="calc-result-value">
                  {hoursText}<span className="calc-result-unit">hr</span>
                </div>
              </div>
              <div className="calc-result-tile">
                <div className="calc-result-label">Runtime (Minutes)</div>
                <div className="calc-result-value">
                  {minutesText}<span className="calc-result-unit">min</span>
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
        <h2>Battery Runtime Formula</h2>
        <div className="calc-formula-block">Runtime (Hours) = (Capacity × Efficiency) / Current</div>
        <p>
          Capacity and current must use the same unit (mAh and mA).
          Efficiency is entered as a percentage.
        </p>
        <div className="calc-formula-block">Runtime (Minutes) = Runtime (Hours) × 60</div>
        <p>
          Efficiency is converted into a decimal value before calculation.
          For example, 80% = 0.80.
        </p>
      </section>

      <div className="calc-sections-grid">
        <section className="calc-info-card">
          <h2>How to Use Battery Runtime Calculator</h2>
          <ul>
            <li>Enter battery capacity in mAh.</li>
            <li>Enter the load current in mA.</li>
            <li>Optionally enter battery system efficiency in percentage.</li>
            <li>If efficiency is empty, the calculator assumes 100% efficiency.</li>
            <li>Click the CALCULATE button.</li>
            <li>The estimated runtime in hours and minutes will be displayed.</li>
            <li>Use Copy Values to copy your calculation results.</li>
          </ul>
        </section>

        <section className="calc-info-card">
          <h2>Battery Runtime Explanation</h2>
          <p>
            Battery runtime is the estimated time a battery can supply power
            to a connected load before its usable capacity is exhausted.
          </p>
          <p>
            Runtime depends mainly on battery capacity, load current and
            overall system efficiency.
          </p>
          <p><strong>Battery Capacity:</strong> The rated energy storage capacity expressed here in mAh.</p>
          <p><strong>Load Current:</strong> The current drawn by the connected device in mA.</p>
          <p><strong>Efficiency:</strong> The usable percentage of battery capacity after system losses.</p>
          <p><strong>Runtime:</strong> The estimated operating time in hours or minutes.</p>
        </section>
      </div>

      <section className="calc-info-card">
        <h2>Battery Formula Table</h2>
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
                <td>Runtime (Hours)</td>
                <td className="calc-formula-cell">Capacity / Current</td>
              </tr>
              <tr>
                <td>Adjusted Runtime</td>
                <td className="calc-formula-cell">(Capacity × Efficiency) / Current</td>
              </tr>
              <tr>
                <td>Runtime (Minutes)</td>
                <td className="calc-formula-cell">Runtime (Hours) × 60</td>
              </tr>
              <tr>
                <td>Efficiency Factor</td>
                <td className="calc-formula-cell">Efficiency (%) / 100</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <FaqAccordion faqs={faqs} />
    </>
  );
}
