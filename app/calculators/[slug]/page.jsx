import { notFound } from "next/navigation";
import CalculatorShell from "../../../src/components/calculators/CalculatorShell.jsx";
import VoltageDividerCalculator from "../../../src/components/calculators/VoltageDividerCalculator.jsx";
import ResistorsInSeriesCalculator from "../../../src/components/calculators/ResistorsInSeriesCalculator.jsx";
import ResistorsInParallelCalculator from "../../../src/components/calculators/ResistorsInParallelCalculator.jsx";
import LedResistorCalculator from "../../../src/components/calculators/LedResistorCalculator.jsx";
import BatteryRuntimeCalculator from "../../../src/components/calculators/BatteryRuntimeCalculator.jsx";
import ResistorColorCodeCalculator from "../../../src/components/calculators/ResistorColorCodeCalculator.jsx";
import { CALCULATORS, getCalculatorBySlug } from "../../../src/lib/calculators.js";
import { buildMetadata, getSeoSettings } from "../../../src/lib/seo.js";

const CALCULATOR_COMPONENTS = {
  "voltage-divider-calculator": VoltageDividerCalculator,
  "resistors-in-series-calculator": ResistorsInSeriesCalculator,
  "resistors-in-parallel-calculator": ResistorsInParallelCalculator,
  "led-resistor-calculator": LedResistorCalculator,
  "battery-runtime-calculator": BatteryRuntimeCalculator,
  "resistor-color-code-calculator": ResistorColorCodeCalculator,
};

export function generateStaticParams() {
  return CALCULATORS.map((item) => ({ slug: item.slug }));
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const calculator = getCalculatorBySlug(slug);
  if (!calculator) return {};
  const settings = await getSeoSettings();
  return buildMetadata({
    settings,
    path: `/calculators/${calculator.slug}`,
    title: calculator.metaTitle,
    titleIsExact: true,
    description: calculator.metaDescription,
  });
}

export default async function CalculatorDetailPage({ params }) {
  const { slug } = await params;
  const calculator = getCalculatorBySlug(slug);
  const CalculatorComponent = CALCULATOR_COMPONENTS[slug];

  if (!calculator || !CalculatorComponent) {
    notFound();
  }

  return (
    <CalculatorShell
      title={calculator.title}
      description={calculator.shortDescription}
      breadcrumbCurrent={calculator.title}
      faqs={calculator.faqs}
    >
      <CalculatorComponent faqs={calculator.faqs} />
    </CalculatorShell>
  );
}
