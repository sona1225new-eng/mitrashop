"use client";

import { useEffect, useId, useRef, useState } from "react";
import hugerte from "hugerte/hugerte";
import "hugerte/themes/silver";
import "hugerte/icons/default";
import "hugerte/models/dom";
import "hugerte/plugins/lists";
import "hugerte/plugins/link";
import "hugerte/plugins/image";
import "hugerte/plugins/table";
import "hugerte/plugins/code";
import "hugerte/plugins/codesample";
import "hugerte/plugins/charmap";
import "hugerte/plugins/anchor";
import "hugerte/plugins/autolink";
import "hugerte/plugins/autoresize";
import "hugerte/plugins/autosave";
import "hugerte/plugins/fullscreen";
import "hugerte/plugins/preview";
import "hugerte/plugins/searchreplace";
import "hugerte/plugins/visualblocks";
import "hugerte/plugins/wordcount";
import "hugerte/plugins/media";
import { MediaPickerModal, uploadFilesToMediaLibrary } from "./AdminMediaPicker.jsx";
import { plainTextToHtml } from "../lib/articleContent.js";

const CONTENT_STYLE = `
  @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');
  body {
    font-family: "DM Sans", Arial, sans-serif;
    font-size: 15px;
    line-height: 1.65;
    color: #17112b;
    padding: 12px 14px;
  }
  a { color: #6526c7; text-decoration: underline; }
  h1, h2, h3, h4 { color: #260066; font-weight: 700; margin: 1.1em 0 0.45em; line-height: 1.25; }
  ul, ol { padding-left: 1.4em; margin: 0.7em 0; }
  blockquote {
    border-left: 3px solid #6526c7;
    background: #f8f5ff;
    margin: 1em 0;
    padding: 10px 14px;
    border-radius: 0 8px 8px 0;
    color: #392e4e;
  }
  pre, code {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 13px;
  }
  pre {
    background: #1b152a;
    color: #f4f1ff;
    padding: 12px 14px;
    border-radius: 10px;
    overflow-x: auto;
  }
  table {
    border-collapse: collapse;
    width: 100%;
    margin: 1em 0;
  }
  th, td {
    border: 1px solid #dfd7ee;
    padding: 8px 10px;
    text-align: left;
  }
  th { background: #f5f0ff; color: #260066; font-weight: 700; }
  img { max-width: 100%; height: auto; border-radius: 8px; }
`;

export default function RichTextEditor({
  value = "",
  onChange,
  height = 320,
  placeholder = "Write here…",
  autosaveId = "",
  mediaFolder = "Other",
}) {
  const reactId = useId().replace(/:/g, "");
  const editorId = `hugerte-${reactId}`;
  const textareaRef = useRef(null);
  const editorRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const lastHtmlRef = useRef(plainTextToHtml(value));
  const [pickerOpen, setPickerOpen] = useState(false);

  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    const target = textareaRef.current;
    if (!target) return undefined;

    const initialHtml = plainTextToHtml(value);
    lastHtmlRef.current = initialHtml;
    target.value = initialHtml;

    hugerte.init({
      target,
      license_key: "gpl",
      theme: "silver",
      skin: "oxide",
      skin_url: "/hugerte/skins/ui/oxide",
      icons: "default",
      content_css: "/hugerte/skins/ui/oxide/content.min.css",
      content_style: CONTENT_STYLE,
      height,
      min_height: Math.min(height, 220),
      max_height: 680,
      menubar: false,
      branding: false,
      promotion: false,
      placeholder,
      plugins: [
        "lists", "link", "image", "table", "code", "codesample", "charmap",
        "anchor", "autolink", "autoresize", "autosave", "fullscreen",
        "preview", "searchreplace", "visualblocks", "wordcount", "media",
      ],
      toolbar: "undo redo | blocks | bold italic underline | bullist numlist | link image mediapicker | table codesample code blockquote | removeformat fullscreen",
      codesample_languages: [
        { text: "Arduino / C++", value: "cpp" },
        { text: "Python", value: "python" },
        { text: "JavaScript", value: "javascript" },
        { text: "HTML", value: "markup" },
        { text: "CSS", value: "css" },
        { text: "JSON", value: "json" },
        { text: "Bash", value: "bash" },
      ],
      toolbar_mode: "wrap",
      autosave_prefix: `mitra-hugerte-${autosaveId || "draft"}-`,
      autosave_interval: "20s",
      autosave_retention: "30m",
      autosave_restore_when_empty: Boolean(autosaveId),
      autosave_ask_before_unload: false,
      automatic_uploads: true,
      images_upload_handler: async (blobInfo) => {
        const file = new File([blobInfo.blob()], blobInfo.filename() || "editor-image.png", {
          type: blobInfo.blob().type || "image/png",
        });
        const { items } = await uploadFilesToMediaLibrary({ files: [file], folder: mediaFolder });
        if (!items?.[0]?.url) throw new Error("Image upload failed.");
        return items[0].url;
      },
      setup: (editor) => {
        editor.ui.registry.addButton("mediapicker", {
          text: "Media",
          tooltip: "Choose from Media library",
          onAction: () => setPickerOpen(true),
        });
        editor.on("init", () => {
          if (cancelled) return;
          editorRef.current = editor;
          const startHtml = plainTextToHtml(value);
          if (startHtml && editor.getContent() !== startHtml) {
            editor.setContent(startHtml);
          }
        });
        editor.on("change input undo redo", () => {
          const next = editor.getContent();
          lastHtmlRef.current = next;
          onChangeRef.current?.(next);
        });
      },
    });

    return () => {
      cancelled = true;
      const instance = editorRef.current || hugerte.get(editorId);
      if (instance) {
        instance.destroy();
      }
      editorRef.current = null;
    };
  }, [autosaveId]);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor || editor.destroyed) return;
    const incoming = plainTextToHtml(value);
    if (incoming !== lastHtmlRef.current && incoming !== editor.getContent()) {
      lastHtmlRef.current = incoming;
      editor.setContent(incoming);
    }
  }, [value]);

  return (
    <div className="admin-hugerte-wrap">
      <textarea id={editorId} ref={textareaRef} defaultValue={plainTextToHtml(value)} />
      <MediaPickerModal
        open={pickerOpen}
        multiple={false}
        defaultFolder={mediaFolder}
        onClose={() => setPickerOpen(false)}
        onSelect={(urls, picked) => {
          const editor = editorRef.current;
          if (!editor || !urls?.[0]) return;
          const alt = String(picked?.[0]?.alt || picked?.[0]?.name || "").replace(/"/g, "&quot;");
          editor.insertContent(`<img src="${urls[0]}" alt="${alt}" />`);
          const next = editor.getContent();
          lastHtmlRef.current = next;
          onChangeRef.current?.(next);
        }}
      />
    </div>
  );
}
