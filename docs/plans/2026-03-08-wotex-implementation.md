# WoTeX MVP 实现计划

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** 实现一个类 Word 的 Web 论文编辑器，用户通过工具栏设置格式后书写内容，后端透明转换为 LaTeX 并编译 PDF。

**Architecture:** React + TipTap 前端编辑器通过 REST API 与 Python FastAPI 后端通信。后端接收文档 JSON 结构（TipTap getJSON），使用 Jinja2（`\VAR{}`/`\BLOCK{}` 分隔符）渲染 LaTeX 模板，调用 latexmk + XeLaTeX 编译生成 PDF。大模型集成走 OpenAI 兼容协议 + SSE 流式输出。

**Tech Stack:** React 18 + TypeScript + TipTap 2 + Vite + react-pdf | Python 3.11+ + FastAPI + Jinja2 + openai + latexmk/XeLaTeX | ctexbook

**Design Doc:** `docs/plans/2026-03-08-wotex-design.md`
**Research Doc:** `docs/plans/2026-03-08-wotex-research.md`

### 基于研究的关键技术决策

1. **编辑器序列化**：使用 `getJSON()` / `setContent(json)` 替代 HTML，结构化数据更利于后端处理
2. **Jinja2 分隔符**：采用 `\VAR{}` / `\BLOCK{}` 风格，LaTeX 社区最流行方案
3. **PDF 预览**：使用 `react-pdf`（wojtekmaj）替代 iframe，支持分页/缩放/下载
4. **编译器封装**：使用 `latexmk -pdfxe` 替代手动多次 xelatex，自动处理目录/引用/biber
5. **LaTeX 文档类**：使用 `ctexbook`，自动处理中文本地化
6. **参考文献**：BibLaTeX + biber 后端，支持 `gb7714-2015` 国标
7. **LLM 流式**：FastAPI SSE + `openai.AsyncOpenAI` 流式输出
8. **AI Diff**：集成 `@buddhima_a/tiptap-diff-suggestions` 实现建议接受/拒绝
9. **特殊字符**：`escape_latex` 过滤器处理用户输入中的 LaTeX 特殊字符
10. **中文字体**：跨平台 fallback 链（SimSun/STSong/Songti SC）+ ctex fontset 自动检测

---

## Task 1: 后端项目脚手架

**Files:**
- Create: `backend/app/__init__.py`
- Create: `backend/app/main.py`
- Create: `backend/app/api/__init__.py`
- Create: `backend/app/services/__init__.py`
- Create: `backend/app/models/__init__.py`
- Create: `backend/requirements.txt`
- Create: `backend/.env.example`

**Step 1: 创建后端目录结构**

```bash
mkdir -p backend/app/{api,services,models}
touch backend/app/__init__.py backend/app/api/__init__.py backend/app/services/__init__.py backend/app/models/__init__.py
```

**Step 2: 编写 requirements.txt**

```txt
fastapi==0.115.6
uvicorn[standard]==0.34.0
python-multipart==0.0.20
jinja2==3.1.5
pydantic==2.10.4
openai>=1.0.0
python-dotenv==1.0.1
sse-starlette>=2.0
```

**Step 3: 编写 FastAPI 入口 main.py**

```python
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

app = FastAPI(title="WoTeX", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 确保输出目录存在
os.makedirs("output", exist_ok=True)
os.makedirs("templates", exist_ok=True)

# 挂载静态文件（PDF 输出）
app.mount("/output", StaticFiles(directory="output"), name="output")

@app.get("/api/health")
async def health():
    return {"status": "ok"}
```

**Step 4: 创建 .env.example**

```
LLM_API_URL=https://api.deepseek.com
LLM_API_KEY=sk-xxx
LLM_MODEL_NAME=deepseek-chat
```

**Step 5: 安装依赖并启动验证**

```bash
cd backend && pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
# 访问 http://localhost:8000/api/health 应返回 {"status": "ok"}
```

**Step 6: Commit**

```bash
git add backend/
git commit -m "feat: 初始化后端项目脚手架 (FastAPI)"
```

---

## Task 2: 前端项目脚手架

**Files:**
- Create: `frontend/` (Vite React TypeScript 项目)
- Create: `frontend/src/types/document.ts`

**Step 1: 创建 Vite React 项目**

```bash
cd frontend
npm create vite@latest . -- --template react-ts
npm install
```

**Step 2: 安装核心依赖**

```bash
npm install @tiptap/react @tiptap/starter-kit @tiptap/pm \
  @tiptap/extension-text-align @tiptap/extension-underline \
  @tiptap/extension-font-family @tiptap/extension-text-style \
  @tiptap/extension-font-size @tiptap/extension-image \
  @tiptap/extension-placeholder
npm install react-pdf pdfjs-dist
npm install @buddhima_a/tiptap-diff-suggestions
npm install -D @types/node
```

**Step 3: 定义核心 TypeScript 类型**

```typescript
// frontend/src/types/document.ts

export type BlockType = "heading1" | "heading2" | "heading3" | "paragraph" | "abstract" | "reference";

export interface TextBlock {
  type: BlockType;
  content: string;
  font: string;
  size: string;
}

export interface ImageBlock {
  type: "image";
  src: string;
  caption: string;
}

export type Block = TextBlock | ImageBlock;

export interface Chapter {
  id: string;
  title: string;
  blocks: Block[];
}

export interface GlobalConfig {
  title: string;
  author: string;
  university: string;
}

export interface Document {
  template_id: string;
  global_config: GlobalConfig;
  chapters: Chapter[];
}

export interface LlmConfig {
  url: string;
  apiKey: string;
  modelName: string;
}
```

**Step 4: 验证前端启动**

```bash
npm run dev
# 访问 http://localhost:5173 应看到 Vite 默认页面
```

**Step 5: Commit**

```bash
git add frontend/
git commit -m "feat: 初始化前端项目脚手架 (React + TipTap)"
```

---

## Task 3: 后端数据模型定义

**Files:**
- Create: `backend/app/models/document.py`
- Create: `backend/app/models/template.py`
- Create: `backend/app/models/llm.py`

**Step 1: 定义文档数据模型**

```python
# backend/app/models/document.py
from pydantic import BaseModel
from typing import Literal

BlockType = Literal["heading1", "heading2", "heading3", "paragraph", "abstract", "reference"]

class TextBlock(BaseModel):
    type: BlockType
    content: str
    font: str = "宋体"
    size: str = "小四"

class ImageBlock(BaseModel):
    type: Literal["image"]
    src: str
    caption: str = ""

class Chapter(BaseModel):
    id: str
    title: str
    blocks: list[TextBlock | ImageBlock]

class GlobalConfig(BaseModel):
    title: str = ""
    author: str = ""
    university: str = ""

class CompileRequest(BaseModel):
    template_id: str = "default"
    global_config: GlobalConfig
    chapters: list[Chapter]
```

**Step 2: 定义模板和 LLM 模型**

```python
# backend/app/models/template.py
from pydantic import BaseModel

class TemplateInfo(BaseModel):
    template_id: str
    name: str
    chapters_structure: list[str] = []

class TemplateGenerateRequest(BaseModel):
    format_text: str

class TemplateConfig(BaseModel):
    heading1_font: str = "黑体"
    heading1_size: str = "三号"
    heading2_font: str = "黑体"
    heading2_size: str = "小三"
    heading3_font: str = "黑体"
    heading3_size: str = "四号"
    body_font: str = "宋体"
    body_size: str = "小四"
    line_spacing: float = 1.5
    margin_top: str = "2.5cm"
    margin_bottom: str = "2.5cm"
    margin_left: str = "3cm"
    margin_right: str = "2.5cm"
```

```python
# backend/app/models/llm.py
from pydantic import BaseModel
from typing import Literal

class LlmConfigModel(BaseModel):
    url: str
    api_key: str
    model_name: str

class LlmChatRequest(BaseModel):
    text: str
    action: Literal["polish", "continue", "summarize", "translate"]

class LlmChatResponse(BaseModel):
    result: str
```

**Step 3: Commit**

```bash
git add backend/app/models/
git commit -m "feat: 定义后端 Pydantic 数据模型"
```

---

## Task 4: 默认论文模板

**Files:**
- Create: `templates/default/thesis.cls`
- Create: `templates/default/preamble.tex`
- Create: `templates/default/cover.tex`
- Create: `templates/default/abstract.tex`

**Step 1: 创建默认模板 cls 文件**

```latex
% templates/default/thesis.cls
\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{thesis}[2024/01/01 WoTeX Default Thesis Template]
\LoadClass[12pt,a4paper,UTF8]{ctexbook}

% 宏包
\RequirePackage{geometry}
\RequirePackage{graphicx}
\RequirePackage{setspace}
\RequirePackage{fancyhdr}
\RequirePackage{hyperref}
\RequirePackage{caption}
\RequirePackage[backend=biber,style=gb7714-2015]{biblatex}

% 页面设置
\geometry{top=2.5cm, bottom=2.5cm, left=3cm, right=2.5cm}

% 行距
\onehalfspacing

% 页眉页脚
\pagestyle{fancy}
\fancyhf{}
\fancyhead[C]{\small\leftmark}
\fancyfoot[C]{\thepage}

% 英文主字体
\setmainfont{Times New Roman}

% 中文字号命令快捷方式（ctex 已内置 \zihao）
% \songti \heiti \kaishu \fangsong 也已由 ctex 定义
```

**Step 2: 创建 preamble、cover、abstract 模板（Jinja2 格式）**

```latex
% templates/default/preamble.tex.j2
% 由 WoTeX 自动生成，请勿手动编辑
\addbibresource{references.bib}
\graphicspath{{figures/}}
```

```latex
% templates/default/cover.tex.j2
\begin{titlepage}
\begin{center}
\vspace*{2cm}
{\heiti\zihao{-0} {{ global_config.university }}}\\[2cm]
{\heiti\zihao{2} 毕业论文}\\[3cm]
{\heiti\zihao{2} {{ global_config.title }}}\\[2cm]
{\kaishu\zihao{3} {{ global_config.author }}}\\[1cm]
\end{center}
\end{titlepage}
```

```latex
% templates/default/abstract.tex.j2
{% if abstract_zh %}
\begin{center}
{\heiti\zihao{3} 摘\quad 要}
\end{center}
\vspace{1em}
{{ abstract_zh }}
{% endif %}

\newpage
```

**Step 3: 创建章节模板**

```latex
% templates/default/chapter.tex.j2
{% for block in chapter.blocks %}
{% if block.type == "heading2" %}
\subsection{ {{- block.content -}} }
{% elif block.type == "heading3" %}
\subsubsection{ {{- block.content -}} }
{% elif block.type == "paragraph" %}
{{ block.content }}

{% elif block.type == "image" %}
\begin{figure}[htbp]
\centering
\includegraphics[width=0.8\textwidth]{ {{- block.src -}} }
\caption{ {{- block.caption -}} }
\end{figure}
{% endif %}
{% endfor %}
```

**Step 4: 创建 main.tex 模板**

```latex
% templates/default/main.tex.j2
\documentclass{template/thesis}
\input{preamble}

\begin{document}
\input{cover}
\input{abstract}
\tableofcontents
\newpage

{% for chapter in chapters %}
\section{ {{- chapter.title -}} }
\input{chapters/{{ chapter.id }}}
{% endfor %}

\printbibliography
\end{document}
```

**Step 5: Commit**

```bash
git add templates/
git commit -m "feat: 添加默认毕业论文 LaTeX 模板"
```

---

## Task 5: LaTeX 生成服务

**Files:**
- Create: `backend/app/services/latex_generator.py`

**Step 1: 实现 LaTeX 文件生成器**

```python
# backend/app/services/latex_generator.py
import os
import shutil
from jinja2 import Environment, FileSystemLoader
from app.models.document import CompileRequest

TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "templates")
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "output")


def generate_latex_project(request: CompileRequest, project_id: str) -> str:
    """根据文档 JSON 生成完整的 LaTeX 项目目录，返回项目路径。"""
    template_dir = os.path.join(TEMPLATES_DIR, request.template_id)
    project_dir = os.path.join(OUTPUT_DIR, project_id)

    # 清理并创建输出目录
    if os.path.exists(project_dir):
        shutil.rmtree(project_dir)
    os.makedirs(project_dir)
    os.makedirs(os.path.join(project_dir, "chapters"))
    os.makedirs(os.path.join(project_dir, "figures"))
    os.makedirs(os.path.join(project_dir, "template"))

    # 复制模板 cls 文件
    cls_src = os.path.join(template_dir, "thesis.cls")
    if os.path.exists(cls_src):
        shutil.copy2(cls_src, os.path.join(project_dir, "template", "thesis.cls"))

    # Jinja2 环境（使用 \VAR{} / \BLOCK{} 分隔符，LaTeX 社区标准）
    env = Environment(
        loader=FileSystemLoader(template_dir),
        block_start_string="\\BLOCK{",
        block_end_string="}",
        variable_start_string="\\VAR{",
        variable_end_string="}",
        comment_start_string="\\#{",
        comment_end_string="}",
        line_statement_prefix="%%",
        line_comment_prefix="%#",
        trim_blocks=True,
        lstrip_blocks=True,
        autoescape=False,
    )

    # 注册 LaTeX 特殊字符转义 filter
    env.filters['escape_latex'] = _escape_latex

    context = {
        "global_config": request.global_config.model_dump(),
        "chapters": [ch.model_dump() for ch in request.chapters],
    }

    # 渲染 main.tex
    _render_template(env, "main.tex.j2", os.path.join(project_dir, "main.tex"), context)

    # 渲染 preamble.tex
    _render_template(env, "preamble.tex.j2", os.path.join(project_dir, "preamble.tex"), context)

    # 渲染 cover.tex
    _render_template(env, "cover.tex.j2", os.path.join(project_dir, "cover.tex"), context)

    # 渲染 abstract.tex
    _render_template(env, "abstract.tex.j2", os.path.join(project_dir, "abstract.tex"), context)

    # 渲染每个章节
    chapter_template = env.get_template("chapter.tex.j2")
    for chapter in request.chapters:
        chapter_content = chapter_template.render(chapter=chapter.model_dump())
        chapter_path = os.path.join(project_dir, "chapters", f"{chapter.id}.tex")
        with open(chapter_path, "w", encoding="utf-8") as f:
            f.write(chapter_content)

        # 创建章节图片目录
        os.makedirs(os.path.join(project_dir, "figures", chapter.id), exist_ok=True)

    # 创建空的 references.bib
    with open(os.path.join(project_dir, "references.bib"), "w", encoding="utf-8") as f:
        f.write("% WoTeX auto-generated bibliography file\n")

    return project_dir


def _render_template(env: Environment, template_name: str, output_path: str, context: dict):
    """渲染单个模板文件。"""
    try:
        template = env.get_template(template_name)
        content = template.render(**context)
        with open(output_path, "w", encoding="utf-8") as f:
            f.write(content)
    except Exception:
        pass  # 模板不存在则跳过
```

**注意：** Jinja2 使用 `\VAR{}` / `\BLOCK{}` 分隔符（LaTeX 社区标准方案），避免与 LaTeX 的 `{{ }}` 冲突。同时注册了 `escape_latex` filter 处理用户输入中的特殊字符。对应地，Task 4 中的 `.j2` 模板文件都需要使用 `\VAR{...}` 和 `\BLOCK{...}` 语法。

**Step 2: Commit**

```bash
git add backend/app/services/latex_generator.py
git commit -m "feat: 实现 LaTeX 项目文件生成服务"
```

---

## Task 6: XeLaTeX 编译服务

**Files:**
- Create: `backend/app/services/compiler.py`

**Step 1: 实现编译服务**

```python
# backend/app/services/compiler.py
import asyncio
import os
import re
import logging

logger = logging.getLogger(__name__)

# 常见 LaTeX 错误的中文友好提示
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
    """将 LaTeX 错误转换为用户友好的中文提示"""
    for pattern, message in ERROR_PATTERNS.items():
        match = re.search(pattern, error_line)
        if match:
            return message.format(*match.groups()) if match.groups() else message
    return f'编译错误：{error_line}'


async def compile_latex(project_dir: str, timeout: int = 120) -> str:
    """
    使用 latexmk 编译 LaTeX 项目，返回生成的 PDF 文件路径。
    latexmk 自动处理多次编译、biber 调用等。
    """
    main_tex = os.path.join(project_dir, "main.tex")
    if not os.path.exists(main_tex):
        raise FileNotFoundError(f"main.tex not found in {project_dir}")

    process = await asyncio.create_subprocess_exec(
        "latexmk",
        "-pdfxe",
        "-interaction=nonstopmode",
        "-halt-on-error",
        "-file-line-error",
        f"-output-directory={project_dir}",
        main_tex,
        cwd=project_dir,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )

    try:
        stdout, stderr = await asyncio.wait_for(process.communicate(), timeout=timeout)
    except asyncio.TimeoutError:
        process.kill()
        await process.communicate()
        raise RuntimeError(f"编译超时（{timeout}秒）")

    if process.returncode != 0:
        log_content = stdout.decode("utf-8", errors="replace")
        errors = []
        for line in log_content.split('\n'):
            if line.startswith('!') or ':' in line and 'Error' in line:
                errors.append(humanize_error(line.strip()))
        error_msg = '\n'.join(errors[:5]) if errors else "编译失败，请检查 LaTeX 源文件"
        logger.error(f"latexmk compilation failed:\n{log_content[-2000:]}")
        raise RuntimeError(error_msg)

    pdf_path = os.path.join(project_dir, "main.pdf")
    if not os.path.exists(pdf_path):
        raise FileNotFoundError("PDF not generated after compilation")

    return pdf_path
```

**Step 2: Commit**

```bash
git add backend/app/services/compiler.py
git commit -m "feat: 实现 XeLaTeX 异步编译服务"
```

---

## Task 7: 编译 API 端点

**Files:**
- Create: `backend/app/api/compile.py`
- Modify: `backend/app/main.py` (注册路由)

**Step 1: 实现编译路由**

```python
# backend/app/api/compile.py
import uuid
from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse
from app.models.document import CompileRequest
from app.services.latex_generator import generate_latex_project
from app.services.compiler import compile_latex

router = APIRouter(prefix="/api", tags=["compile"])


@router.post("/compile")
async def compile_document(request: CompileRequest):
    """接收文档 JSON，生成 LaTeX 项目并编译为 PDF。"""
    project_id = str(uuid.uuid4())[:8]
    try:
        project_dir = generate_latex_project(request, project_id)
        pdf_path = await compile_latex(project_dir)
        return {"pdf_url": f"/api/preview/{project_id}", "project_id": project_id}
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except RuntimeError as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/preview/{project_id}")
async def preview_pdf(project_id: str):
    """返回编译好的 PDF 文件。"""
    import os
    pdf_path = os.path.join("output", project_id, "main.pdf")
    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=404, detail="PDF not found")
    return FileResponse(pdf_path, media_type="application/pdf", filename="thesis.pdf")
```

**Step 2: 在 main.py 中注册路由**

在 `backend/app/main.py` 中添加：

```python
from app.api.compile import router as compile_router

app.include_router(compile_router)
```

**Step 3: 验证 API**

```bash
# 启动后端
uvicorn app.main:app --reload --port 8000

# 测试编译端点（使用 curl）
curl -X POST http://localhost:8000/api/compile \
  -H "Content-Type: application/json" \
  -d '{
    "template_id": "default",
    "global_config": {"title": "测试论文", "author": "张三", "university": "测试大学"},
    "chapters": [{"id": "chap01", "title": "绪论", "blocks": [{"type": "paragraph", "content": "这是正文内容。", "font": "宋体", "size": "小四"}]}]
  }'
```

**Step 4: Commit**

```bash
git add backend/app/api/compile.py backend/app/main.py
git commit -m "feat: 实现编译 API 端点 (POST /api/compile, GET /api/preview)"
```

---

## Task 8: 模板上传 API

**Files:**
- Create: `backend/app/api/template.py`
- Create: `backend/app/services/template_parser.py`
- Modify: `backend/app/main.py` (注册路由)

**Step 1: 实现模板解析服务**

```python
# backend/app/services/template_parser.py
import os
import re
import uuid
import zipfile
import shutil
from typing import Optional

TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "templates")


def parse_uploaded_template(zip_path: str) -> dict:
    """
    解压上传的 LaTeX 模板 zip 文件，整理目录结构。
    返回 template_id 和识别出的章节结构。
    """
    template_id = f"uploaded-{uuid.uuid4().hex[:8]}"
    template_dir = os.path.join(TEMPLATES_DIR, template_id)
    os.makedirs(template_dir, exist_ok=True)

    # 解压
    with zipfile.ZipFile(zip_path, "r") as z:
        z.extractall(template_dir)

    # 查找 main.tex 或主入口文件
    main_tex = _find_main_tex(template_dir)
    chapters = []

    if main_tex:
        chapters = _extract_chapter_structure(main_tex)

    # 确保标准子目录存在
    os.makedirs(os.path.join(template_dir, "chapters"), exist_ok=True)
    os.makedirs(os.path.join(template_dir, "figures"), exist_ok=True)

    return {
        "template_id": template_id,
        "name": template_id,
        "chapters_structure": chapters,
    }


def _find_main_tex(directory: str) -> Optional[str]:
    """递归查找 main.tex 文件。"""
    for root, _, files in os.walk(directory):
        for f in files:
            if f == "main.tex":
                return os.path.join(root, f)
    # 如果没有 main.tex，找第一个包含 \documentclass 的 .tex 文件
    for root, _, files in os.walk(directory):
        for f in files:
            if f.endswith(".tex"):
                filepath = os.path.join(root, f)
                with open(filepath, "r", encoding="utf-8", errors="replace") as fh:
                    if r"\documentclass" in fh.read():
                        return filepath
    return None


def _extract_chapter_structure(main_tex_path: str) -> list[str]:
    """从 main.tex 中提取 \\input{} 引用的章节文件名。"""
    chapters = []
    with open(main_tex_path, "r", encoding="utf-8", errors="replace") as f:
        content = f.read()
    # 匹配 \input{chapters/chap01} 或 \include{chapters/chap01}
    pattern = r"\\(?:input|include)\{([^}]*(?:chap|chapter)[^}]*)\}"
    matches = re.findall(pattern, content, re.IGNORECASE)
    for match in matches:
        name = os.path.basename(match).replace(".tex", "")
        chapters.append(name)
    return chapters
```

**Step 2: 实现模板上传路由**

```python
# backend/app/api/template.py
import os
import tempfile
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.template_parser import parse_uploaded_template

router = APIRouter(prefix="/api/template", tags=["template"])


@router.post("/upload")
async def upload_template(file: UploadFile = File(...)):
    """上传 LaTeX 模板 zip 文件，解析并整理目录结构。"""
    if not file.filename or not file.filename.endswith(".zip"):
        raise HTTPException(status_code=400, detail="请上传 .zip 格式的模板文件")

    # 保存到临时文件
    with tempfile.NamedTemporaryFile(delete=False, suffix=".zip") as tmp:
        content = await file.read()
        tmp.write(content)
        tmp_path = tmp.name

    try:
        result = parse_uploaded_template(tmp_path)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"模板解析失败: {str(e)}")
    finally:
        os.unlink(tmp_path)


@router.get("/list")
async def list_templates():
    """列出所有可用模板。"""
    templates_dir = os.path.join(os.path.dirname(__file__), "..", "..", "..", "templates")
    templates = []
    if os.path.exists(templates_dir):
        for name in os.listdir(templates_dir):
            if os.path.isdir(os.path.join(templates_dir, name)):
                templates.append({"template_id": name, "name": name})
    return {"templates": templates}
```

**Step 3: 在 main.py 中注册路由**

```python
from app.api.template import router as template_router

app.include_router(template_router)
```

**Step 4: Commit**

```bash
git add backend/app/api/template.py backend/app/services/template_parser.py backend/app/main.py
git commit -m "feat: 实现模板上传与解析 API"
```

---

## Task 9: LLM 客户端服务

**Files:**
- Create: `backend/app/services/llm_client.py`

**Step 1: 实现 OpenAI 兼容的 LLM 客户端**

```python
# backend/app/services/llm_client.py
from openai import AsyncOpenAI
from app.models.llm import LlmConfigModel

# 运行时配置存储（单机无数据库，内存存储）
_llm_config: LlmConfigModel | None = None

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


def set_llm_config(config: LlmConfigModel):
    global _llm_config
    _llm_config = config


def get_llm_config() -> LlmConfigModel | None:
    return _llm_config


def _get_client() -> AsyncOpenAI:
    if not _llm_config:
        raise ValueError("LLM 未配置，请先在设置中配置大模型参数")
    return AsyncOpenAI(
        api_key=_llm_config.api_key,
        base_url=f"{_llm_config.url.rstrip('/')}/v1",
    )


async def chat_completion(text: str, action: str) -> str:
    """调用大模型进行写作辅助（非流式）。"""
    system_prompt = SYSTEM_PROMPTS.get(action)
    if not system_prompt:
        raise ValueError(f"不支持的操作: {action}")

    client = _get_client()
    response = await client.chat.completions.create(
        model=_llm_config.model_name,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": text},
        ],
        temperature=0.7,
    )
    return response.choices[0].message.content


async def chat_completion_stream(text: str, action: str):
    """调用大模型进行写作辅助（流式 SSE）。"""
    system_prompt = SYSTEM_PROMPTS.get(action)
    if not system_prompt:
        raise ValueError(f"不支持的操作: {action}")

    client = _get_client()
    stream = await client.chat.completions.create(
        model=_llm_config.model_name,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": text},
        ],
        temperature=0.7,
        stream=True,
    )
    async for chunk in stream:
        if chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content


async def test_connection() -> dict:
    """测试大模型连接是否可用。"""
    if not _llm_config:
        return {"status": "error", "message": "LLM 未配置"}

    try:
        result = await chat_completion("你好", "polish")
        return {"status": "ok", "message": "连接成功"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
```

**Step 2: Commit**

```bash
git add backend/app/services/llm_client.py
git commit -m "feat: 实现 OpenAI 兼容 LLM 客户端服务"
```

---

## Task 10: LLM API 端点

**Files:**
- Create: `backend/app/api/llm.py`
- Modify: `backend/app/main.py` (注册路由)

**Step 1: 实现 LLM 路由**

```python
# backend/app/api/llm.py
from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse
from app.models.llm import LlmConfigModel, LlmChatRequest, LlmChatResponse
from app.services.llm_client import (
    set_llm_config, get_llm_config, chat_completion,
    chat_completion_stream, test_connection,
)

router = APIRouter(prefix="/api/llm", tags=["llm"])


@router.post("/config")
async def save_llm_config(config: LlmConfigModel):
    """保存大模型配置。"""
    set_llm_config(config)
    return {"status": "ok", "message": "配置已保存"}


@router.get("/config")
async def get_config():
    """获取当前大模型配置（隐藏 API Key）。"""
    config = get_llm_config()
    if not config:
        return {"configured": False}
    return {
        "configured": True,
        "url": config.url,
        "model_name": config.model_name,
        "api_key_set": bool(config.api_key),
    }


@router.get("/test")
async def test_llm():
    """测试大模型连接。"""
    result = await test_connection()
    return result


@router.post("/chat", response_model=LlmChatResponse)
async def llm_chat(request: LlmChatRequest):
    """写作辅助：润色/续写/缩写/翻译（非流式）。"""
    try:
        result = await chat_completion(request.text, request.action)
        return LlmChatResponse(result=result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"大模型调用失败: {str(e)}")


@router.post("/stream")
async def llm_stream(request: LlmChatRequest):
    """写作辅助：流式 SSE 输出，用户实时看到 AI 逐字生成。"""
    async def generate():
        try:
            async for token in chat_completion_stream(request.text, request.action):
                yield f"data: {token}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: [ERROR] {str(e)}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
```

**Step 2: 在 main.py 中注册路由**

```python
from app.api.llm import router as llm_router

app.include_router(llm_router)
```

**Step 3: Commit**

```bash
git add backend/app/api/llm.py backend/app/main.py
git commit -m "feat: 实现 LLM 配置与写作辅助 API"
```

---

## Task 11: 前端 TipTap 编辑器核心组件

**Files:**
- Create: `frontend/src/components/Editor/Editor.tsx`
- Create: `frontend/src/components/Editor/index.ts`

**Step 1: 实现 TipTap 编辑器组件**

```tsx
// frontend/src/components/Editor/Editor.tsx
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import FontSize from "@tiptap/extension-font-size";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";

interface EditorProps {
  content: string;
  onUpdate: (content: string) => void;
}

export default function Editor({ content, onUpdate }: EditorProps) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
      }),
      Underline,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TextStyle,
      FontFamily.configure({ types: ["textStyle"] }),
      FontSize,
      Image.configure({ inline: false, allowBase64: true }),
      Placeholder.configure({ placeholder: "开始书写论文内容..." }),
    ],
    content,
    onUpdate: ({ editor }) => {
      onUpdate(editor.getHTML());
    },
  });

  return (
    <div className="editor-container">
      <EditorContent editor={editor} />
    </div>
  );
}

export { Editor };
export type { EditorProps };
```

```typescript
// frontend/src/components/Editor/index.ts
export { default as Editor } from "./Editor";
```

**Step 2: Commit**

```bash
git add frontend/src/components/Editor/
git commit -m "feat: 实现 TipTap 编辑器核心组件"
```

---

## Task 12: 前端工具栏组件

**Files:**
- Create: `frontend/src/components/Toolbar/Toolbar.tsx`
- Create: `frontend/src/components/Toolbar/index.ts`
- Create: `frontend/src/components/Toolbar/constants.ts`

**Step 1: 定义工具栏常量**

```typescript
// frontend/src/components/Toolbar/constants.ts
export const BLOCK_TYPES = [
  { label: "正文", value: "paragraph" },
  { label: "一级标题", value: "heading1" },
  { label: "二级标题", value: "heading2" },
  { label: "三级标题", value: "heading3" },
] as const;

export const FONTS = [
  { label: "宋体", value: '"SimSun", "STSong", "Songti SC", serif' },
  { label: "黑体", value: '"SimHei", "STHeiti", "Heiti SC", sans-serif' },
  { label: "楷体", value: '"KaiTi", "STKaiti", "Kaiti SC", serif' },
  { label: "仿宋", value: '"FangSong", "STFangsong", serif' },
  { label: "Times New Roman", value: '"Times New Roman", serif' },
  { label: "Arial", value: "Arial, sans-serif" },
] as const;

export const FONT_SIZES = [
  { label: "三号 (16pt)", value: "16pt" },
  { label: "小三 (15pt)", value: "15pt" },
  { label: "四号 (14pt)", value: "14pt" },
  { label: "小四 (12pt)", value: "12pt" },
  { label: "五号 (10.5pt)", value: "10.5pt" },
] as const;

export const ALIGNMENTS = [
  { label: "左对齐", value: "left" },
  { label: "居中", value: "center" },
  { label: "右对齐", value: "right" },
  { label: "两端对齐", value: "justify" },
] as const;
```

**Step 2: 实现工具栏组件**

```tsx
// frontend/src/components/Toolbar/Toolbar.tsx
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
    if (value === "custom") return;
    editor.chain().focus().setFontFamily(value).run();
  };

  const handleFontSize = (value: string) => {
    if (value === "custom") return;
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
      {/* 块类型 */}
      <select value={getCurrentBlockType()} onChange={(e) => handleBlockType(e.target.value)}>
        {BLOCK_TYPES.map((bt) => (
          <option key={bt.value} value={bt.value}>{bt.label}</option>
        ))}
      </select>

      <span className="toolbar-divider" />

      {/* 字体 */}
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
          value={customFont}
          onChange={(e) => setCustomFont(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && customFont) {
              editor.chain().focus().setFontFamily(customFont).run();
            }
          }}
        />
      )}

      <span className="toolbar-divider" />

      {/* 字号 */}
      <select onChange={(e) => handleFontSize(e.target.value)} defaultValue="">
        <option value="" disabled>字号</option>
        {FONT_SIZES.map((fs) => (
          <option key={fs.value} value={fs.value}>{fs.label}</option>
        ))}
        <option value="custom">自定义...</option>
      </select>

      <span className="toolbar-divider" />

      {/* 加粗/斜体/下划线 */}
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

      {/* 对齐 */}
      <select onChange={(e) => handleAlignment(e.target.value)} defaultValue="left">
        {ALIGNMENTS.map((a) => (
          <option key={a.value} value={a.value}>{a.label}</option>
        ))}
      </select>

      <span className="toolbar-divider" />

      {/* 生成 PDF */}
      <button className="compile-btn" onClick={onCompile}>
        生成 PDF
      </button>
    </div>
  );
}
```

```typescript
// frontend/src/components/Toolbar/index.ts
export { default as Toolbar } from "./Toolbar";
```

**Step 3: Commit**

```bash
git add frontend/src/components/Toolbar/
git commit -m "feat: 实现工具栏组件 (块类型/字体/字号/对齐/加粗)"
```

---

## Task 13: 章节侧边栏组件

**Files:**
- Create: `frontend/src/components/Sidebar/Sidebar.tsx`
- Create: `frontend/src/components/Sidebar/index.ts`

**Step 1: 实现侧边栏组件**

```tsx
// frontend/src/components/Sidebar/Sidebar.tsx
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
              >✎</button>
              <button
                className="btn-icon btn-danger"
                title="删除"
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm(`确定删除「${chapter.title}」?`)) {
                    onDeleteChapter(chapter.id);
                  }
                }}
              >×</button>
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
```

```typescript
// frontend/src/components/Sidebar/index.ts
export { default as Sidebar } from "./Sidebar";
```

**Step 2: Commit**

```bash
git add frontend/src/components/Sidebar/
git commit -m "feat: 实现章节导航侧边栏组件"
```

---

## Task 14: PDF 预览组件

**Files:**
- Create: `frontend/src/components/PdfPreview/PdfPreview.tsx`
- Create: `frontend/src/components/PdfPreview/index.ts`

**Step 1: 实现 PDF 预览组件**

```tsx
// frontend/src/components/PdfPreview/PdfPreview.tsx
import { useState, useCallback } from 'react';
import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

// 配置 PDF.js Worker
pdfjs.GlobalWorkerOptions.workerSrc = new URL(
  'pdfjs-dist/build/pdf.worker.min.mjs',
  import.meta.url,
).toString();

interface PdfPreviewProps {
  pdfUrl: string | null;
  onClose: () => void;
}

export default function PdfPreview({ pdfUrl, onClose }: PdfPreviewProps) {
  const [numPages, setNumPages] = useState(0);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.0);

  const onDocumentLoadSuccess = useCallback(({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setPageNumber(1);
  }, []);

  const handleDownload = async () => {
    if (!pdfUrl) return;
    const response = await fetch(pdfUrl);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'thesis.pdf';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!pdfUrl) return null;

  return (
    <div className="pdf-preview-overlay">
      <div className="pdf-preview-container">
        <div className="pdf-preview-header">
          <h3>PDF 预览</h3>
          <div className="pdf-preview-controls">
            <button onClick={() => setPageNumber(p => Math.max(p - 1, 1))} disabled={pageNumber <= 1}>上一页</button>
            <span>{pageNumber} / {numPages}</span>
            <button onClick={() => setPageNumber(p => Math.min(p + 1, numPages))} disabled={pageNumber >= numPages}>下一页</button>
            <span className="toolbar-divider" />
            <button onClick={() => setScale(s => Math.max(s - 0.25, 0.5))}>-</button>
            <span>{Math.round(scale * 100)}%</span>
            <button onClick={() => setScale(s => Math.min(s + 0.25, 3.0))}>+</button>
          </div>
          <div className="pdf-preview-actions">
            <button onClick={handleDownload}>下载 PDF</button>
            <button onClick={onClose}>关闭</button>
          </div>
        </div>
        <div className="pdf-preview-content">
          <Document file={pdfUrl} onLoadSuccess={onDocumentLoadSuccess} loading={<div>加载中...</div>}>
            <Page pageNumber={pageNumber} scale={scale} renderTextLayer={true} renderAnnotationLayer={true} />
          </Document>
        </div>
      </div>
    </div>
  );
}
```

注意：MVP 阶段使用浏览器内置的 `<iframe>` 渲染 PDF（Chrome/Edge/Firefox 均原生支持）。后续可替换为 PDF.js 以获得更一致的跨浏览器体验和自定义控制。

```typescript
// frontend/src/components/PdfPreview/index.ts
export { default as PdfPreview } from "./PdfPreview";
```

**Step 2: Commit**

```bash
git add frontend/src/components/PdfPreview/
git commit -m "feat: 实现 PDF 在线预览组件"
```

---

## Task 15: LLM 配置面板组件

**Files:**
- Create: `frontend/src/components/LlmConfig/LlmConfig.tsx`
- Create: `frontend/src/components/LlmConfig/index.ts`

**Step 1: 实现 LLM 配置面板**

```tsx
// frontend/src/components/LlmConfig/LlmConfig.tsx
import { useState, useEffect } from "react";
import type { LlmConfig as LlmConfigType } from "../../types/document";

const API_BASE = "http://localhost:8000";

interface LlmConfigProps {
  onClose: () => void;
}

export default function LlmConfig({ onClose }: LlmConfigProps) {
  const [config, setConfig] = useState<LlmConfigType>({
    url: "",
    apiKey: "",
    modelName: "",
  });
  const [testStatus, setTestStatus] = useState<string>("");

  useEffect(() => {
    // 从 localStorage 加载配置
    const saved = localStorage.getItem("llm_config");
    if (saved) {
      setConfig(JSON.parse(saved));
    }
  }, []);

  const handleSave = async () => {
    // 保存到 localStorage
    localStorage.setItem("llm_config", JSON.stringify(config));

    // 同步到后端
    try {
      await fetch(`${API_BASE}/api/llm/config`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: config.url,
          api_key: config.apiKey,
          model_name: config.modelName,
        }),
      });
      setTestStatus("配置已保存");
    } catch {
      setTestStatus("保存失败");
    }
  };

  const handleTest = async () => {
    setTestStatus("测试中...");
    try {
      // 先保存配置
      await handleSave();
      const res = await fetch(`${API_BASE}/api/llm/test`);
      const data = await res.json();
      setTestStatus(data.status === "ok" ? "连接成功" : `连接失败: ${data.message}`);
    } catch (e) {
      setTestStatus(`测试出错: ${e}`);
    }
  };

  return (
    <div className="llm-config-overlay">
      <div className="llm-config-panel">
        <h3>大模型配置</h3>
        <div className="form-group">
          <label>API URL</label>
          <input
            type="text"
            placeholder="https://api.deepseek.com"
            value={config.url}
            onChange={(e) => setConfig({ ...config, url: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>API Key</label>
          <input
            type="password"
            placeholder="sk-..."
            value={config.apiKey}
            onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
          />
        </div>
        <div className="form-group">
          <label>模型名称</label>
          <input
            type="text"
            placeholder="deepseek-chat"
            value={config.modelName}
            onChange={(e) => setConfig({ ...config, modelName: e.target.value })}
          />
        </div>
        <div className="form-actions">
          <button onClick={handleTest}>测试连接</button>
          <button onClick={handleSave}>保存</button>
          <button onClick={onClose}>关闭</button>
        </div>
        {testStatus && <p className="test-status">{testStatus}</p>}
      </div>
    </div>
  );
}
```

```typescript
// frontend/src/components/LlmConfig/index.ts
export { default as LlmConfig } from "./LlmConfig";
```

**Step 2: Commit**

```bash
git add frontend/src/components/LlmConfig/
git commit -m "feat: 实现大模型配置面板组件"
```

---

## Task 16: 前端 API 调用层

**Files:**
- Create: `frontend/src/api/index.ts`

**Step 1: 封装后端 API 调用**

```typescript
// frontend/src/api/index.ts
import type { Document } from "../types/document";

const API_BASE = "http://localhost:8000";

export async function compileDocument(doc: Document): Promise<{ pdf_url: string; project_id: string }> {
  const res = await fetch(`${API_BASE}/api/compile`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(doc),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "编译失败");
  }
  return res.json();
}

export function getPreviewUrl(projectId: string): string {
  return `${API_BASE}/api/preview/${projectId}`;
}

export async function uploadTemplate(file: File): Promise<{ template_id: string; chapters_structure: string[] }> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch(`${API_BASE}/api/template/upload`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "上传失败");
  }
  return res.json();
}

export async function listTemplates(): Promise<{ templates: { template_id: string; name: string }[] }> {
  const res = await fetch(`${API_BASE}/api/template/list`);
  return res.json();
}

export async function llmChat(text: string, action: string): Promise<string> {
  const res = await fetch(`${API_BASE}/api/llm/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, action }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "AI 调用失败");
  }
  const data = await res.json();
  return data.result;
}
```

**Step 2: Commit**

```bash
git add frontend/src/api/
git commit -m "feat: 封装前端 API 调用层"
```

---

## Task 17: 文档状态管理 Hook

**Files:**
- Create: `frontend/src/hooks/useDocument.ts`

**Step 1: 实现文档状态管理**

```typescript
// frontend/src/hooks/useDocument.ts
import { useState, useCallback } from "react";
import type { Chapter, GlobalConfig, Document } from "../types/document";

let chapterCounter = 0;

function createChapter(title: string): Chapter {
  chapterCounter++;
  return {
    id: `chap${String(chapterCounter).padStart(2, "0")}`,
    title,
    blocks: [],
  };
}

export function useDocument() {
  const [templateId, setTemplateId] = useState("default");
  const [globalConfig, setGlobalConfig] = useState<GlobalConfig>({
    title: "",
    author: "",
    university: "",
  });
  const [chapters, setChapters] = useState<Chapter[]>([
    createChapter("绪论"),
  ]);
  const [activeChapterId, setActiveChapterId] = useState(chapters[0].id);

  // 每个章节的 HTML 内容（TipTap 输出）
  const [chapterContents, setChapterContents] = useState<Record<string, string>>({
    [chapters[0].id]: "",
  });

  const activeChapter = chapters.find((c) => c.id === activeChapterId);

  const addChapter = useCallback(() => {
    const title = window.prompt("输入章节标题", `第${chapters.length + 1}章`);
    if (!title) return;
    const newChapter = createChapter(title);
    setChapters((prev) => [...prev, newChapter]);
    setChapterContents((prev) => ({ ...prev, [newChapter.id]: "" }));
    setActiveChapterId(newChapter.id);
  }, [chapters.length]);

  const deleteChapter = useCallback((id: string) => {
    setChapters((prev) => prev.filter((c) => c.id !== id));
    setChapterContents((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
    setActiveChapterId((prevActive) =>
      prevActive === id ? chapters[0]?.id || "" : prevActive
    );
  }, [chapters]);

  const renameChapter = useCallback((id: string, newTitle: string) => {
    setChapters((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );
  }, []);

  const updateChapterContent = useCallback((id: string, html: string) => {
    setChapterContents((prev) => ({ ...prev, [id]: html }));
  }, []);

  const getDocument = useCallback((): Document => {
    return {
      template_id: templateId,
      global_config: globalConfig,
      chapters: chapters.map((ch) => ({
        ...ch,
        blocks: [
          {
            type: "paragraph" as const,
            content: chapterContents[ch.id] || "",
            font: "宋体",
            size: "小四",
          },
        ],
      })),
    };
  }, [templateId, globalConfig, chapters, chapterContents]);

  return {
    templateId,
    setTemplateId,
    globalConfig,
    setGlobalConfig,
    chapters,
    activeChapterId,
    activeChapter,
    chapterContents,
    setActiveChapterId,
    addChapter,
    deleteChapter,
    renameChapter,
    updateChapterContent,
    getDocument,
  };
}
```

**Step 2: Commit**

```bash
git add frontend/src/hooks/
git commit -m "feat: 实现文档状态管理 hook (useDocument)"
```

---

## Task 18: 主页面组装 (App.tsx)

**Files:**
- Modify: `frontend/src/App.tsx`
- Create: `frontend/src/App.css`

**Step 1: 组装主页面**

```tsx
// frontend/src/App.tsx
import { useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import TextAlign from "@tiptap/extension-text-align";
import TextStyle from "@tiptap/extension-text-style";
import FontFamily from "@tiptap/extension-font-family";
import FontSize from "@tiptap/extension-font-size";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Toolbar } from "./components/Toolbar";
import { Sidebar } from "./components/Sidebar";
import { PdfPreview } from "./components/PdfPreview";
import { LlmConfig } from "./components/LlmConfig";
import { useDocument } from "./hooks/useDocument";
import { compileDocument, getPreviewUrl } from "./api";
import "./App.css";

function App() {
  const {
    globalConfig,
    setGlobalConfig,
    chapters,
    activeChapterId,
    chapterContents,
    setActiveChapterId,
    addChapter,
    deleteChapter,
    renameChapter,
    updateChapterContent,
    getDocument,
  } = useDocument();

  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [showLlmConfig, setShowLlmConfig] = useState(false);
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
    content: chapterContents[activeChapterId] || "",
    onUpdate: ({ editor }) => {
      updateChapterContent(activeChapterId, editor.getHTML());
    },
  });

  const handleCompile = async () => {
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

  const handleDownload = () => {
    if (pdfUrl) {
      const a = document.createElement("a");
      a.href = pdfUrl;
      a.download = "thesis.pdf";
      a.click();
    }
  };

  const handleSelectChapter = (id: string) => {
    // 保存当前章节内容
    if (editor) {
      updateChapterContent(activeChapterId, editor.getHTML());
      // 切换到新章节
      setActiveChapterId(id);
      editor.commands.setContent(chapterContents[id] || "");
    }
  };

  return (
    <div className="app">
      {/* 顶部信息栏 */}
      <header className="app-header">
        <h1>WoTeX</h1>
        <div className="header-inputs">
          <input
            placeholder="论文标题"
            value={globalConfig.title}
            onChange={(e) => setGlobalConfig({ ...globalConfig, title: e.target.value })}
          />
          <input
            placeholder="作者"
            value={globalConfig.author}
            onChange={(e) => setGlobalConfig({ ...globalConfig, author: e.target.value })}
          />
          <input
            placeholder="学校"
            value={globalConfig.university}
            onChange={(e) => setGlobalConfig({ ...globalConfig, university: e.target.value })}
          />
        </div>
        <button onClick={() => setShowLlmConfig(true)}>AI 设置</button>
      </header>

      {/* 工具栏 */}
      <Toolbar editor={editor} onCompile={handleCompile} />

      {/* 主体区域 */}
      <div className="app-body">
        {/* 侧边栏 */}
        <Sidebar
          chapters={chapters}
          activeChapterId={activeChapterId}
          onSelectChapter={handleSelectChapter}
          onAddChapter={addChapter}
          onDeleteChapter={deleteChapter}
          onRenameChapter={renameChapter}
        />

        {/* 编辑区域 */}
        <main className="editor-main">
          {compiling && <div className="compiling-overlay">编译中...</div>}
          {error && <div className="error-bar">{error}</div>}
          <EditorContent editor={editor} />
        </main>
      </div>

      {/* PDF 预览 */}
      <PdfPreview
        pdfUrl={pdfUrl}
        onClose={() => setPdfUrl(null)}
        onDownload={handleDownload}
      />

      {/* LLM 配置 */}
      {showLlmConfig && <LlmConfig onClose={() => setShowLlmConfig(false)} />}
    </div>
  );
}

export default App;
```

**Step 2: 编写基础样式 App.css**

```css
/* frontend/src/App.css */
* { margin: 0; padding: 0; box-sizing: border-box; }

.app {
  display: flex;
  flex-direction: column;
  height: 100vh;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.app-header {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 8px 16px;
  background: #f5f5f5;
  border-bottom: 1px solid #ddd;
}
.app-header h1 { font-size: 20px; }
.header-inputs { display: flex; gap: 8px; flex: 1; }
.header-inputs input {
  padding: 4px 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 14px;
}

/* 工具栏 */
.toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 16px;
  background: #fafafa;
  border-bottom: 1px solid #ddd;
  flex-wrap: wrap;
}
.toolbar select, .toolbar button, .toolbar input {
  padding: 4px 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
}
.toolbar button.active {
  background: #e0e0e0;
  font-weight: bold;
}
.toolbar-divider {
  width: 1px;
  height: 20px;
  background: #ccc;
}
.compile-btn {
  background: #1890ff !important;
  color: white !important;
  border-color: #1890ff !important;
}

/* 主体 */
.app-body {
  display: flex;
  flex: 1;
  overflow: hidden;
}

/* 侧边栏 */
.sidebar {
  width: 220px;
  border-right: 1px solid #ddd;
  background: #fafafa;
  display: flex;
  flex-direction: column;
}
.sidebar-header { padding: 12px 16px; border-bottom: 1px solid #eee; }
.sidebar-header h3 { font-size: 14px; color: #666; }
.chapter-list { list-style: none; flex: 1; overflow-y: auto; }
.chapter-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 16px;
  cursor: pointer;
  border-bottom: 1px solid #f0f0f0;
}
.chapter-item:hover { background: #e8f4ff; }
.chapter-item.active { background: #d6eaff; font-weight: bold; }
.chapter-title { font-size: 13px; flex: 1; }
.chapter-actions { display: flex; gap: 4px; }
.btn-icon {
  border: none !important;
  background: none !important;
  font-size: 14px;
  padding: 2px 4px !important;
  cursor: pointer;
  opacity: 0.5;
}
.btn-icon:hover { opacity: 1; }
.btn-danger { color: red; }
.add-chapter-btn {
  margin: 8px;
  padding: 8px;
  background: #f0f0f0;
  border: 1px dashed #ccc;
  border-radius: 4px;
  cursor: pointer;
  text-align: center;
  font-size: 13px;
}
.add-chapter-btn:hover { background: #e0e0e0; }

/* 编辑区域 */
.editor-main {
  flex: 1;
  overflow-y: auto;
  padding: 24px 48px;
  position: relative;
}
.editor-main .tiptap {
  min-height: 500px;
  outline: none;
  font-size: 14px;
  line-height: 1.8;
}
.editor-main .tiptap p.is-editor-empty:first-child::before {
  color: #adb5bd;
  content: attr(data-placeholder);
  float: left;
  height: 0;
  pointer-events: none;
}
.compiling-overlay {
  position: absolute;
  inset: 0;
  background: rgba(255,255,255,0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  z-index: 10;
}
.error-bar {
  background: #fff2f0;
  border: 1px solid #ffccc7;
  color: #ff4d4f;
  padding: 8px 16px;
  margin-bottom: 16px;
  border-radius: 4px;
}

/* PDF 预览 */
.pdf-preview-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
}
.pdf-preview-container {
  width: 80%;
  height: 85%;
  background: white;
  border-radius: 8px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.pdf-preview-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 16px;
  border-bottom: 1px solid #ddd;
}
.pdf-preview-actions { display: flex; gap: 8px; }
.pdf-preview-actions button {
  padding: 4px 12px;
  border: 1px solid #ccc;
  border-radius: 4px;
  cursor: pointer;
}
.pdf-preview-content { flex: 1; }
.pdf-preview-content iframe { border: none; }

/* LLM 配置 */
.llm-config-overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.5);
  z-index: 100;
  display: flex;
  align-items: center;
  justify-content: center;
}
.llm-config-panel {
  background: white;
  padding: 24px;
  border-radius: 8px;
  width: 420px;
}
.llm-config-panel h3 { margin-bottom: 16px; }
.form-group { margin-bottom: 12px; }
.form-group label { display: block; font-size: 13px; margin-bottom: 4px; color: #666; }
.form-group input {
  width: 100%;
  padding: 8px;
  border: 1px solid #ccc;
  border-radius: 4px;
  font-size: 14px;
}
.form-actions { display: flex; gap: 8px; margin-top: 16px; }
.form-actions button {
  padding: 6px 16px;
  border: 1px solid #ccc;
  border-radius: 4px;
  cursor: pointer;
}
.test-status { margin-top: 12px; font-size: 13px; color: #666; }
```

**Step 3: Commit**

```bash
git add frontend/src/App.tsx frontend/src/App.css
git commit -m "feat: 组装主页面，集成编辑器/工具栏/侧边栏/预览"
```

---

## Task 19: 写作辅助浮动菜单

**Files:**
- Create: `frontend/src/components/Editor/FloatingMenu.tsx`
- Modify: `frontend/src/App.tsx` (集成浮动菜单)

**Step 1: 实现选中文字后的 AI 辅助浮动菜单**

```tsx
// frontend/src/components/Editor/FloatingMenu.tsx
import { useState } from "react";
import type { Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react";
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

  const handleAction = async (action: Action) => {
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    if (!selectedText.trim()) return;

    setLoading(true);
    try {
      const result = await llmChat(selectedText, action);
      if (action === "continue") {
        // 续写：在选中文字后插入
        editor.chain().focus().setTextSelection(to).insertContent(result).run();
      } else {
        // 其他：替换选中文字
        editor.chain().focus().deleteSelection().insertContent(result).run();
      }
    } catch (e) {
      alert(e instanceof Error ? e.message : "AI 调用失败");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BubbleMenu editor={editor} tippyOptions={{ duration: 100 }}>
      <div className="ai-floating-menu">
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
    </BubbleMenu>
  );
}
```

**Step 2: 在 App.tsx 中集成**

在 `<EditorContent editor={editor} />` 之前添加：

```tsx
{editor && <AiFloatingMenu editor={editor} />}
```

在 App.css 中添加：

```css
/* AI 浮动菜单 */
.ai-floating-menu {
  display: flex;
  gap: 4px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 6px;
  padding: 4px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.15);
}
.ai-floating-menu button {
  padding: 4px 10px;
  border: none;
  background: #f5f5f5;
  border-radius: 4px;
  cursor: pointer;
  font-size: 12px;
}
.ai-floating-menu button:hover { background: #e0e0e0; }
.ai-loading { padding: 4px 10px; font-size: 12px; color: #999; }
```

**Step 3: Commit**

```bash
git add frontend/src/components/Editor/FloatingMenu.tsx frontend/src/App.tsx frontend/src/App.css
git commit -m "feat: 实现 AI 写作辅助浮动菜单 (润色/续写/缩写/翻译)"
```

---

## Task 20: 模板上传前端组件

**Files:**
- Create: `frontend/src/components/TemplateManager/TemplateManager.tsx`
- Create: `frontend/src/components/TemplateManager/index.ts`

**Step 1: 实现模板管理组件**

```tsx
// frontend/src/components/TemplateManager/TemplateManager.tsx
import { useState, useEffect } from "react";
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
  const [templates, setTemplates] = useState<{ template_id: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    try {
      const data = await listTemplates();
      setTemplates(data.templates);
    } catch {
      setMessage("加载模板列表失败");
    }
  };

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
    <div className="template-manager-overlay">
      <div className="template-manager-panel">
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
        </div>
        <div className="template-upload">
          <label>
            {uploading ? "上传中..." : "上传 LaTeX 模板 (.zip)"}
            <input type="file" accept=".zip" onChange={handleUpload} disabled={uploading} hidden />
          </label>
        </div>
        {message && <p className="template-message">{message}</p>}
        <button onClick={onClose}>关闭</button>
      </div>
    </div>
  );
}
```

```typescript
// frontend/src/components/TemplateManager/index.ts
export { default as TemplateManager } from "./TemplateManager";
```

**Step 2: 在 App.tsx 中集成模板管理入口**

在 header 区域添加"模板"按钮，点击弹出 TemplateManager 面板。

**Step 3: Commit**

```bash
git add frontend/src/components/TemplateManager/
git commit -m "feat: 实现模板上传与管理前端组件"
```

---

## Task 21: 端到端集成测试

**Step 1: 启动后端**

```bash
cd backend && uvicorn app.main:app --reload --port 8000
```

**Step 2: 启动前端**

```bash
cd frontend && npm run dev
```

**Step 3: 手动验证流程**

1. 访问 `http://localhost:5173`
2. 填写论文标题、作者、学校
3. 在编辑器中输入内容
4. 使用工具栏切换标题级别、字体、字号
5. 点击"生成 PDF" → 验证 PDF 预览弹出
6. 下载 PDF → 验证文件可正常打开
7. 添加/删除/重命名章节 → 验证侧边栏工作
8. 配置 LLM → 选中文字 → 验证 AI 浮动菜单
9. 上传 LaTeX 模板 zip → 验证模板切换

**Step 4: 修复集成问题**

根据测试结果修复 bug。

**Step 5: Commit**

```bash
git add -A
git commit -m "fix: 端到端集成调试修复"
```

---

## Task 22: Git 初始化与 .gitignore

**Step 1: 初始化 Git 仓库（如果还没有）**

```bash
cd /Users/luck/idea/wotex
git init
```

**Step 2: 创建 .gitignore**

```
# Python
__pycache__/
*.pyc
.env
venv/

# Node
node_modules/
dist/

# LaTeX 编译输出
output/
*.aux
*.log
*.toc
*.bbl
*.blg
*.bcf
*.run.xml
*.synctex.gz

# IDE
.vscode/
.idea/

# OS
.DS_Store
```

**Step 3: Commit**

```bash
git add .gitignore
git commit -m "chore: 添加 .gitignore"
```

---

## 任务依赖关系

```
Task 22 (.gitignore)              ← 最先执行
Task 1 (后端脚手架)                ← 并行
Task 2 (前端脚手架)                ← 并行
Task 3 (数据模型)                  ← 依赖 Task 1
Task 4 (默认模板)                  ← 独立
Task 5 (LaTeX 生成器)              ← 依赖 Task 3, 4
Task 6 (编译服务)                  ← 依赖 Task 5
Task 7 (编译 API)                  ← 依赖 Task 6
Task 8 (模板上传 API)              ← 依赖 Task 3
Task 9 (LLM 客户端)               ← 依赖 Task 3
Task 10 (LLM API)                 ← 依赖 Task 9
Task 11 (编辑器组件)               ← 依赖 Task 2
Task 12 (工具栏组件)               ← 依赖 Task 11
Task 13 (侧边栏组件)               ← 依赖 Task 2
Task 14 (PDF 预览组件)             ← 依赖 Task 2
Task 15 (LLM 配置面板)             ← 依赖 Task 2
Task 16 (API 调用层)               ← 依赖 Task 2
Task 17 (文档状态 Hook)            ← 依赖 Task 2
Task 18 (App 组装)                 ← 依赖 Task 11-17
Task 19 (AI 浮动菜单)              ← 依赖 Task 18
Task 20 (模板管理前端)             ← 依赖 Task 18
Task 21 (端到端测试)               ← 依赖所有
```

## 可并行执行的任务组

- **组 A（后端）**：Task 1 → 3 → 4 → 5 → 6 → 7 → 8 → 9 → 10
- **组 B（前端）**：Task 2 → 11 → 12 → 13 → 14 → 15 → 16 → 17 → 18 → 19 → 20
- **组 A 和组 B 可并行执行**，最后 Task 21 集成测试。
