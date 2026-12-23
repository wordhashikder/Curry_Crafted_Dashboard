"use client";

import { Markdown } from "@tiptap/markdown";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { normaliseLink } from "@/lib/rich-text";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";

/*
 * A visual (WYSIWYG) text editor for the dashboard: staff format text with buttons, never with Markdown or HTML.
 *
 * What is saved is plain Markdown, so everything already saved (for example "**wheat**" in Ingredients) opens correctly and the
 * website reads it with its own safe reader. The editor only offers what the website can draw: bold, italic, two heading sizes,
 * bullet and numbered lists, and links. Each field chooses which of those it needs.
 */

export type RichFeature = "bold" | "italic" | "h2" | "h3" | "bullet" | "ordered" | "link";
export const ALL_FEATURES: RichFeature[] = ["bold", "italic", "h2", "h3", "bullet", "ordered", "link"];

type Props = {
  id?: string;
  value: string;
  onChange: (markdown: string) => void;
  features?: RichFeature[];
  minHeight?: number;
  invalid?: boolean;
  placeholder?: string;
  maxLength?: number;
  label?: string;
};

export function RichTextEditor({ id, value, onChange, features = ALL_FEATURES, minHeight = 120, invalid, placeholder, maxLength, label }: Props) {
  const auto = useId();
  const baseId = id ?? auto;
  const has = (f: RichFeature) => features.includes(f);
  const [preview, setPreview] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [linkValue, setLinkValue] = useState("");
  const [linkError, setLinkError] = useState("");
  const [markdown, setMarkdown] = useState(value);
  const linkInput = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false, // Next.js renders on the server first
    extensions: [
      StarterKit.configure({
        heading: has("h2") || has("h3") ? { levels: [2, 3] } : false,
        bold: has("bold") ? {} : false,
        italic: has("italic") ? {} : false,
        bulletList: has("bullet") ? {} : false,
        orderedList: has("ordered") ? {} : false,
        listItem: has("bullet") || has("ordered") ? {} : false,
        link: has("link")
          ? { openOnClick: false, autolink: false, HTMLAttributes: { rel: "noopener noreferrer", target: "_blank" }, isAllowedUri: (u: string) => normaliseLink(u) !== null }
          : false,
        // Not offered on the website, so not offered here.
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        underline: false,
      }),
      Markdown.configure({ markedOptions: { breaks: true } }),
    ],
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: { id: `${baseId}`, class: "rte-content", role: "textbox", "aria-multiline": "true", "aria-label": label ?? "Text", "aria-invalid": invalid ? "true" : "false" },
    },
    onUpdate: ({ editor: e }) => {
      const md = e.getMarkdown().trim();
      setMarkdown(md);
      onChange(md);
    },
  });

  // Follow the value when the form is reset or another record is opened, without disturbing typing.
  useEffect(() => {
    if (!editor) return;
    if (value.trim() !== editor.getMarkdown().trim()) {
      editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
      setMarkdown(value);
    }
  }, [value, editor]);

  // Opening the link box is the person's own action, so moving the cursor into it is expected.
  useEffect(() => {
    if (linkOpen) linkInput.current?.focus();
  }, [linkOpen]);

  useEffect(() => {
    editor?.setEditable(!preview);
  }, [editor, preview]);

  if (!editor) return <div className="rte" style={{ minHeight: minHeight + 44 }} aria-busy="true" />;

  const btn = (key: string, text: ReactNode, title: string, active: boolean, run: () => void, show: boolean) =>
    show ? (
      <button key={key} type="button" className={`rte-btn${active ? " on" : ""}`} title={title} aria-label={title} aria-pressed={active} disabled={preview} onMouseDown={(e) => e.preventDefault()} onClick={run}>
        {text}
      </button>
    ) : null;

  const openLink = () => {
    const current = editor.getAttributes("link").href as string | undefined;
    setLinkValue(current ?? "");
    setLinkError("");
    setLinkOpen(true);
  };
  const applyLink = () => {
    const href = normaliseLink(linkValue);
    if (!href) {
      setLinkError("Enter a web address (https://…), an email address, or a page of this website such as /contact.");
      return;
    }
    const chain = editor.chain().focus().extendMarkRange("link");
    if (editor.state.selection.empty && !editor.isActive("link")) chain.insertContent({ type: "text", text: linkValue.trim(), marks: [{ type: "link", attrs: { href } }] }).run();
    else chain.setLink({ href }).run();
    setLinkOpen(false);
  };
  const removeLink = () => {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    setLinkOpen(false);
  };

  return (
    <div className={`rte${invalid ? " invalid" : ""}${preview ? " is-preview" : ""}`}>
      <div className="rte-bar" role="toolbar" aria-label="Text formatting">
        <div className="rte-tools">
          {btn("b", <strong>B</strong>, "Bold", editor.isActive("bold"), () => editor.chain().focus().toggleBold().run(), has("bold"))}
          {btn("i", <em style={{ fontFamily: "Georgia, serif" }}>I</em>, "Italic", editor.isActive("italic"), () => editor.chain().focus().toggleItalic().run(), has("italic"))}
          {(has("h2") || has("h3")) && <span className="rte-sep" aria-hidden="true" />}
          {btn("h2", "H2", "Large heading", editor.isActive("heading", { level: 2 }), () => editor.chain().focus().toggleHeading({ level: 2 }).run(), has("h2"))}
          {btn("h3", "H3", "Small heading", editor.isActive("heading", { level: 3 }), () => editor.chain().focus().toggleHeading({ level: 3 }).run(), has("h3"))}
          {(has("bullet") || has("ordered")) && <span className="rte-sep" aria-hidden="true" />}
          {btn("ul", "• List", "Bullet list", editor.isActive("bulletList"), () => editor.chain().focus().toggleBulletList().run(), has("bullet"))}
          {btn("ol", "1. List", "Numbered list", editor.isActive("orderedList"), () => editor.chain().focus().toggleOrderedList().run(), has("ordered"))}
          {has("link") && <span className="rte-sep" aria-hidden="true" />}
          {btn("a", "Link", "Add or edit a link", editor.isActive("link"), openLink, has("link"))}
        </div>
        <div className="rte-mode" role="group" aria-label="Editor view">
          <button type="button" className={!preview ? "on" : ""} aria-pressed={!preview} onClick={() => setPreview(false)}>
            Edit
          </button>
          <button type="button" className={preview ? "on" : ""} aria-pressed={preview} onClick={() => { setLinkOpen(false); setPreview(true); }}>
            Preview
          </button>
        </div>
      </div>

      {linkOpen && !preview && (
        <div className="rte-link">
          <input
            className="input"
            ref={linkInput}
            aria-label="Link address"
            placeholder="https://example.com or /contact"
            value={linkValue}
            onChange={(e) => { setLinkValue(e.target.value); setLinkError(""); }}
            onKeyDown={(e) => {
              if (e.key === "Enter") { e.preventDefault(); applyLink(); }
              if (e.key === "Escape") {
                e.stopPropagation(); // closes only the link box, never the form around it
                e.nativeEvent.stopImmediatePropagation();
                setLinkOpen(false);
              }
            }}
          />
          <button type="button" className="btn btn-primary" onClick={applyLink}>Apply</button>
          {editor.isActive("link") && <button type="button" className="btn btn-ghost" onClick={removeLink}>Remove link</button>}
          <button type="button" className="btn btn-ghost" onClick={() => setLinkOpen(false)}>Cancel</button>
          {linkError && <div className="field-error" role="alert" style={{ flexBasis: "100%" }}>{linkError}</div>}
        </div>
      )}

      <div className="rte-body" style={{ minHeight }} data-placeholder={placeholder}>
        {preview && <div className="rte-badge">Preview — how it reads on the website</div>}
        <EditorContent editor={editor} />
        {!preview && !markdown && placeholder && <div className="rte-placeholder" aria-hidden="true">{placeholder}</div>}
      </div>
      {maxLength ? (
        <div className={`rte-count${markdown.length > maxLength ? " over" : ""}`}>{markdown.length} / {maxLength}</div>
      ) : null}
    </div>
  );
}
