"use client";

import { useEffect, useState } from "react";

function triggerBase64Download(base64, filename) {
  if (!base64) return;
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "mitra-shop-pre-clear-backup.zip";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function ClearDataPanel({ notify }) {
  const [collections, setCollections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState("demo");
  const [migrating, setMigrating] = useState(false);
  const [pendingTargets, setPendingTargets] = useState(null);
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [clearing, setClearing] = useState(false);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");

  async function load() {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/clear-data", { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not load collection counts.");
      setCollections(data.collections || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function migrateLegacyDemo() {
    setMigrating(true);
    setError("");
    try {
      const response = await fetch("/api/admin/clear-data?action=migrate-demo", { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Migration failed.");
      setCollections(data.collections || []);
      notify(`Tagged ${data.migratedProducts} products and ${data.migratedCategories} categories as demo data.`, "success");
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setMigrating(false);
    }
  }

  async function executeClear(event) {
    event.preventDefault();
    if (!pendingTargets?.length) return;
    if (confirmText.trim() !== "DELETE") {
      setError('Type "DELETE" to confirm clearing data.');
      return;
    }
    if (!password) {
      setError("Enter your admin password.");
      return;
    }
    setClearing(true);
    setError("");
    try {
      const response = await fetch("/api/admin/clear-data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collections: pendingTargets,
          scope,
          confirmText: confirmText.trim(),
          password,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Could not clear data.");
      if (data.safetyBackupBase64) {
        triggerBase64Download(data.safetyBackupBase64, data.safetyBackupFilename);
      }
      setCollections(data.collections || []);
      setSummary(data.summary || {});
      setPendingTargets(null);
      setConfirmText("");
      setPassword("");
      notify("Data cleared. Safety backup downloaded automatically.", "success");
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setClearing(false);
    }
  }

  return (
    <div className="admin-data-tools">
      <div className="admin-section-heading">
        <div>
          <h2>Clear data</h2>
          <p>Remove sample/demo data or reset selected collections. Admin accounts, store settings, and integration API keys are never deleted.</p>
        </div>
        <button type="button" className="admin-button admin-button--secondary" disabled={migrating} onClick={migrateLegacyDemo}>
          {migrating ? "Tagging…" : "Tag legacy demo records"}
        </button>
      </div>

      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      {summary && (
        <div className="admin-notice admin-notice--success">
          Cleared:{" "}
          {Object.entries(summary).map(([k, v]) => `${k} (${v} deleted)`).join(", ") || "0 records deleted"}.
        </div>
      )}

      <section className="admin-panel">
        <div className="admin-restore-modes" style={{ marginTop: 0, marginBottom: 16 }}>
          <label className={`admin-restore-mode${scope === "demo" ? " is-selected" : ""}`}>
            <input type="radio" name="clear-scope" checked={scope === "demo"} onChange={() => setScope("demo")} />
            <div>
              <strong>Sample / demo data only</strong>
              <small>Only removes seeded/demo records marked with isDemo, keeping your real store items safe.</small>
            </div>
          </label>
          <label className={`admin-restore-mode${scope === "all" ? " is-selected" : ""}`}>
            <input type="radio" name="clear-scope" checked={scope === "all"} onChange={() => setScope("all")} />
            <div>
              <strong>All records in collection</strong>
              <small>Deletes every record in the selected collection (safety backup downloads automatically first).</small>
            </div>
          </label>
        </div>

        {loading ? (
          <div className="admin-loading"><span className="admin-spinner" /> Loading record counts…</div>
        ) : (
          <div className="admin-clear-grid">
            {collections.map((item) => {
              const targetCount = scope === "demo" ? (item.supportsDemo ? item.demoCount : 0) : item.total;
              return (
                <article key={item.key} className="admin-clear-card">
                  <div>
                    <h3>{item.label}</h3>
                    <p>
                      <strong>{item.total}</strong> total
                      {item.supportsDemo && <> · <span>{item.demoCount} demo</span></>}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="admin-button admin-button--danger"
                    disabled={targetCount === 0}
                    onClick={() => { setPendingTargets([item.key]); setError(""); }}
                  >
                    Clear {scope === "demo" ? `demo (${targetCount})` : `all (${targetCount})`}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {pendingTargets && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setPendingTargets(null)}>
          <form className="admin-modal" onSubmit={executeClear}>
            <div className="admin-modal__heading">
              <div>
                <span className="admin-eyebrow">SAFETY CONFIRMATION</span>
                <h2>Confirm data clear</h2>
              </div>
              <button type="button" className="admin-icon-button" onClick={() => setPendingTargets(null)} aria-label="Close">×</button>
            </div>
            <p style={{ margin: "0 0 12px" }}>
              A full safety backup <strong>.zip</strong> will download automatically before clearing{" "}
              <strong>{pendingTargets.join(", ")}</strong> ({scope === "demo" ? "sample/demo records only" : "ALL records"}).
            </p>
            <div className="admin-form-stack">
              <label className="admin-field">
                Type DELETE to confirm
                <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" required />
              </label>
              <label className="admin-field">
                Admin password
                <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" required />
              </label>
            </div>
            <div className="admin-modal__actions">
              <button type="button" className="admin-button admin-button--secondary" onClick={() => setPendingTargets(null)}>Cancel</button>
              <button type="submit" className="admin-button admin-button--danger" disabled={clearing}>
                {clearing ? "Clearing…" : "Backup & Clear"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
