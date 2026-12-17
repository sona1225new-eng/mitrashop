"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { HELP_FAQS, HELP_TOPICS } from "../lib/adminHelpGuide.js";

export default function HelpGuidePage() {
  const searchParams = useSearchParams();
  const initialTopic = searchParams.get("topic") || "";
  const [search, setSearch] = useState("");
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    if (!initialTopic) return;
    const el = document.getElementById(`help-topic-${initialTopic}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [initialTopic]);

  const query = search.trim().toLowerCase();
  const filteredTopics = useMemo(() => {
    if (!query) return HELP_TOPICS;
    return HELP_TOPICS.filter((topic) =>
      topic.title.toLowerCase().includes(query)
      || topic.subtitle.toLowerCase().includes(query)
      || topic.steps.some((step) => step.toLowerCase().includes(query)),
    );
  }, [query]);

  const filteredFaqs = useMemo(() => {
    if (!query) return HELP_FAQS;
    return HELP_FAQS.filter((faq) =>
      faq.q.toLowerCase().includes(query) || faq.a.toLowerCase().includes(query),
    );
  }, [query]);

  return (
    <div className="admin-help-page">
      <div className="admin-section-heading">
        <div>
          <span className="admin-eyebrow">USER GUIDE (HINGLISH)</span>
          <h2>Mitra Shop Admin Help</h2>
          <p>Har section ko chalane ke asaan step-by-step instructions aur troubleshooting tips.</p>
        </div>
      </div>

      <section className="admin-panel">
        <div className="admin-toolbar" style={{ marginBottom: 12 }}>
          <label className="admin-search" style={{ flex: "1 1 280px" }}>
            <span>⌕</span>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Guide mein search karein (e.g. product, backup, media, order)…"
            />
          </label>
        </div>
        <div className="admin-help-pills">
          {HELP_TOPICS.map((topic) => (
            <a
              key={topic.id}
              href={`#help-topic-${topic.id}`}
              className={`admin-help-pill${initialTopic === topic.id ? " is-active" : ""}`}
            >
              {topic.title}
            </a>
          ))}
        </div>
      </section>

      <div className="admin-help-grid">
        {filteredTopics.map((topic) => (
          <section
            key={topic.id}
            id={`help-topic-${topic.id}`}
            className={`admin-panel admin-help-card${initialTopic === topic.id ? " is-highlighted" : ""}`}
          >
            <div className="admin-help-card__head">
              <h3>{topic.title}</h3>
              <small>{topic.subtitle}</small>
            </div>
            <ol className="admin-help-steps">
              {topic.steps.map((step, index) => (
                <li key={index}>{step}</li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      {filteredTopics.length === 0 && filteredFaqs.length === 0 && (
        <section className="admin-panel">
          <p style={{ margin: 0, color: "var(--admin-muted)" }}>Is search ke liye koi guide topic nahi mila.</p>
        </section>
      )}

      <section className="admin-panel" id="help-faq" style={{ marginTop: 18 }}>
        <div className="admin-panel__heading">
          <div>
            <h3>FAQ &amp; Troubleshooting</h3>
            <p>Aam sawal aur unke turant hal.</p>
          </div>
        </div>
        <div className="admin-help-faqs">
          {filteredFaqs.map((faq, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={faq.q} className="admin-help-faq">
                <button
                  type="button"
                  className="admin-help-faq__btn"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                >
                  <span>{faq.q}</span>
                  <strong>{isOpen ? "−" : "+"}</strong>
                </button>
                {isOpen && <p className="admin-help-faq__ans">{faq.a}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
