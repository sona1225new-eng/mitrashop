export const CALCULATORS = [
  {
    slug: "voltage-divider-calculator",
    title: "Voltage Divider Calculator",
    shortDescription: "Calculate output voltage using resistor divider circuits instantly.",
    metaTitle: "Voltage Divider Calculator | Project Mitra Shop",
    metaDescription: "Calculate output voltage, circuit current, total resistance, and voltage drop across R1 and R2 using our free Voltage Divider Calculator.",
    icon: "divider",
    faqs: [
      {
        question: "What is a Voltage Divider?",
        answer: "A circuit that divides voltage using two or more resistors.",
      },
      {
        question: "Where is it used?",
        answer: "Arduino, sensors, electronics circuits and signal conditioning.",
      },
      {
        question: "Why use a Voltage Divider?",
        answer: "To reduce an input voltage to a lower voltage level.",
      },
      {
        question: "What happens when R2 increases?",
        answer: "The output voltage increases when Vin and R1 remain constant.",
      },
      {
        question: "Can a Voltage Divider power a load?",
        answer: "A basic voltage divider is best suited for signal-level applications. A connected load can change the output voltage.",
      },
    ],
  },
  {
    slug: "resistors-in-series-calculator",
    title: "Resistors in Series Calculator",
    shortDescription: "Calculate total resistance of resistors connected in series instantly.",
    metaTitle: "Resistors in Series Calculator | Project Mitra Shop",
    metaDescription: "Calculate total resistance of up to four resistors connected in series with formulas, circuit diagram, and clear explanations.",
    icon: "series",
    faqs: [
      {
        question: "What happens when resistors are connected in series?",
        answer: "The individual resistance values add together to give the total resistance.",
      },
      {
        question: "Where are series resistors used?",
        answer: "They are used in voltage division, current limiting and electronic circuit protection.",
      },
      {
        question: "Why use resistors in series?",
        answer: "To increase the total resistance of an electrical circuit.",
      },
      {
        question: "Does current remain the same in a series circuit?",
        answer: "Yes. The same current flows through every resistor in a series circuit.",
      },
      {
        question: "Does voltage divide in a series circuit?",
        answer: "Yes. The supply voltage is divided across the individual resistors.",
      },
    ],
  },
  {
    slug: "resistors-in-parallel-calculator",
    title: "Resistors in Parallel Calculator",
    shortDescription: "Calculate equivalent resistance of resistors connected in parallel instantly.",
    metaTitle: "Resistors in Parallel Calculator | Project Mitra Shop",
    metaDescription: "Calculate equivalent resistance of up to four resistors connected in parallel with formulas, circuit diagram, and FAQs.",
    icon: "parallel",
    faqs: [
      {
        question: "What happens when resistors are connected in parallel?",
        answer: "The equivalent resistance decreases as additional parallel branches are connected.",
      },
      {
        question: "Where are parallel resistors used?",
        answer: "They are used in current distribution circuits, electronic devices and electrical networks.",
      },
      {
        question: "Why use resistors in parallel?",
        answer: "Parallel connections are used to obtain a lower equivalent resistance and distribute current.",
      },
      {
        question: "Does voltage remain the same in a parallel circuit?",
        answer: "Yes. The voltage across each parallel resistor is the same.",
      },
      {
        question: "How is equivalent resistance calculated?",
        answer: "Add the reciprocals of all resistor values and take the reciprocal of the result.",
      },
    ],
  },
  {
    slug: "led-resistor-calculator",
    title: "LED Resistor Calculator",
    shortDescription: "Calculate the required resistor value for LEDs to prevent damage.",
    metaTitle: "LED Resistor Calculator | Project Mitra Shop",
    metaDescription: "Calculate the required current-limiting resistor value and power rating for LEDs using supply voltage, forward voltage, and current.",
    icon: "led",
    faqs: [
      {
        question: "Why use a resistor with an LED?",
        answer: "A resistor limits the current flowing through an LED and helps prevent damage.",
      },
      {
        question: "What happens if an LED is used without a resistor?",
        answer: "Excessive current may flow through the LED, causing it to overheat or burn out.",
      },
      {
        question: "Where is an LED resistor used?",
        answer: "LED resistors are commonly used in Arduino, ESP32, electronics circuits and DIY projects.",
      },
      {
        question: "What does LED forward voltage mean?",
        answer: "Forward voltage is the voltage drop across an LED when it operates in the forward direction.",
      },
      {
        question: "What is resistor power rating?",
        answer: "It indicates the amount of electrical power a resistor can safely dissipate under its specified operating conditions.",
      },
    ],
  },
  {
    slug: "battery-runtime-calculator",
    title: "Battery Runtime Calculator",
    shortDescription: "Estimate how long your battery will last based on load current and efficiency.",
    metaTitle: "Battery Runtime Calculator | Project Mitra Shop",
    metaDescription: "Estimate battery runtime in hours and minutes from battery capacity (mAh), load current (mA), and system efficiency (%).",
    icon: "battery",
    faqs: [
      {
        question: "What affects battery runtime?",
        answer: "Battery capacity, load current, system efficiency, temperature and battery condition can affect runtime.",
      },
      {
        question: "Why is efficiency used in this calculator?",
        answer: "Efficiency accounts for real-world losses and estimates the usable battery capacity.",
      },
      {
        question: "Where is a battery runtime calculator used?",
        answer: "It is useful for estimating backup time in IoT devices, Arduino projects, electronics and portable battery-powered systems.",
      },
      {
        question: "What happens if efficiency is left empty?",
        answer: "The calculator assumes 100% efficiency when the efficiency field is left empty.",
      },
      {
        question: "Is the calculated runtime exact?",
        answer: "No. It is an estimate. Actual runtime can vary with battery age, temperature, discharge rate, cutoff voltage and load behavior.",
      },
    ],
  },
  {
    slug: "resistor-color-code-calculator",
    title: "Resistor Color Code Calculator",
    shortDescription: "Calculate resistor resistance using color bands.",
    metaTitle: "Resistor Color Code Calculator | Project Mitra Shop",
    metaDescription: "Decode 4-band, 5-band, and 6-band resistor color codes or convert a resistance value back into color bands with our complete color code chart.",
    icon: "resistor",
    faqs: [],
  },
];

export function getCalculatorBySlug(slug) {
  return CALCULATORS.find((item) => item.slug === slug) || null;
}
