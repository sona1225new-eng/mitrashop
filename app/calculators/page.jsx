import Link from "next/link";
import CalculatorShell from "../../src/components/calculators/CalculatorShell.jsx";
import CalculatorIcon from "../../src/components/calculators/CalculatorIcon.jsx";
import { CALCULATORS } from "../../src/lib/calculators.js";
import { buildMetadata, getSeoSettings } from "../../src/lib/seo.js";

export async function generateMetadata() {
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: "/calculators",
    title: "Electronics Calculators | Project Mitra Shop",
    titleIsExact: true,
    description: "Free online electronics calculators for students, makers, and engineers: voltage divider, series & parallel resistors, LED resistor, battery runtime, and resistor color code.",
  });
}

export default function CalculatorsListingPage() {
  return (
    <CalculatorShell
      title="Electronics Calculators"
      description="Free, fast, and accurate engineering calculators for resistors, LEDs, voltage dividers, and batteries."
    >
      <section className="calc-listing-grid" aria-label="Available electronics calculators">
        {CALCULATORS.map((calc) => (
          <Link key={calc.slug} href={`/calculators/${calc.slug}`} className="calc-listing-card">
            <div className="calc-listing-icon">
              <CalculatorIcon name={calc.icon} />
            </div>
            <h2>{calc.title}</h2>
            <p>{calc.shortDescription}</p>
            <span className="calc-listing-cta">Open calculator →</span>
          </Link>
        ))}
      </section>
    </CalculatorShell>
  );
}
