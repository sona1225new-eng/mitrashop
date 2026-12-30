export default function FaqAccordion({ faqs = [] }) {
  if (!faqs.length) return null;
  return (
    <section className="calc-info-card">
      <h2>Frequently Asked Questions (FAQs)</h2>
      <div className="calc-faq-list">
        {faqs.map((item, idx) => (
          <details key={item.question} className="calc-faq-item" open={idx === 0}>
            <summary>
              <span>{`${idx + 1}. ${item.question}`}</span>
              <span className="calc-faq-plus" aria-hidden="true">+</span>
            </summary>
            <div className="calc-faq-answer">
              <p>{item.answer}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}
