"use client";

import { useState } from "react";

const COLLECTION_OPTIONS = [
  { key: "products", label: "Products" },
  { key: "projects", label: "Ready-made projects" },
  { key: "categories", label: "Categories" },
  { key: "blogs", label: "Blogs" },
  { key: "orders", label: "Orders" },
  { key: "customers", label: "Customers" },
  { key: "settings", label: "Settings (store & notifications)" },
  { key: "seo", label: "SEO" },
];

function triggerBase64Download(base64, filename) {
  if (!base64) return;
  const binary = window.atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  const blob = new Blob([bytes], { type: "application/zip" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename || "mitra-shop-safety-backup.zip";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export default function BackupRestorePanel({ notify }) {
  const [selected, setSelected] = useState(COLLECTION_OPTIONS.map((c) => c.key));
  const [creating, setCreating] = useState(false);

  const [restoreFile, setRestoreFile] = useState(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [restoreKeys, setRestoreKeys] = useState([]);
  const [restoreMode, setRestoreMode] = useState("merge");
  const [confirmText, setConfirmText] = useState("");
  const [password, setPassword] = useState("");
  const [restoring, setRestoring] = useState(false);
  const [error, setError] = useState("");
  const [restoreSummary, setRestoreSummary] = useState(null);

  const allSelected = selected.length === COLLECTION_OPTIONS.length;

  function toggleCollection(key) {
    setSelected((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));
  }

  function toggleEverything() {
    setSelected(allSelected ? [] : COLLECTION_OPTIONS.map((c) => c.key));
  }

  async function createBackup() {
    if (selected.length === 0) {
      setError("Select at least one collection to back up.");
      return;
    }
    setCreating(true);
    setError("");
    try {
      const response = await fetch("/api/admin/backup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ collections: allSelected ? ["everything"] : selected }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Could not create backup.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `mitra-shop-backup-${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      notify("Backup .zip downloaded.", "success");
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleFileSelect(file) {
    if (!file) return;
    setRestoreFile(file);
    setPreviewData(null);
    setRestoreSummary(null);
    setError("");
    setPreviewLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const response = await fetch("/api/admin/restore/preview", { method: "POST", body: formData });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not read backup file.");
      setPreviewData(result);
      setRestoreKeys((result.preview || []).map((row) => row.key));
    } catch (err) {
      setError(err.message);
      setRestoreFile(null);
    } finally {
      setPreviewLoading(false);
    }
  }

  async function applyRestore(event) {
    event.preventDefault();
    if (!restoreFile || !previewData) return;
    if (restoreKeys.length === 0) {
      setError("Select at least one collection from the preview to restore.");
      return;
    }
    if (restoreMode === "replace") {
      if (confirmText.trim() !== "DELETE") {
        setError('Type "DELETE" to confirm replace restore.');
        return;
      }
      if (!password) {
        setError("Enter your admin password to confirm replace restore.");
        return;
      }
    }

    setRestoring(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", restoreFile);
      formData.append("mode", restoreMode);
      formData.append("collections", JSON.stringify(restoreKeys));
      if (restoreMode === "replace") {
        formData.append("confirmText", confirmText.trim());
        formData.append("password", password);
      }
      const response = await fetch("/api/admin/restore", { method: "POST", body: formData });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Restore failed.");

      if (result.safetyBackupBase64) {
        triggerBase64Download(result.safetyBackupBase64, result.safetyBackupFilename);
      }
      setRestoreSummary(result.summary || {});
      setConfirmText("");
      setPassword("");
      notify("Restore completed. Safety backup downloaded.", "success");
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setRestoring(false);
    }
  }

  return (
    <div className="admin-data-tools">
      <div className="admin-section-heading">
        <div>
          <h2>Backup &amp; restore</h2>
          <p>Download a .zip snapshot of your store data or restore from a previous backup. API keys and password hashes are excluded.</p>
        </div>
      </div>

      {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

      <section className="admin-panel">
        <div className="admin-panel__heading">
          <div>
            <h3>Create backup</h3>
            <p>Choose collections to include in your downloadable .zip archive (with manifest.json).</p>
          </div>
          <button type="button" className="admin-button admin-button--secondary" onClick={toggleEverything}>
            {allSelected ? "Unselect all" : "Everything"}
          </button>
        </div>

        <div className="admin-backup-checklist">
          {COLLECTION_OPTIONS.map((item) => (
            <label key={item.key} className="admin-check admin-backup-check">
              <input
                type="checkbox"
                checked={selected.includes(item.key)}
                onChange={() => toggleCollection(item.key)}
              />
              <span>{item.label}</span>
            </label>
          ))}
        </div>

        <div className="admin-modal__actions" style={{ justifyContent: "flex-start", marginTop: 16 }}>
          <button type="button" className="admin-button admin-button--primary" disabled={creating || selected.length === 0} onClick={createBackup}>
            {creating ? "Creating .zip…" : "Create backup (.zip)"}
          </button>
        </div>
      </section>

      <section className="admin-panel">
        <div className="admin-panel__heading">
          <div>
            <h3>Restore from backup</h3>
            <p>Upload a backup .zip to preview changes before merging or replacing. A safety backup downloads automatically before restore.</p>
          </div>
        </div>

        <div className="admin-upload-row">
          <label className="admin-upload-button">
            {previewLoading ? "Reading backup…" : "Upload .zip backup"}
            <input
              type="file"
              accept=".zip,application/zip"
              disabled={previewLoading || restoring}
              onChange={(e) => {
                handleFileSelect(e.target.files?.[0]);
                e.currentTarget.value = "";
              }}
            />
          </label>
          {restoreFile && <small>Selected: <strong>{restoreFile.name}</strong></small>}
        </div>

        {previewData && (
          <form onSubmit={applyRestore} style={{ marginTop: 18 }}>
            <div className="admin-backup-manifest">
              <span>Created: <strong>{previewData.manifest?.createdAt ? new Date(previewData.manifest.createdAt).toLocaleString("en-IN") : "Unknown"}</strong></span>
              <span>Collections: <strong>{previewData.preview?.length || 0}</strong></span>
            </div>

            <div className="admin-table-wrap" style={{ marginTop: 12 }}>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Include</th>
                    <th>Collection</th>
                    <th>In backup</th>
                    <th>Existing</th>
                    <th>New</th>
                  </tr>
                </thead>
                <tbody>
                  {(previewData.preview || []).map((row) => (
                    <tr key={row.key}>
                      <td data-label="Include">
                        <input
                          type="checkbox"
                          checked={restoreKeys.includes(row.key)}
                          onChange={() => setRestoreKeys((prev) => (prev.includes(row.key) ? prev.filter((k) => k !== row.key) : [...prev, row.key]))}
                        />
                      </td>
                      <td data-label="Collection"><strong>{row.label}</strong></td>
                      <td data-label="In backup">{row.incomingCount}</td>
                      <td data-label="Existing">{row.existingCount}</td>
                      <td data-label="New">{row.newCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="admin-restore-modes">
              <label className={`admin-restore-mode${restoreMode === "merge" ? " is-selected" : ""}`}>
                <input type="radio" name="restore-mode" checked={restoreMode === "merge"} onChange={() => setRestoreMode("merge")} />
                <div>
                  <strong>Merge</strong>
                  <small>Keep existing records; add missing items and update matching records from backup.</small>
                </div>
              </label>
              <label className={`admin-restore-mode${restoreMode === "replace" ? " is-selected" : ""}`}>
                <input type="radio" name="restore-mode" checked={restoreMode === "replace"} onChange={() => setRestoreMode("replace")} />
                <div>
                  <strong>Replace</strong>
                  <small>Delete selected collections first, then restore from backup. Requires DELETE + password.</small>
                </div>
              </label>
            </div>

            {restoreMode === "replace" && (
              <div className="admin-danger-confirm">
                <label className="admin-field">
                  Type DELETE to confirm
                  <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} placeholder="DELETE" />
                </label>
                <label className="admin-field">
                  Admin password
                  <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Enter your password" />
                </label>
              </div>
            )}

            <div className="admin-modal__actions" style={{ justifyContent: "flex-start", marginTop: 16 }}>
              <button type="submit" className={`admin-button ${restoreMode === "replace" ? "admin-button--danger" : "admin-button--primary"}`} disabled={restoring || restoreKeys.length === 0}>
                {restoring ? "Restoring…" : restoreMode === "replace" ? "Safety backup & Replace" : "Safety backup & Merge"}
              </button>
            </div>
          </form>
        )}

        {restoreSummary && (
          <div className="admin-notice admin-notice--success" style={{ marginTop: 14 }}>
            Restore complete:{" "}
            {Object.entries(restoreSummary).map(([k, v]) => `${k} (${v})`).join(", ") || "0 records updated"}.
          </div>
        )}
      </section>
    </div>
  );
}
