import { useState, useCallback } from "react";
import type {
  Chapter,
  GlobalConfig,
  Document,
  DocumentContent,
} from "../types/document";

let chapterCounter = 0;

function createChapter(title: string): Chapter {
  chapterCounter++;
  return {
    id: `chap${String(chapterCounter).padStart(2, "0")}`,
    title,
    content: { type: "doc", content: [] },
  };
}

export function useDocument() {
  const [templateId, setTemplateId] = useState("default");
  const [globalConfig, setGlobalConfig] = useState<GlobalConfig>({
    title: "",
    author: "",
    university: "",
  });
  const [chapters, setChapters] = useState<Chapter[]>(() => {
    const initial = createChapter("绪论");
    return [initial];
  });
  const [activeChapterId, setActiveChapterId] = useState(() => {
    return `chap${String(chapterCounter).padStart(2, "0")}`;
  });

  const activeChapter = chapters.find((c) => c.id === activeChapterId);

  const addChapter = useCallback(() => {
    const title = window.prompt("输入章节标题", `第${chapters.length + 1}章`);
    if (!title) return;
    const newChapter = createChapter(title);
    setChapters((prev) => [...prev, newChapter]);
    setActiveChapterId(newChapter.id);
  }, [chapters.length]);

  const deleteChapter = useCallback(
    (id: string) => {
      if (chapters.length <= 1) return;
      setChapters((prev) => prev.filter((c) => c.id !== id));
      setActiveChapterId((prevActive) =>
        prevActive === id ? chapters[0]?.id ?? "" : prevActive,
      );
    },
    [chapters],
  );

  const renameChapter = useCallback((id: string, newTitle: string) => {
    setChapters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c)),
    );
  }, []);

  const updateChapterContent = useCallback(
    (id: string, content: DocumentContent) => {
      setChapters((prev) =>
        prev.map((c) => (c.id === id ? { ...c, content } : c)),
      );
    },
    [],
  );

  const getDocument = useCallback((): Document => {
    return {
      template_id: templateId,
      global_config: globalConfig,
      chapters,
    };
  }, [templateId, globalConfig, chapters]);

  return {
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
  };
}
