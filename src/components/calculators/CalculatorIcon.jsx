export default function CalculatorIcon({ name }) {
  switch (name) {
    case "divider":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 2v3.5m0 5v3m0 5V22" />
          <rect x="6.5" y="5.5" width="7" height="5" rx="1.2" />
          <rect x="6.5" y="13.5" width="7" height="5" rx="1.2" />
          <path d="M10 12h9.5" />
          <path d="M16.5 9.2L19.5 12l-3 2.8" />
        </svg>
      );
    case "series":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M2 12h3m6 0h2m6 0h3" />
          <rect x="5" y="9" width="6" height="6" rx="1.2" />
          <rect x="13" y="9" width="6" height="6" rx="1.2" />
        </svg>
      );
    case "parallel":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12h3m12 0h3" />
          <path d="M6 7v10m12-10v10" />
          <path d="M6 7h3m6 0h3M6 17h3m6 0h3" />
          <rect x="9" y="4.5" width="6" height="5" rx="1" />
          <rect x="9" y="14.5" width="6" height="5" rx="1" />
        </svg>
      );
    case "led":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12h5m8 0h5" />
          <polygon points="8,7.5 8,16.5 16,12" />
          <path d="M16 7.5v9" />
          <path d="M13 5l2.5-2.5m-1.5 0h1.5V4" />
          <path d="M16.5 6.5l2.5-2.5m-1.5 0h1.5v1.5" />
        </svg>
      );
    case "battery":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <rect x="2.5" y="7" width="12.5" height="9" rx="1.8" />
          <path d="M15 9.8v3.4" />
          <circle cx="17.5" cy="16.5" r="4.5" fill="#f4effd" />
          <path d="M17.5 14.3v2.3l1.5 1" />
        </svg>
      );
    case "resistor":
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1.5 12H5m14 0h3.5" />
          <rect x="5" y="7.5" width="14" height="9" rx="4" fill="#f3e8d2" stroke="#9e845c" />
          <rect x="8.2" y="8" width="2" height="8" fill="#7b3f19" stroke="none" />
          <rect x="11.2" y="8" width="2" height="8" fill="#e32636" stroke="none" />
          <rect x="14.2" y="8" width="2" height="8" fill="#c9a23f" stroke="none" />
        </svg>
      );
  }
}
