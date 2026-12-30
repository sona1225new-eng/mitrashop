import Link from "next/link";
import { CALCULATORS } from "../lib/calculators.js";
import CalculatorIcon from "./calculators/CalculatorIcon.jsx";

export default function LandingCalculatorsSection() {
  return (
    <section className="l2-section l2-calculators" id="calculators" aria-labelledby="l2-calculators-heading">
      <div className="l2-shell">
        <div className="l2-section-heading l2-calculators__heading">
          <div>
            <p className="l2-calculators__eyebrow">FREE TOOLS</p>
            <h2 id="l2-calculators-heading">Electronics calculators for makers</h2>
            <p className="l2-calculators__sub">
              Quick, accurate tools for your circuits and projects. No sign-up needed.
            </p>
          </div>
          <Link href="/calculators" className="l2-calculators__all-link">
            View all calculators <span className="l2-calculators__arrow" aria-hidden="true">→</span>
          </Link>
        </div>

        <div className="l2-calculators__grid">
          {CALCULATORS.map((calc) => (
            <Link key={calc.slug} href={`/calculators/${calc.slug}`} className="l2-calc-card">
              <span className="l2-calc-card__icon" aria-hidden="true">
                <CalculatorIcon name={calc.icon} />
              </span>
              <h3>{calc.title}</h3>
              <p>{calc.shortDescription}</p>
              <span className="l2-calc-card__cta">
                Open calculator <span className="l2-calculators__arrow" aria-hidden="true">→</span>
              </span>
            </Link>
          ))}
        </div>

        <div className="l2-calculators__footer">
          <Link href="/calculators" className="l2-calculators__explore-btn">
            Explore all calculators
          </Link>
        </div>
      </div>
    </section>
  );
}
