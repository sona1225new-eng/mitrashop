# Electronics Calculators Integration Plan (`plancalc.md`)

यह प्लान 6 standalone HTML calculators को Mitra Shop के Next.js App Router में जोड़ने, उन्हें मौजूदा purple theme (`#39009a` / `#6526c7` / `#f4effd` / `DM Sans`) में ढालने, और Footer के "Stay curious" हिस्से को "Calculators" column से बदलने के लिए है।

## 1. Routes और Single Source of Truth

एक ही file **`src/lib/calculators.js`** में सभी calculators की master list (array) बनेगी:
`{ slug, title, shortDescription, metaTitle, metaDescription, icon, faqs }`

6 calculators:
1. `/calculators/voltage-divider-calculator` — **Voltage Divider Calculator** (`preview (1).html`)
2. `/calculators/resistors-in-series-calculator` — **Resistors in Series Calculator** (`preview (2).html`)
3. `/calculators/resistors-in-parallel-calculator` — **Resistors in Parallel Calculator** (`preview (3).html`)
4. `/calculators/led-resistor-calculator` — **LED Resistor Calculator** (`preview (4).html`)
5. `/calculators/battery-runtime-calculator` — **Battery Runtime Calculator** (`preview (5).html`)
6. `/calculators/resistor-color-code-calculator` — **Resistor Color Code Calculator** (`project_mitra_resistor_color_code_calculator.html`)

Listing पेज: **`/calculators`** (`app/calculators/page.jsx`)

Footer, listing पेज और sitemap तीनों `src/lib/calculators.js` से dynamically बनेंगे। भविष्य में नया calculator जोड़ने के लिए सिर्फ़ इस array में एक entry और उसका page/component जोड़ना होगा।

## 2. बनाई और बदली जाने वाली फ़ाइलें

### नई फ़ाइलें
- `src/lib/calculators.js` — 6 calculators की central registry (slug, title, short description, SEO fields, icon key, FAQs)।
- `calculators.css` — `app/layout.jsx` में import होगा। मौजूदा `shop-pages.css` / `landing-page-two.css` के tokens (`--shop-primary`, `--shop-deep`, `--shop-accent`, `--shop-bg`, `--shop-line`, `DM Sans`, `Manrope`) दोबारा इस्तेमाल करके calculator cards, inputs (`height: 48px`, `border-radius: 10px`), buttons, result tiles, formula tables, SVG resistor/chart और FAQ accordions के styles।
- `src/components/calculators/CalculatorShell.jsx` — shared layout wrapper: Header, Footer, Breadcrumb (`Home > Calculators > <नाम>`), हल्की purple पट्टी (hero header), और FAQPage JSON-LD script।
- `src/components/calculators/CalculatorContentSections.jsx` — shared rounded cards: Circuit diagram (जहाँ उपलब्ध हो), How to Use, Explanation, Formula table (purple header + striped rows), और accessible FAQ accordion (सारे Q&A HTML में मौजूद रहेंगे)।
- `src/components/calculators/` में 6 client components (`"use client"`):
  - `VoltageDividerCalculator.jsx`
  - `ResistorsInSeriesCalculator.jsx`
  - `ResistorsInParallelCalculator.jsx`
  - `LedResistorCalculator.jsx`
  - `BatteryRuntimeCalculator.jsx`
  - `ResistorColorCodeCalculator.jsx`
- `app/calculators/page.jsx` — server component listing पेज (SEO metadata, cards में हल्के purple circle में icon, नाम, एक लाइन, `"Open calculator →"`).
- `app/calculators/[slug]/page.jsx` — dynamic server component जो `CALCULATORS` से slug match करेगा (`generateStaticParams`, `generateMetadata` with canonical & exact SEO title/description, `FAQPage` JSON-LD)।

### बदली जाने वाली फ़ाइलें (न्यूनतम बदलाव)
- `app/layout.jsx` — सिर्फ़ `import "../calculators.css";` जोड़ना।
- `src/LandingPageTwo.jsx` — **सिर्फ़ `Footer()`** में:
  - "Stay curious" (टेक्स्ट, email input, submit form और newsletter state/handler का UI) हटाना।
  - उसकी जगह `"Calculators"` column जोड़ना, जिसमें `CALCULATORS` के सभी links और आखिर में `"View all calculators"` (`/calculators`) होगा।
  - Mobile footer में यही section बाकी sections की तरह accordion (`openSections.calculators`) में खुलेगा।
  - Header, बाकी footer columns (`Shop`, `Help`, `Company`) और footer style को नहीं छुआ जाएगा।
  - `/api/newsletter`, `NewsletterSubscriber` model और database का कोई भी हिस्सा बिल्कुल नहीं बदला जाएगा।
- `app/sitemap.js` — `CALCULATORS` से `/calculators` और सभी `/calculators/<slug>` URLs जोड़ना।

## 3. Logic और Theme के नियम
- सभी 6 HTML फ़ाइलों का **exact calculation formula, validation, copy, clear/reset, और Enter key logic** वैसे ही रखा जाएगा। गणित में कोई बदलाव नहीं।
- `project_mitra_resistor_color_code_calculator.html` के **5 `alert()` calls** को inline error/status message से बदला जाएगा।
- **Resistor Color Code Chart सुधार**: चार्ट में missing **Grey (digit 8)** और **White (digit 9)** की पंक्तियाँ असली रंगों और सही values के साथ जोड़ी जाएँगी।
- Resistor SVG के color bands और chart की पंक्तियाँ अपने असली रंगों में ही रहेंगी।
- Buttons: `"Calculate"` मौजूदा primary purple style (`.shop-button--primary`); `"Clear All"` / `"Reset"` / `"Copy Value"` outline या हल्के style में। Copy पर बटन का टेक्स्ट `"Copied"` होगा।
- Layout: बड़े सफ़ेद rounded card (`border-radius: 16px`, हल्की border और shadow) में बाईं तरफ़ inputs, दाईं तरफ़ results; mobile पर एक के नीचे एक।
- Error states पर लाल border और साफ़ message, keyboard focus-visible साफ़, पर्याप्त contrast।
- कोई नई heavy library नहीं जोड़ी जाएगी (icons सादे inline SVG होंगे)।

## 4. Verification
- Implementation के बाद: `npm run build` चलाकर production build verify करना।
- Browser में test करने के steps: `/calculators`, सभी 6 calculator pages (calculation, invalid input, Enter key, Copy → "Copied", Clear All), Resistor Color Code tabs + Grey/White rows, Desktop & Mobile Footer (no "Stay curious", Calculators links & mobile accordion), view-source में canonical + `FAQPage` JSON-LD, और `/sitemap.xml`।
