import { useState, useEffect, useCallback } from "react";
import { uploadTemplate, listTemplates } from "../../api";

interface TemplateManagerProps {
  currentTemplateId: string;
  onSelectTemplate: (id: string) => void;
  onClose: () => void;
}

export default function TemplateManager({
  currentTemplateId,
  onSelectTemplate,
  onClose,
}: TemplateManagerProps) {
  const [templates, setTemplates] = useState<
    { template_id: string; name: string }[]
  >([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  const loadTemplates = useCallback(async () => {
    try {
      const data = await listTemplates();
      setTemplates(data.templates);
    } catch {
      setMessage("加载模板列表失败");
    }
  }, []);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setMessage("");
    try {
      const result = await uploadTemplate(file);
      setMessage(`模板上传成功: ${result.template_id}`);
      onSelectTemplate(result.template_id);
      await loadTemplates();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "上传失败");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="template-manager-overlay" onClick={onClose}>
      <div
        className="template-manager-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <h3>模板管理</h3>
        <div className="template-list">
          {templates.map((t) => (
            <div
              key={t.template_id}
              className={`template-item ${t.template_id === currentTemplateId ? "active" : ""}`}
              onClick={() => onSelectTemplate(t.template_id)}
            >
              {t.name}
              {t.template_id === currentTemplateId && <span> (当前)</span>}
            </div>
          ))}
          {templates.length === 0 && (
            <div className="template-empty">暂无模板，请上传</div>
          )}
        </div>
        <div className="template-upload">
          <label className="upload-label">
            {uploading ? "上传中..." : "上传 LaTeX 模板 (.zip)"}
            <input
              type="file"
              accept=".zip"
              onChange={handleUpload}
              disabled={uploading}
              hidden
            />
          </label>
        </div>
        {message && <p className="template-message">{message}</p>}
        <button className="template-close-btn" onClick={onClose}>
          关闭
        </button>
      </div>
    </div>
  );
}
