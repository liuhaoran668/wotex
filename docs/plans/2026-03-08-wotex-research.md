# WoTeX 技术研究总结

> 基于 6 个并行研究代理的成果汇总，用于指导 MVP 实现。

> 本文档是 `design` 的技术细化，不单独定义产品边界。若与 `design` 的用户承诺冲突，以 `design` 为准；若与 `implementation` 的技术细节冲突，以本文档为准。

---

## 一、关键技术决策变更

基于研究结果，对原始实现计划做以下重要调整：

### 1. 编辑器内容序列化：JSON 替代 HTML

**变更**：章节内容使用 TipTap 的 `getJSON()` / `setContent(json)` 而非 HTML。

**理由**：
- JSON 是 ProseMirror 内部表示，无信息丢失
- 结构化 JSON 便于后端遍历生成 LaTeX
- 自定义 Node 的 attributes 自动参与序列化

```typescript
// 切换章节前保存
const json = editor.getJSON();
// 切换后恢复
editor.commands.setContent(savedJson);
```

### 2. Jinja2 分隔符：采用 `\VAR{}` / `\BLOCK{}` 风格

**变更**：从 `<< >>` 改为 `\VAR{}` / `\BLOCK{}` 分隔符。

**理由**：
- 这是 LaTeX + Jinja2 社区最流行的方案
- `%%` 作为 `line_statement_prefix`，未渲染的模板在 LaTeX 中也是合法注释
- 与 LaTeX 的 `{ }` `%` `#` 完全不冲突

```python
latex_env = jinja2.Environment(
    block_start_string='\\BLOCK{',
    block_end_string='}',
    variable_start_string='\\VAR{',
    variable_end_string='}',
    comment_start_string='\\#{',
    comment_end_string='}',
    line_statement_prefix='%%',
    line_comment_prefix='%#',
    trim_blocks=True,
    lstrip_blocks=True,
    autoescape=False,
)
```

### 3. PDF 预览：react-pdf 替代 iframe / 原始 PDF.js 直连方案

**变更**：使用 `react-pdf`（wojtekmaj）作为 PDF.js 的 React 封装实现，替代浏览器 iframe。

**理由**：
- 跨浏览器一致性（iframe 各浏览器 PDF 渲染器不同）
- 分页、缩放、下载完全可控
- 大文件用 Intersection Observer 懒加载

```bash
npm install react-pdf pdfjs-dist
```

### 4. 编译器：latexmk 封装替代手动多次 xelatex

**变更**：后端使用 `latexmk -pdfxe` 替代手动调用 xelatex 多次。

**理由**：
- latexmk 自动判断编译次数（目录、交叉引用、biber）
- 自动调用 biber 处理参考文献
- 减少编译逻辑代码量

```python
cmd = ['latexmk', '-pdfxe', '-interaction=nonstopmode', '-halt-on-error', main_tex]
```

### 5. LaTeX 文档类：使用 ctexbook

**变更**：从 `article` + `ctex` 宏包改为直接使用 `ctexbook` 文档类。

**理由**：
- 自动处理中文本地化（目录、摘要等标题）
- 支持 `\frontmatter` / `\mainmatter` / `\backmatter` 结构
- 章节用 `\include`（支持 `\includeonly` 加速编译）

### 6. 参考文献：BibLaTeX + biber

**变更**：明确使用 BibLaTeX + biber 后端。

**理由**：
- 原生 Unicode 支持
- `gb7714-2015` 样式直接支持国标
- 可扩展的条目类型

### 7. LLM 流式响应：FastAPI SSE

**变更**：AI 写作辅助增加流式输出（SSE），用户可实时看到 AI 逐字生成。

**理由**：
- FastAPI 0.135+ 原生支持 `EventSourceResponse`
- 显著提升用户体验（不用等待完整响应）

**边界约束**：
- 用户的 API URL、API Key、模型名称仍以本地存储为主
- 如果后端提供 LLM 调用接口，配置应作为单次请求或会话级透传，不在服务端做持久化保存

### 8. AI 建议 Diff：tiptap-diff-suggestions

**新增**：集成 `@buddhima_a/tiptap-diff-suggestions` 扩展，实现 AI 建议的接受/拒绝。

**效果**：
- AI 润色后显示 inline diff（旧文本删除线 + 新文本高亮）
- 用户可逐个接受或拒绝修改

---

## 二、新增依赖清单

### 前端新增

```bash
# PDF 预览
npm install react-pdf pdfjs-dist

# 数学公式支持（后续迭代）
npm install @aarkue/tiptap-math-extension

# AI Diff 建议
npm install @buddhima_a/tiptap-diff-suggestions
```

### 后端新增

```txt
# requirements.txt 更新
openai>=1.0.0        # AsyncOpenAI 客户端（替代 httpx 手动调用）
sse-starlette>=2.0   # SSE 支持（如 FastAPI < 0.135）
```

---

## 三、中文字体映射表（跨平台）

前端工具栏字体选择需对应正确的 CSS 和 LaTeX 字体声明：

| 中文名 | CSS font-family | LaTeX (ctex 命令) | Windows 字体 | macOS 字体 |
|--------|----------------|-------------------|-------------|-----------|
| 宋体 | `"SimSun", "STSong", "Songti SC", serif` | `\songti` | SimSun | Songti SC |
| 黑体 | `"SimHei", "STHeiti", "Heiti SC", sans-serif` | `\heiti` | SimHei | Heiti SC |
| 楷体 | `"KaiTi", "STKaiti", "Kaiti SC", serif` | `\kaishu` | KaiTi | Kaiti SC |
| 仿宋 | `"FangSong", "STFangsong", serif` | `\fangsong` | FangSong | STFangsong |
| TNR | `"Times New Roman", serif` | `\rmfamily` | Times New Roman | Times New Roman |

中文字号映射：

| 字号名 | pt 值 | LaTeX 命令 |
|--------|-------|-----------|
| 三号 | 16pt | `\zihao{3}` |
| 小三 | 15pt | `\zihao{-3}` |
| 四号 | 14pt | `\zihao{4}` |
| 小四 | 12pt | `\zihao{-4}` |
| 五号 | 10.5pt | `\zihao{5}` |

---

## 四、LaTeX 特殊字符转义（必须）

用户输入必须经过转义，否则编译会失败：

```python
def escape_latex(text: str) -> str:
    """转义 LaTeX 特殊字符，用户输入必须经过此处理"""
    if not text:
        return ''
    conv = {
        '\\': r'\textbackslash{}',
        '&':  r'\&',
        '%':  r'\%',
        '$':  r'\$',
        '#':  r'\#',
        '_':  r'\_',
        '{':  r'\{',
        '}':  r'\}',
        '~':  r'\textasciitilde{}',
        '^':  r'\textasciicircum{}',
    }
    for char, replacement in conv.items():
        text = text.replace(char, replacement)
    return text

# 注册为 Jinja2 filter
latex_env.filters['escape_latex'] = escape_latex
```

模板中：`\section{\VAR{title | escape_latex}}`

---

## 五、TipTap 自定义 Node 扩展示例

### 摘要块

```typescript
import { Node, mergeAttributes } from '@tiptap/core'

export const Abstract = Node.create({
  name: 'abstract',
  group: 'block',
  content: 'block+',
  addAttributes() {
    return {
      label: { default: '摘要' },
    }
  },
  parseHTML() {
    return [{ tag: 'div[data-abstract]' }]
  },
  renderHTML({ HTMLAttributes }) {
    return ['div', mergeAttributes(HTMLAttributes, {
      'data-abstract': '', class: 'academic-abstract',
    }), 0]
  },
  addCommands() {
    return {
      setAbstract: (attrs) => ({ commands }) => commands.wrapIn(this.name, attrs),
      toggleAbstract: () => ({ commands }) => commands.toggleWrap(this.name),
    }
  },
})
```

---

## 六、TipTap → LaTeX 序列化器架构

参考 `prosemirror-docx` 的 Serializer State 模式：

```typescript
class LatexSerializer {
  constructor(nodeSerializers, markSerializers) { ... }

  serialize(doc) {
    const state = new LatexSerializerState();
    this.renderNode(state, doc);
    return state.getOutput();
  }
}

// 节点序列化器
const nodeSerializers = {
  paragraph(state, node) {
    state.renderInline(node);
    state.write('\n\n');
  },
  heading(state, node) {
    const levels = ['section', 'subsection', 'subsubsection'];
    state.write(`\\${levels[node.attrs.level - 1]}{`);
    state.renderInline(node);
    state.write('}\n');
  },
  image(state, node) {
    state.write(`\\begin{figure}[htbp]\n\\centering\n`);
    state.write(`\\includegraphics[width=0.8\\textwidth]{${node.attrs.src}}\n`);
    if (node.attrs.alt) state.write(`\\caption{${node.attrs.alt}}\n`);
    state.write(`\\end{figure}\n`);
  },
};

// 标记序列化器
const markSerializers = {
  bold:      { open: '\\textbf{', close: '}' },
  italic:    { open: '\\textit{', close: '}' },
  underline: { open: '\\underline{', close: '}' },
};
```

**此架构的优势**：
- 直接遍历 TipTap 文档树，比 HTML → LaTeX 转换更精确
- 可在前端或后端执行
- 可扩展：新增节点类型只需添加对应的序列化器

---

## 七、LLM 流式响应实现

### 后端（FastAPI SSE）

```python
from fastapi.responses import StreamingResponse

@router.post("/api/llm/stream")
async def llm_stream(request: LlmChatRequest):
    async def generate():
        client = AsyncOpenAI(api_key=config.api_key, base_url=config.url)
        stream = await client.chat.completions.create(
            model=config.model_name,
            messages=[
                {"role": "system", "content": SYSTEM_PROMPTS[request.action]},
                {"role": "user", "content": request.text},
            ],
            stream=True,
        )
        async for chunk in stream:
            if chunk.choices[0].delta.content:
                yield f"data: {chunk.choices[0].delta.content}\n\n"
        yield "data: [DONE]\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
```

### 前端消费

```typescript
async function streamLlmChat(text: string, action: string, onToken: (token: string) => void) {
  const res = await fetch(`${API_BASE}/api/llm/stream`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, action }),
  });
  const reader = res.body!.getReader();
  const decoder = new TextDecoder();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const lines = decoder.decode(value).split('\n');
    for (const line of lines) {
      if (line.startsWith('data: ') && line !== 'data: [DONE]') {
        onToken(line.slice(6));
      }
    }
  }
}
```

---

## 八、学术写作 Prompt 模板

```python
SYSTEM_PROMPTS = {
    "polish": (
        "你是一位资深中文学术编辑。你的任务：\n"
        "1. 改进语法、清晰度、简洁性和学术风格\n"
        "2. 保持作者的原始含义和论证逻辑\n"
        "3. 只返回润色后的文本，不包含解释\n"
        "4. 如果原文已经写得很好，原样返回"
    ),
    "continue": (
        "你是一个学术论文写作助手。请根据以下文本的上下文和风格，"
        "续写一段内容。保持术语一致性和论证逻辑连贯。只返回续写的文本。"
    ),
    "summarize": (
        "你是一个学术论文摘要生成助手。请为以下文本生成一段简洁的摘要，"
        "突出核心观点和关键发现。只返回摘要文本。"
    ),
    "translate": (
        "你是一位科学翻译专家。如果以下文本是中文，请翻译为学术英文；"
        "如果是英文，请翻译为学术中文。使用领域标准术语，确保自然的目标语言表达。"
        "只返回翻译结果。"
    ),
}
```

---

## 九、值得借鉴的开源项目

| 项目 | 借鉴点 | 链接 |
|------|--------|------|
| **Fidus Writer** | ProseMirror → LaTeX 序列化的最成熟实现 | github.com/fiduswriter/fiduswriter |
| **prosemirror-docx** | LatexSerializer 架构模式的直接参考 | github.com/curvenote/prosemirror-docx |
| **OpenWriter** | TipTap 3 + AI Diff + 键盘驱动 Review | github.com/travsteward/openwriter |
| **SwiftLaTeX** | 浏览器端 Wasm 编译（未来可考虑） | github.com/SwiftLaTeX/SwiftLaTeX |
| **TeXlyre** | Local-first + Yjs + WebRTC 协作 | github.com/TeXlyre/texlyre |
| **tiptap-diff-suggestions** | AI 建议接受/拒绝的 diff 扩展 | npm: @buddhima_a/tiptap-diff-suggestions |
| **@aarkue/tiptap-math-extension** | TipTap 数学公式 KaTeX 集成 | npm: @aarkue/tiptap-math-extension |
| **academic_prompts** | 学术润色 Prompt 集合 | github.com/Kiteflyingee/academic_prompts |

---

## 十、编译错误友好化

```python
ERROR_PATTERNS = {
    r'! LaTeX Error: File `(.+)\' not found':
        '缺少文件：{}。请确认文件路径正确或安装对应的 LaTeX 宏包。',
    r'! Font .+ not found':
        '字体未找到。请检查字体是否已安装，或改用 fontset=fandol。',
    r'! Undefined control sequence':
        '未定义的命令。可能缺少 \\usepackage 或命令拼写有误。',
    r'! Missing \$ inserted':
        '数学模式错误。文本中可能包含未转义的 $、_ 或 ^ 字符。',
}

def humanize_error(error_line: str) -> str:
    for pattern, message in ERROR_PATTERNS.items():
        match = re.search(pattern, error_line)
        if match:
            return message.format(*match.groups()) if match.groups() else message
    return f'编译错误：{error_line}'
```

---

## 十一、未来演进方向

1. **SwiftLaTeX Wasm** — 浏览器端编译，零服务器成本，离线可用（v0.x 考虑）
2. **LatexSerializer 前端化** — 将序列化器移到前端，减少网络传输
3. **MathLive 集成** — 可视化数学公式编辑（hover 预览 + 符号键盘）
4. **Yjs + WebRTC** — P2P 实时协作（参考 TeXlyre）
5. **Pandoc 集成** — 利用 Pandoc 实现更多导出格式（DOCX、HTML 等）
