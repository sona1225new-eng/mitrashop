"use client";

import { useEffect, useState } from "react";

export default function AdminConfirmModal({
  open,
  title = "Confirm action",
  message = "",
  confirmLabel = "Confirm",
  danger = false,
  requireReason = false,
  reasonLabel = "Reason",
  reasonPlaceholder = "Enter reason…",
  busy = false,
  onCancel,
  onConfirm,
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    setReason("");
    setError("");
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !busy) onCancel?.();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  function handleConfirm(event) {
    event.preventDefault();
    if (requireReason && reason.trim().length < 3) {
      setError("Please enter at least 3 characters.");
      return;
    }
    onConfirm?.(reason.trim());
  }

  return (
    <div
      className="admin-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => event.target === event.currentTarget && !busy && onCancel?.()}
    >
      <form className="admin-modal admin-confirm-modal" onSubmit={handleConfirm} role="dialog" aria-modal="true" aria-labelledby="admin-confirm-title">
        <div className="admin-modal__heading">
          <div>
            <span className="admin-eyebrow">{danger ? "CONFIRM DELETE" : "CONFIRM ACTION"}</span>
            <h2 id="admin-confirm-title">{title}</h2>
          </div>
          <button type="button" className="admin-icon-button" disabled={busy} onClick={onCancel} aria-label="Close">×</button>
        </div>
        {message && <p className="admin-confirm-modal__msg">{message}</p>}
        {requireReason && (
          <label className="admin-field" style={{ marginTop: 12 }}>
            {reasonLabel}
            <input
              autoFocus
              value={reason}
              onChange={(event) => { setReason(event.target.value); setError(""); }}
              placeholder={reasonPlaceholder}
              disabled={busy}
            />
          </label>
        )}
        {error && <p className="admin-form-error" role="alert" style={{ marginTop: 10 }}>{error}</p>}
        <div className="admin-modal__actions" style={{ marginTop: 18 }}>
          <button type="button" className="admin-button admin-button--secondary" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button
            type="submit"
            className={`admin-button ${danger ? "admin-button--danger" : "admin-button--primary"}`}
            disabled={busy}
          >
            {busy ? "Please wait…" : confirmLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
