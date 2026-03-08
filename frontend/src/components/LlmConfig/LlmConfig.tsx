import { useState, useEffect } from "react";
import type { LlmConfig as LlmConfigType } from "../../types/document";
import { llmTestConnection } from "../../api";
import "./LlmConfig.css";

const STORAGE_KEY = "llm_config";

interface LlmConfigProps {
  onClose: () => void;
}

export default function LlmConfig({ onClose }: LlmConfigProps) {
  const [config, setConfig] = useState<LlmConfigType>({
    url: "",
    apiKey: "",
    modelName: "",
  });
  const [testStatus, setTestStatus] = useState<
    { type: "idle" } | { type: "loading" } | { type: "success"; message: string } | { type: "error"; message: string }
  >({ type: "idle" });

  useEffect(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setConfig(JSON.parse(saved));
      } catch {
        // Corrupted data, ignore
      }
    }
  }, []);

  const saveConfig = () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  };

  const handleSave = () => {
    saveConfig();
    setTestStatus({ type: "success", message: "配置已保存" });
  };

  const handleTest = async () => {
    setTestStatus({ type: "loading" });
    saveConfig();
    try {
      const data = await llmTestConnection();
      if (data.status === "ok") {
        setTestStatus({ type: "success", message: "连接成功" });
      } else {
        setTestStatus({ type: "error", message: `连接失败: ${(data as Record<string, string>).message ?? ""}` });
      }
    } catch (e) {
      setTestStatus({ type: "error", message: `测试出错: ${e}` });
    }
  };

  const updateField = (field: keyof LlmConfigType, value: string) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="llm-config-overlay" onClick={onClose}>
      <div className="llm-config-panel" onClick={(e) => e.stopPropagation()}>
        <h3>大模型配置</h3>

        <div className="llm-form-group">
          <label htmlFor="llm-url">API URL</label>
          <input
            id="llm-url"
            type="text"
            placeholder="https://api.deepseek.com"
            value={config.url}
            onChange={(e) => updateField("url", e.target.value)}
          />
        </div>

        <div className="llm-form-group">
          <label htmlFor="llm-key">API Key</label>
          <input
            id="llm-key"
            type="password"
            placeholder="sk-..."
            value={config.apiKey}
            onChange={(e) => updateField("apiKey", e.target.value)}
          />
        </div>

        <div className="llm-form-group">
          <label htmlFor="llm-model">模型名称</label>
          <input
            id="llm-model"
            type="text"
            placeholder="deepseek-chat"
            value={config.modelName}
            onChange={(e) => updateField("modelName", e.target.value)}
          />
        </div>

        <div className="llm-form-actions">
          <button onClick={handleTest} disabled={testStatus.type === "loading"}>
            {testStatus.type === "loading" ? "测试中..." : "测试连接"}
          </button>
          <button onClick={handleSave}>保存</button>
          <button onClick={onClose}>关闭</button>
        </div>

        {testStatus.type === "success" && (
          <p className="llm-test-status llm-test-success">{testStatus.message}</p>
        )}
        {testStatus.type === "error" && (
          <p className="llm-test-status llm-test-error">{testStatus.message}</p>
        )}
      </div>
    </div>
  );
}
