import type { Chapter } from "../../types/document";

interface SidebarProps {
  chapters: Chapter[];
  activeChapterId: string;
  onSelectChapter: (id: string) => void;
  onAddChapter: () => void;
  onDeleteChapter: (id: string) => void;
  onRenameChapter: (id: string, newTitle: string) => void;
}

export default function Sidebar({
  chapters,
  activeChapterId,
  onSelectChapter,
  onAddChapter,
  onDeleteChapter,
  onRenameChapter,
}: SidebarProps) {
  return (
    <div className="sidebar">
      <div className="sidebar-header">
        <h3>章节导航</h3>
      </div>
      <ul className="chapter-list">
        {chapters.map((chapter, index) => (
          <li
            key={chapter.id}
            className={`chapter-item ${chapter.id === activeChapterId ? "active" : ""}`}
            onClick={() => onSelectChapter(chapter.id)}
          >
            <span className="chapter-title">
              {`第${index + 1}章 ${chapter.title}`}
            </span>
            <div className="chapter-actions">
              <button
                className="btn-icon"
                title="重命名"
                onClick={(e) => {
                  e.stopPropagation();
                  const newTitle = window.prompt("输入新标题", chapter.title);
                  if (newTitle) onRenameChapter(chapter.id, newTitle);
                }}
              >&#9998;</button>
              <button
                className="btn-icon btn-danger"
                title="删除"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(`确定删除「${chapter.title}」?`)) {
                    onDeleteChapter(chapter.id);
                  }
                }}
              >&times;</button>
            </div>
          </li>
        ))}
      </ul>
      <button className="add-chapter-btn" onClick={onAddChapter}>
        + 添加章节
      </button>
    </div>
  );
}
