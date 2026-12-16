"use client";

import { useEffect, useRef, useState } from "react";

export const MEDIA_FOLDERS = ["Products", "Categories", "Blogs", "Projects", "Banners", "Other"];
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes) {
  const num = Number(bytes) || 0;
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)} KB`;
  return `${(num / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

async function apiJson(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...options.headers },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
  return result;
}

export function validateMediaFiles(fileList) {
  const files = Array.from(fileList || []);
  const valid = [];
  const errors = [];
  for (const file of files) {
    const extOk = /\.(jpe?g|png|webp|gif)$/i.test(file.name || "");
    if (!ALLOWED_TYPES.has(file.type) && !extOk) {
      errors.push(`"${file.name}": only JPG, PNG, WebP, or GIF images are allowed.`);
      continue;
    }
    if (file.size > MAX_MEDIA_BYTES) {
      errors.push(`"${file.name}": exceeds 5 MB limit (${formatBytes(file.size)}).`);
      continue;
    }
    valid.push(file);
  }
  return { valid, errors };
}

function uploadSingleToCloudinary(file, signature, onFileProgress) {
  return new Promise((resolve, reject) => {
    const payload = new FormData();
    payload.append("file", file);
    payload.append("api_key", signature.apiKey);
    payload.append("timestamp", String(signature.timestamp));
    payload.append("folder", signature.folder);
    payload.append("signature", signature.signature);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", `https://api.cloudinary.com/v1_1/${signature.cloudName}/image/upload`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onFileProgress) {
        onFileProgress(event.loaded / event.total);
      }
    };
    xhr.onload = () => {
      let data = {};
      try { data = JSON.parse(xhr.responseText || "{}"); } catch {}
      if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
        resolve(data);
      } else {
        reject(new Error(data.error?.message || "Image upload failed."));
      }
    };
    xhr.onerror = () => reject(new Error("Network error while uploading image."));
    xhr.send(payload);
  });
}

export async function uploadFilesToMediaLibrary({ files, folder = "Other", onProgress }) {
  const { valid, errors } = validateMediaFiles(files);
  if (valid.length === 0) {
    throw new Error(errors[0] || "Choose valid JPG, PNG, WebP, or GIF images under 5 MB.");
  }

  const signature = await apiJson("/api/admin/upload-signature", { method: "POST" });
  const uploaded = [];
  for (let index = 0; index < valid.length; index += 1) {
    const file = valid[index];
    const cloudResult = await uploadSingleToCloudinary(file, signature, (fraction) => {
      if (onProgress) {
        const overall = Math.round(((index + fraction) / valid.length) * 100);
        onProgress(overall);
      }
    });
    const cleanName = file.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim() || "Uploaded image";
    const saved = await apiJson("/api/admin/media", {
      method: "POST",
      body: JSON.stringify({
        url: cloudResult.secure_url,
        publicId: cloudResult.public_id || "",
        name: cleanName,
        folder,
        size: cloudResult.bytes || file.size || 0,
        width: cloudResult.width || 0,
        height: cloudResult.height || 0,
        format: cloudResult.format || "",
      }),
    });
    uploaded.push(saved.item);
  }
  if (onProgress) onProgress(100);
  return { items: uploaded, warnings: errors };
}

export function MediaPickerModal({ open, multiple = false, defaultFolder = "", onClose, onSelect }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState(defaultFolder || "");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [selected, setSelected] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  async function load(nextPage = 1, append = false) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "24",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(folder ? { folder } : {}),
      });
      const data = await apiJson(`/api/admin/media?${params}`);
      setItems((prev) => (append ? [...prev, ...(data.items || [])] : (data.items || [])));
      setPage(nextPage);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    setSelected([]);
    load(1, false);
  }, [open, search, folder]);

  if (!open) return null;

  function togglePick(item) {
    if (!multiple) {
      onSelect([item.url], [item]);
      onClose();
      return;
    }
    setSelected((prev) => (
      prev.some((entry) => entry._id === item._id)
        ? prev.filter((entry) => entry._id !== item._id)
        : [...prev, item]
    ));
  }

  async function handleQuickUpload(fileList) {
    if (!fileList?.length) return;
    setUploading(true);
    setProgress(5);
    setError("");
    try {
      const { items: created, warnings } = await uploadFilesToMediaLibrary({
        files: fileList,
        folder: folder || defaultFolder || "Other",
        onProgress: setProgress,
      });
      if (warnings.length) setError(warnings.join(" "));
      if (created.length) {
        if (!multiple) {
          onSelect([created[0].url], [created[0]]);
          onClose();
          return;
        }
        setSelected((prev) => [...prev, ...created]);
        load(1, false);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  return (
    <div className="admin-modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="admin-modal admin-modal--wide admin-media-picker-modal" role="dialog" aria-modal="true" aria-label="Choose from Media library">
        <div className="admin-modal__heading">
          <div>
            <span className="admin-eyebrow">MEDIA LIBRARY</span>
            <h2>{multiple ? "Select images" : "Select an image"}</h2>
          </div>
          <button type="button" className="admin-icon-button" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="admin-toolbar" style={{ marginBottom: 12 }}>
          <label className="admin-search">
            <span>⌕</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, alt or tags…" />
          </label>
          <select aria-label="Filter folder" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="">All types</option>
            {MEDIA_FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <label className="admin-upload-button">
            {uploading ? `Uploading ${progress}%…` : "Upload new"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple={multiple}
              disabled={uploading}
              onChange={(e) => {
                handleQuickUpload(e.target.files);
                e.currentTarget.value = "";
              }}
            />
          </label>
        </div>

        {uploading && (
          <div className="admin-media-progress" aria-label="Upload progress">
            <div className="admin-media-progress__bar" style={{ width: `${progress}%` }} />
          </div>
        )}
        {error && <p className="admin-form-error" role="alert">{error}</p>}

        {loading && items.length === 0 ? (
          <div className="admin-loading"><span className="admin-spinner" /> Loading media…</div>
        ) : items.length === 0 ? (
          <div className="admin-empty-state">No media found. Upload images or sync from Cloudinary.</div>
        ) : (
          <div className="admin-media-picker-grid">
            {items.map((item) => {
              const isSelected = selected.some((entry) => entry._id === item._id);
              return (
                <button
                  key={item._id}
                  type="button"
                  className={`admin-media-card${isSelected ? " is-selected" : ""}`}
                  onClick={() => togglePick(item)}
                >
                  <span className="admin-media-card__thumb">
                    <img src={item.url} alt={item.alt || item.name} loading="lazy" />
                    {isSelected && <span className="admin-media-card__check" aria-hidden="true">✓</span>}
                  </span>
                  <span className="admin-media-card__meta">
                    <strong>{item.name}</strong>
                    <small>{formatBytes(item.size)} · {item.folder}</small>
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {hasMore && (
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button type="button" className="admin-button admin-button--secondary" disabled={loading} onClick={() => load(page + 1, true)}>
              {loading ? "Loading…" : "Load more"}
            </button>
          </div>
        )}

        <div className="admin-modal__actions">
          <button type="button" className="admin-button admin-button--secondary" onClick={onClose}>Cancel</button>
          {multiple && (
            <button
              type="button"
              className="admin-button admin-button--primary"
              disabled={selected.length === 0}
              onClick={() => {
                onSelect(selected.map((entry) => entry.url), selected);
                onClose();
              }}
            >
              Use {selected.length || ""} selected
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function MediaPage({ notify }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [folder, setFolder] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [uploadFolder, setUploadFolder] = useState("Products");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [activeId, setActiveId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [whereUsed, setWhereUsed] = useState([]);
  const [editForm, setEditForm] = useState({ name: "", alt: "", tags: "", folder: "Other" });
  const [savingDetail, setSavingDetail] = useState(false);
  const [deleteWarning, setDeleteWarning] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const fileInputRef = useRef(null);

  async function load(nextPage = 1, append = false) {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: "24",
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(folder ? { folder } : {}),
        ...(dateFilter ? { date: dateFilter } : {}),
      });
      const data = await apiJson(`/api/admin/media?${params}`);
      setItems((prev) => (append ? [...prev, ...(data.items || [])] : (data.items || [])));
      setTotal(Number(data.total) || 0);
      setPage(nextPage);
      setHasMore(Boolean(data.hasMore));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load(1, false);
  }, [search, folder, dateFilter]);

  async function openDetail(item) {
    setActiveId(item._id);
    setDetail(item);
    setWhereUsed([]);
    setEditForm({
      name: item.name || "",
      alt: item.alt || "",
      tags: Array.isArray(item.tags) ? item.tags.join(", ") : "",
      folder: item.folder || "Other",
    });
    setDetailLoading(true);
    try {
      const data = await apiJson(`/api/admin/media/${item._id}`);
      setDetail(data.item);
      setWhereUsed(Array.isArray(data.whereUsed) ? data.whereUsed : []);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleFiles(fileList) {
    if (!fileList?.length) return;
    setUploading(true);
    setProgress(5);
    setError("");
    try {
      const { items: created, warnings } = await uploadFilesToMediaLibrary({
        files: fileList,
        folder: uploadFolder,
        onProgress: setProgress,
      });
      if (warnings.length) setError(warnings.join(" "));
      if (created.length) {
        notify(`Uploaded ${created.length} image${created.length > 1 ? "s" : ""}.`, "success");
        load(1, false);
      }
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  async function syncFromCloudinary() {
    setSyncing(true);
    setError("");
    try {
      const result = await apiJson("/api/admin/media/sync", { method: "POST" });
      notify(`Synced Cloudinary: ${result.imported} imported, ${result.skipped} skipped.`, "success");
      load(1, false);
    } catch (err) {
      setError(err.message);
      notify(err.message, "error");
    } finally {
      setSyncing(false);
    }
  }

  async function saveMetadata(event) {
    event.preventDefault();
    if (!detail) return;
    setSavingDetail(true);
    try {
      const result = await apiJson(`/api/admin/media/${detail._id}`, {
        method: "PATCH",
        body: JSON.stringify(editForm),
      });
      setDetail(result.item);
      setItems((prev) => prev.map((entry) => (entry._id === result.item._id ? result.item : entry)));
      notify("Media details updated.", "success");
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setSavingDetail(false);
    }
  }

  async function copyLink(url) {
    try {
      await navigator.clipboard.writeText(url);
      notify("Image URL copied.", "success");
    } catch {
      notify("Could not copy URL automatically.", "error");
    }
  }

  async function requestDelete(force = false) {
    if (!detail) return;
    setDeleting(true);
    try {
      const result = await apiJson(`/api/admin/media/${detail._id}${force ? "?force=true" : ""}`, {
        method: "DELETE",
      });
      if (result.requiresConfirm) {
        setDeleteWarning({ usageCount: result.usageCount, whereUsed: result.whereUsed || [] });
        return;
      }
      setDeleteWarning(null);
      setActiveId(null);
      setDetail(null);
      notify("Image deleted from Media library and Cloudinary.", "success");
      load(1, false);
    } catch (err) {
      notify(err.message, "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="admin-section-heading">
        <div>
          <span className="admin-eyebrow">MEDIA ASSETS</span>
          <h2>Media library</h2>
          <p>Upload, organize, and reuse product, category, project, and blog images.</p>
        </div>
        <button type="button" className="admin-button admin-button--secondary" disabled={syncing} onClick={syncFromCloudinary}>
          {syncing ? "Syncing…" : "Sync from Cloudinary"}
        </button>
      </div>

      <section
        className={`admin-panel admin-media-dropzone${dragActive ? " is-drag-active" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          handleFiles(e.dataTransfer?.files);
        }}
      >
        <div className="admin-media-dropzone__body">
          <div>
            <strong>Drag &amp; drop images here</strong>
            <p>JPG, PNG, WebP, GIF · max 5 MB per file</p>
          </div>
          <div className="admin-media-dropzone__controls">
            <select aria-label="Upload folder" value={uploadFolder} onChange={(e) => setUploadFolder(e.target.value)}>
              {MEDIA_FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
            </select>
            <button type="button" className="admin-button admin-button--primary" disabled={uploading} onClick={() => fileInputRef.current?.click()}>
              {uploading ? `Uploading ${progress}%…` : "Choose files"}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              multiple
              hidden
              onChange={(e) => {
                handleFiles(e.target.files);
                e.currentTarget.value = "";
              }}
            />
          </div>
        </div>
        {uploading && (
          <div className="admin-media-progress" aria-label="Upload progress">
            <div className="admin-media-progress__bar" style={{ width: `${progress}%` }} />
          </div>
        )}
      </section>

      <section className="admin-panel" style={{ marginTop: 18 }}>
        <div className="admin-toolbar">
          <label className="admin-search">
            <span>⌕</span>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, alt text, or tags…" />
          </label>
          <select aria-label="Filter by type" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="">All types</option>
            {MEDIA_FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <select aria-label="Filter by date" value={dateFilter} onChange={(e) => setDateFilter(e.target.value)}>
            <option value="">All dates</option>
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
          </select>
          <span className="admin-media-count">{total} image{total === 1 ? "" : "s"}</span>
        </div>

        {error && <p className="admin-notice admin-notice--error" role="alert">{error}</p>}

        <div className={`admin-media-workspace${detail ? " has-detail" : ""}`}>
          <div>
            {loading && items.length === 0 ? (
              <div className="admin-loading"><span className="admin-spinner" /> Loading media…</div>
            ) : items.length === 0 ? (
              <div className="admin-empty-state">No media items yet. Drag &amp; drop images above or sync from Cloudinary.</div>
            ) : (
              <div className="admin-media-grid">
                {items.map((item) => (
                  <button
                    key={item._id}
                    type="button"
                    className={`admin-media-card${activeId === item._id ? " is-selected" : ""}`}
                    onClick={() => openDetail(item)}
                  >
                    <span className="admin-media-card__thumb">
                      <img src={item.url} alt={item.alt || item.name} loading="lazy" />
                    </span>
                    <span className="admin-media-card__meta">
                      <strong>{item.name}</strong>
                      <small>{formatBytes(item.size)} · {formatDate(item.createdAt)}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}

            {hasMore && (
              <div style={{ textAlign: "center", marginTop: 18 }}>
                <button type="button" className="admin-button admin-button--secondary" disabled={loading} onClick={() => load(page + 1, true)}>
                  {loading ? "Loading…" : "Load more"}
                </button>
              </div>
            )}
          </div>

          {detail && (
            <aside className="admin-media-sidepanel" aria-label="Media details">
              <div className="admin-media-sidepanel__head">
                <h3>Image details</h3>
                <button type="button" className="admin-icon-button" onClick={() => { setDetail(null); setActiveId(null); }} aria-label="Close details">×</button>
              </div>
              <div className="admin-media-sidepanel__preview">
                <img src={detail.url} alt={detail.alt || detail.name} />
              </div>
              <div className="admin-media-sidepanel__stats">
                <span>{formatBytes(detail.size)}</span>
                {detail.width > 0 && detail.height > 0 && <span>{detail.width} × {detail.height}</span>}
                {detail.format && <span>{detail.format.toUpperCase()}</span>}
              </div>

              <div className="admin-media-sidepanel__url">
                <button type="button" className="admin-button admin-button--secondary" onClick={() => copyLink(detail.url)}>Copy link</button>
                <button type="button" className="admin-button admin-button--danger" disabled={deleting} onClick={() => requestDelete(false)}>
                  {deleting ? "Deleting…" : "Delete"}
                </button>
              </div>

              <form onSubmit={saveMetadata} className="admin-form-stack" style={{ marginTop: 14 }}>
                <label className="admin-field">Name<input value={editForm.name} onChange={(e) => setEditForm((f) => ({ ...f, name: e.target.value }))} /></label>
                <label className="admin-field">Alt text<input value={editForm.alt} onChange={(e) => setEditForm((f) => ({ ...f, alt: e.target.value }))} placeholder="Describe the image" /></label>
                <label className="admin-field">Tags<input value={editForm.tags} onChange={(e) => setEditForm((f) => ({ ...f, tags: e.target.value }))} placeholder="esp32, board, hero" /></label>
                <label className="admin-field">Type
                  <select value={editForm.folder} onChange={(e) => setEditForm((f) => ({ ...f, folder: e.target.value }))}>
                    {MEDIA_FOLDERS.map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
                <button type="submit" className="admin-button admin-button--primary" disabled={savingDetail}>
                  {savingDetail ? "Saving…" : "Save details"}
                </button>
              </form>

              <div className="admin-media-where-used">
                <h4>Where used</h4>
                {detailLoading ? (
                  <small>Checking references…</small>
                ) : whereUsed.length === 0 ? (
                  <small>Not used in any product, category, project, or article.</small>
                ) : (
                  <ul>
                    {whereUsed.map((ref, idx) => (
                      <li key={`${ref.kind}-${idx}`}>
                        <a href={ref.href}><span>{ref.kind}</span><strong>{ref.title}</strong></a>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </aside>
          )}
        </div>
      </section>

      {deleteWarning && (
        <div className="admin-modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setDeleteWarning(null)}>
          <div className="admin-modal" role="dialog" aria-modal="true" aria-label="Confirm image deletion">
            <div className="admin-modal__heading">
              <div><span className="admin-eyebrow">WARNING</span><h2>Image is in use</h2></div>
              <button type="button" className="admin-icon-button" onClick={() => setDeleteWarning(null)} aria-label="Close">×</button>
            </div>
            <p style={{ margin: "0 0 12px" }}>
              Ye image <strong>{deleteWarning.usageCount}</strong> jagah use ho rahi hai, delete karne par wahan se hat jayegi.
            </p>
            <ul className="admin-media-warning-list">
              {deleteWarning.whereUsed.slice(0, 6).map((ref, idx) => (
                <li key={`${ref.kind}-${idx}`}>{ref.kind}: <strong>{ref.title}</strong></li>
              ))}
            </ul>
            <div className="admin-modal__actions">
              <button type="button" className="admin-button admin-button--secondary" onClick={() => setDeleteWarning(null)}>Cancel</button>
              <button type="button" className="admin-button admin-button--danger" disabled={deleting} onClick={() => requestDelete(true)}>
                {deleting ? "Deleting…" : "Delete anyway"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
