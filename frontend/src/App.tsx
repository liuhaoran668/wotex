import { useState, useEffect } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
// TipTap v3: TextStyle, FontFamily, FontSize are named exports from extension-text-style
import { TextStyle, FontFamily, FontSize } from "@tiptap/extension-text-style";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Toolbar } from "./components/Toolbar";
import { Sidebar } from "./components/Sidebar";
import { PdfPreview } from "./components/PdfPreview";
import { LlmConfig } from "./components/LlmConfig";
import { TemplateManager } from "./components/TemplateManager";
import AiFloatingMenu from "./components/Editor/FloatingMenu";
import { useDocument } from "./hooks/useDocument";
import { compileDocument, getPreviewUrl } from "./api";
import "./App.css";

function App() {
  const {
    templateId,
    setTemplateId,
    globalConfig,
    setGlobalConfig,
    chapters,
    activeChapterId,
    activeChapter,
    setActiveChapterId,
    addChapter,
    deleteChapter,
    renameChapter,
    updateChapterContent,
    getDocument,
  } = useDocument();

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [showLlmConfig, setShowLlmConfig] = useState(false);
  const [showTemplateManager, setShowTemplateManager] = useState(false);
  const [compiling, setCompiling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      FontFamily.configure({ types: ["textStyle"] }),
      FontSize,
      Image.configure({ inline: false, allowBase64: true }),
      Placeholder.configure({ placeholder: "开始书写论文内容..." }),
    ],
    content: activeChapter?.content || { type: "doc", content: [] },
    onUpdate: ({ editor: e }) => {
      updateChapterContent(activeChapterId, e.getJSON());
    },
  });

  // Sync editor content when switching chapters
  useEffect(() => {
    if (editor && activeChapter) {
      editor.commands.setContent(activeChapter.content);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeChapterId]);

  const handleCompile = async () => {
    // Save current editor content before compiling
    if (editor) {
      updateChapterContent(activeChapterId, editor.getJSON());
    }
    setCompiling(true);
    setError(null);
    try {
      const doc = getDocument();
      const result = await compileDocument(doc);
      setPdfUrl(getPreviewUrl(result.project_id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "编译失败");
    } finally {
      setCompiling(false);
    }
  };

  const handleSelectChapter = (id: string) => {
    if (editor) {
      // Save current chapter content
      updateChapterContent(activeChapterId, editor.getJSON());
    }
    setActiveChapterId(id);
  };

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <h1>WoTeX</h1>
        <div className="header-inputs">
          <input
            placeholder="论文标题"
            value={globalConfig.title}
            onChange={(e) =>
              setGlobalConfig({ ...globalConfig, title: e.target.value })
            }
          />
          <input
            placeholder="作者"
            value={globalConfig.author}
            onChange={(e) =>
              setGlobalConfig({ ...globalConfig, author: e.target.value })
            }
          />
          <input
            placeholder="学校"
            value={globalConfig.university}
            onChange={(e) =>
              setGlobalConfig({ ...globalConfig, university: e.target.value })
            }
          />
        </div>
        <button onClick={() => setShowTemplateManager(true)}>模板</button>
        <button onClick={() => setShowLlmConfig(true)}>AI 设置</button>
      </header>

      {/* Toolbar */}
      <Toolbar editor={editor} onCompile={handleCompile} />

      {/* Main body */}
      <div className="app-body">
        <Sidebar
          chapters={chapters}
          activeChapterId={activeChapterId}
          onSelectChapter={handleSelectChapter}
          onAddChapter={addChapter}
          onDeleteChapter={deleteChapter}
          onRenameChapter={renameChapter}
        />

        <main className="editor-main">
          {compiling && <div className="compiling-overlay">编译中...</div>}
          {error && (
            <div className="error-bar">
              {error}
              <button
                className="error-dismiss"
                onClick={() => setError(null)}
              >
                &times;
              </button>
            </div>
          )}
          {editor && <AiFloatingMenu editor={editor} />}
          <EditorContent editor={editor} />
        </main>
      </div>

      {/* PDF preview */}
      <PdfPreview pdfUrl={pdfUrl} onClose={() => setPdfUrl(null)} />

      {/* LLM config modal */}
      {showLlmConfig && <LlmConfig onClose={() => setShowLlmConfig(false)} />}

      {/* Template manager modal */}
      {showTemplateManager && (
        <TemplateManager
          currentTemplateId={templateId}
          onSelectTemplate={(id) => {
            setTemplateId(id);
            setShowTemplateManager(false);
          }}
          onClose={() => setShowTemplateManager(false)}
        />
      )}
    </div>
  );
}

export default App;
