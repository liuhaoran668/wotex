import type { Document, LlmConfig } from "../types/document";

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:8000";

// --- helpers ---

async function handleResponse<T>(res: Response, fallbackMsg: string): Promise<T> {
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: fallbackMsg }));
    throw new Error(err.detail || fallbackMsg);
  }
  return res.json() as Promise<T>;
}

function getLlmConfig(): LlmConfig {
  const raw = localStorage.getItem("llm_config");
  if (!raw) throw new Error("LLM 配置未设置，请先在设置面板中配置");
  return JSON.parse(raw) as LlmConfig;
}

// --- compile ---

export async function compileDocument(
  doc: Document,
): Promise<{ pdf_url: string; project_id: string }> {
  const res = await fetch(`${API_BASE}/api/compile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(doc),
  });
  return handleResponse(res, "编译失败");
}

export function getPreviewUrl(projectId: string): string {
  return `${API_BASE}/api/preview/${projectId}`;
}

// --- template ---

export async function uploadTemplate(
  file: File,
): Promise<{ template_id: string; chapters_structure: string[] }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/api/template/upload`, {
    method: "POST",
    body: formData,
  });
  return handleResponse(res, "上传失败");
}

export async function listTemplates(): Promise<{
  templates: { template_id: string; name: string }[];
}> {
  const res = await fetch(`${API_BASE}/api/template/list`);
  return handleResponse(res, "获取模板列表失败");
}

// --- llm ---

type LlmAction = "polish" | "continue" | "summarize" | "translate";

/**
 * FastAPI 接收两个 Body 参数 (request + config)，
 * 序列化为 { "request": {...}, "config": {...} }
 */
function buildLlmBody(text: string, action: LlmAction) {
  const config = getLlmConfig();
  return JSON.stringify({
    request: { text, action },
    config: {
      url: config.url,
      api_key: config.apiKey,
      model_name: config.modelName,
    },
  });
}

export async function llmChat(text: string, action: LlmAction): Promise<string> {
  const res = await fetch(`${API_BASE}/api/llm/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: buildLlmBody(text, action),
  });
  const data = await handleResponse<{ result: string }>(res, "AI 调用失败");
  return data.result;
}

export async function llmStream(
  text: string,
  action: LlmAction,
  onToken: (token: string) => void,
): Promise<void> {
  const res = await fetch(`${API_BASE}/api/llm/stream`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: buildLlmBody(text, action),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "AI 流式调用失败" }));
    throw new Error(err.detail || "AI 流式调用失败");
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error("浏览器不支持流式读取");

  const decoder = new TextDecoder();
  let buffer = "";

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    // keep incomplete last line in buffer
    buffer = lines.pop() ?? "";

    for (const line of lines) {
      if (!line.startsWith("data: ")) continue;
      const payload = line.slice(6);
      if (payload === "[DONE]") return;
      if (payload.startsWith("[ERROR]")) throw new Error(payload.slice(8));
      onToken(payload);
    }
  }
}

export async function llmTestConnection(): Promise<{ status: string; message: string }> {
  const config = getLlmConfig();
  const res = await fetch(`${API_BASE}/api/llm/test`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url: config.url,
      api_key: config.apiKey,
      model_name: config.modelName,
    }),
  });
  return handleResponse(res, "连接测试失败");
}
