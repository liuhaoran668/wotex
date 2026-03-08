import { useState, useEffect, useRef, useCallback } from "react";
import type { Editor } from "@tiptap/react";
import { llmChat } from "../../api";

interface AiFloatingMenuProps {
  editor: Editor;
}

type Action = "polish" | "continue" | "summarize" | "translate";

const ACTIONS: { label: string; value: Action }[] = [
  { label: "润色", value: "polish" },
  { label: "续写", value: "continue" },
  { label: "缩写", value: "summarize" },
  { label: "翻译", value: "translate" },
];

export default function AiFloatingMenu({ editor }: AiFloatingMenuProps) {
  const [loading, setLoading] = useState(false);
  const [visible, setVisible] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = useCallback(() => {
    const { from, to } = editor.state.selection;
    const hasSelection = from !== to;

    if (!hasSelection) {
      setVisible(false);
      return;
    }

    // Get selection coordinates from the editor view
    const coords = editor.view.coordsAtPos(from);
    const editorEl = editor.view.dom.closest(".editor-main");
    if (!editorEl) {
      setVisible(false);
      return;
    }

    const editorRect = editorEl.getBoundingClientRect();
    setPosition({
      top: coords.top - editorRect.top - 40,
      left: coords.left - editorRect.left,
    });
    setVisible(true);
  }, [editor]);

  useEffect(() => {
    const handler = () => updatePosition();
    const blurHandler = () => setVisible(false);
    editor.on("selectionUpdate", handler);
    editor.on("blur", blurHandler);
    return () => {
      editor.off("selectionUpdate", handler);
      editor.off("blur", blurHandler);
    };
  }, [editor, updatePosition]);

  const handleAction = async (action: Action) => {
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    if (!selectedText.trim()) return;

    setLoading(true);
    try {
      const result = await llmChat(selectedText, action);
      if (action === "continue") {
        // Append after selected text
        editor.chain().focus().setTextSelection(to).insertContent(result).run();
      } else {
        // Replace selected text
        editor
          .chain()
          .focus()
          .deleteSelection()
          .insertContent(result)
          .run();
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "AI 调用失败");
    } finally {
      setLoading(false);
    }
  };

  if (!visible && !loading) return null;

  return (
    <div
      ref={menuRef}
      className="ai-floating-menu"
      style={{
        position: "absolute",
        top: position.top,
        left: position.left,
        zIndex: 50,
      }}
    >
      {loading ? (
        <span className="ai-loading">AI 处理中...</span>
      ) : (
        ACTIONS.map((a) => (
          <button key={a.value} onClick={() => handleAction(a.value)}>
            {a.label}
          </button>
        ))
      )}
    </div>
  );
}
