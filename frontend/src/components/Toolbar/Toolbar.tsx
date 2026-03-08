import type { Editor } from "@tiptap/react";
import { BLOCK_TYPES, FONTS, FONT_SIZES, ALIGNMENTS } from "./constants";
import { useState } from "react";

interface ToolbarProps {
  editor: Editor | null;
  onCompile: () => void;
}

export default function Toolbar({ editor, onCompile }: ToolbarProps) {
  const [customFont, setCustomFont] = useState("");
  const [customSize, setCustomSize] = useState("");

  if (!editor) return null;

  const handleBlockType = (value: string) => {
    if (value === "paragraph") {
      editor.chain().focus().setParagraph().run();
    } else {
      const level = parseInt(value.replace("heading", "")) as 1 | 2 | 3;
      editor.chain().focus().toggleHeading({ level }).run();
    }
  };

  const handleFont = (value: string) => {
    if (value === "custom") {
      setCustomFont(" ");
      return;
    }
    editor.chain().focus().setFontFamily(value).run();
  };

  const handleFontSize = (value: string) => {
    if (value === "custom") {
      setCustomSize(" ");
      return;
    }
    editor.chain().focus().setFontSize(value).run();
  };

  const handleAlignment = (value: string) => {
    editor.chain().focus().setTextAlign(value).run();
  };

  const getCurrentBlockType = (): string => {
    if (editor.isActive("heading", { level: 1 })) return "heading1";
    if (editor.isActive("heading", { level: 2 })) return "heading2";
    if (editor.isActive("heading", { level: 3 })) return "heading3";
    return "paragraph";
  };

  return (
    <div className="toolbar">
      {/* Block type */}
      <select value={getCurrentBlockType()} onChange={(e) => handleBlockType(e.target.value)}>
        {BLOCK_TYPES.map((bt) => (
          <option key={bt.value} value={bt.value}>{bt.label}</option>
        ))}
      </select>

      <span className="toolbar-divider" />

      {/* Font family */}
      <select onChange={(e) => handleFont(e.target.value)} defaultValue="">
        <option value="" disabled>字体</option>
        {FONTS.map((f) => (
          <option key={f.value} value={f.value}>{f.label}</option>
        ))}
        <option value="custom">自定义...</option>
      </select>
      {customFont !== "" && (
        <input
          type="text"
          placeholder="输入字体名"
          value={customFont.trim()}
          onChange={(e) => setCustomFont(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && customFont.trim()) {
              editor.chain().focus().setFontFamily(customFont.trim()).run();
              setCustomFont("");
            }
          }}
          onBlur={() => setCustomFont("")}
        />
      )}

      <span className="toolbar-divider" />

      {/* Font size */}
      <select onChange={(e) => handleFontSize(e.target.value)} defaultValue="">
        <option value="" disabled>字号</option>
        {FONT_SIZES.map((fs) => (
          <option key={fs.value} value={fs.value}>{fs.label}</option>
        ))}
        <option value="custom">自定义...</option>
      </select>
      {customSize !== "" && (
        <input
          type="text"
          placeholder="如 11pt"
          value={customSize.trim()}
          onChange={(e) => setCustomSize(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && customSize.trim()) {
              editor.chain().focus().setFontSize(customSize.trim()).run();
              setCustomSize("");
            }
          }}
          onBlur={() => setCustomSize("")}
        />
      )}

      <span className="toolbar-divider" />

      {/* Bold / Italic / Underline */}
      <button
        onClick={() => editor.chain().focus().toggleBold().run()}
        className={editor.isActive("bold") ? "active" : ""}
        title="加粗"
      >B</button>
      <button
        onClick={() => editor.chain().focus().toggleItalic().run()}
        className={editor.isActive("italic") ? "active" : ""}
        title="斜体"
      >I</button>
      <button
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        className={editor.isActive("underline") ? "active" : ""}
        title="下划线"
      >U</button>

      <span className="toolbar-divider" />

      {/* Alignment */}
      <select onChange={(e) => handleAlignment(e.target.value)} defaultValue="left">
        {ALIGNMENTS.map((a) => (
          <option key={a.value} value={a.value}>{a.label}</option>
        ))}
      </select>

      <span className="toolbar-divider" />

      {/* Compile to PDF */}
      <button className="compile-btn" onClick={onCompile}>
        生成 PDF
      </button>
    </div>
  );
}
