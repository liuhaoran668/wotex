# WoTeX 设计文档

> 类 Word 的 Web 编辑器，后端透明转换 LaTeX → PDF。面向学生毕业论文场景，用户无需了解 LaTeX 语法。

## 一、整体架构

## 0. 文档优先级与裁决规则

后续实现统一按以下优先级执行：

1. `design`：定义产品目标、系统边界、核心架构与用户承诺，是最高规范
2. `research`：定义技术选型与实现修正，用于细化 `design` 并覆盖过时实现细节
3. `implementation`：定义开发顺序、任务拆分与交付步骤，必须同时符合 `design` 与 `research`

冲突处理规则：

- 产品语义、用户承诺、系统边界冲突时，以 `design` 为准
- 技术方案、库选型、工程细节冲突时，以 `research` 为准
- 任务执行顺序与里程碑拆分，以 `implementation` 为准
- 若 `research` 的技术建议改变了 `design` 的产品承诺，必须先回写 `design`，再更新 `implementation`

当前统一约束：

- 编辑器内容主存储统一使用 TipTap / ProseMirror JSON，不使用 HTML 作为后端契约
- PDF 预览在产品层记为 PDF.js 能力，具体实现统一采用 `react-pdf`
- LaTeX 编译在产品层记为 XeLaTeX 能力，具体实现统一采用 `latexmk -pdfxe`
- 大模型配置以本地存储为准，不作为服务端持久配置保存

```
┌─────────────────────────────────────────────┐
│                 Frontend (React)             │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │ TipTap 编辑器 │  │ 工具栏(字体/字号/块类型)│  │
│  └─────────────┘  └──────────────────────┘  │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │  模板管理面板  │  │   PDF 在线预览器      │  │
│  └─────────────┘  └──────────────────────┘  │
└──────────────────┬──────────────────────────┘
                   │ REST API (JSON)
┌──────────────────▼──────────────────────────┐
│              Backend (FastAPI)               │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │  文档结构解析  │  │   LaTeX 模板引擎      │  │
│  └─────────────┘  └──────────────────────┘  │
│  ┌─────────────┐  ┌──────────────────────┐  │
│  │  模板配置管理  │  │  XeLaTeX 编译服务     │  │
│  └─────────────┘  └──────────────────────┘  │
└─────────────────────────────────────────────┘
```

**数据流**：

1. 用户在 TipTap 编辑器中写作，工具栏设置每个块的类型和样式
2. 点击"生成 PDF"时，前端将文档结构（JSON）发送到后端
3. 后端根据选定的模板 + 文档 JSON 生成 `.tex` 文件
4. 调用 `xelatex` 编译生成 PDF
5. 返回 PDF 给前端在线预览，用户满意后下载

## 二、技术选型

| 层级 | 选型 | 说明 |
|------|------|------|
| 前端框架 | React + TypeScript | 类型安全 |
| 编辑器 | TipTap (ProseMirror) | 自定义块类型 + 工具栏 |
| PDF 预览 | PDF.js | 浏览器内嵌预览 |
| 后端框架 | Python FastAPI | 异步高性能 |
| 模板渲染 | Jinja2 | 将 JSON 数据填充进 LaTeX 模板 |
| LaTeX 编译 | XeLaTeX (TeX Live) | 中文字体支持 |
| 大模型协议 | OpenAI 兼容 | 覆盖主流模型服务 |

## 三、生成的 LaTeX 项目结构

```
output/
├── main.tex                  # 主入口文件，只负责导入和编排
├── preamble.tex              # 导言区（字体、页面、宏包配置）
├── cover.tex                 # 封面
├── abstract.tex              # 摘要（中英文）
├── chapters/
│   ├── chap01.tex            # 第一章
│   ├── chap02.tex            # 第二章
│   └── chap03.tex            # ...按需生成
├── figures/
│   ├── chap01/               # 按章节组织图片
│   │   ├── fig1.png
│   │   └── fig2.pdf
│   └── chap02/
├── tables/                   # 表格（如果独立管理）
├── references.bib            # 参考文献库
└── template/
    └── thesis.cls            # 模板样式文件（用户上传或生成的）
```

**main.tex 极简编排**：

```latex
\documentclass{template/thesis}
\input{preamble}

\begin{document}
\input{cover}
\input{abstract}
\tableofcontents
\input{chapters/chap01}
\input{chapters/chap02}
\input{chapters/chap03}
\bibliography{references}
\end{document}
```

**设计原则**：

- 正文与资源分离：章节文件只含文本内容，图片统一放 `figures/` 按章节归类
- 章节独立：每章一个 `.tex` 文件，前端编辑器中每个"章节"块对应一个文件
- 配置集中：字体、字号、页边距等全局设定集中在 `preamble.tex`
- 模板可替换：`.cls` 文件独立存放，切换模板只需替换这一个文件

## 四、模板的两条路径

### 路径一：上传现成 LaTeX 模板

```
用户上传 .zip（含 .cls/.sty/示例 .tex 等）
      │
      ▼
  ┌──────────┐
  │ 识别主文件结构 │  ← 找到 main.tex，识别 \input{} 的章节结构
  └───┬──────┘
      ▼
  ┌──────────┐
  │ 整理编译文件  │  ← 按标准目录重组：chapters/、figures/、main.tex
  └───┬──────┘
      ▼
  ┌──────────┐
  │ 对接编辑器   │  ← 前端根据章节结构生成对应的编辑区域
  └──────────┘
```

- 模板本身**原样保留**，不做任何修改
- 只整理用户内容的填充位置：哪些是章节入口、图片放哪里
- 编译时用模板自带的 `.cls` 和配置

### 路径二：粘贴格式规范文本 → LLM 生成模板

```
粘贴格式规范文本（如"标题：黑体三号加粗居中..."）
      │
      ▼
  ┌────────┐
  │ LLM 解析  │  ← 理解自然语言描述的格式要求
  └───┬────┘
      ▼
  ┌────────┐
  │ 生成配置   │  ← 输出结构化 config.json
  └───┬────┘
      ▼
  ┌────────┐
  │ 前端回显   │  ← 表单展示解析结果，用户确认/微调
  └───┬────┘
      ▼
  ┌────────┐
  │ 生成模板   │  ← 根据确认后的配置生成 .cls + preamble.tex
  └────────┘
```

两条路径最终汇入同一个标准项目结构，编辑器和编译流程无需区分模板来源。

## 五、大模型集成

### 配置方式

前端设置页面，用户填写：

- API URL（如 `https://api.deepseek.com`）
- API Key
- 模型名称（如 `deepseek-chat`）

配置存储在本地（`localStorage`），不上传到任何服务器。支持"测试连接"功能。

### 应用场景

| 场景 | 触发方式 | 功能 |
|------|---------|------|
| 写作辅助 | 编辑器内选中文字 → 浮动菜单 | 润色、续写、缩写、翻译、生成摘要 |
| 模板生成 | 粘贴格式规范文本 → 点击"智能解析" | 解析自然语言格式描述 → config.json → .cls |

### 写作辅助交互流程

1. 用户在编辑器中选中一段文字
2. 弹出浮动菜单：润色 / 续写 / 缩写 / 中英互译
3. 后端将选中文字 + 指令发给大模型
4. 返回结果显示在编辑器中，用户选择接受或放弃

### 后端统一协议

```python
POST {user_configured_url}/v1/chat/completions
Headers: Authorization: Bearer {user_api_key}
Body: {"model": "...", "messages": [...]}
```

## 六、前端编辑器设计

### 工具栏

```
┌──────────────────────────────────────────────────────────┐
│ [块类型 ▼] │ [字体 ▼] │ [字号 ▼] │ B  I  U │ [对齐 ▼] │ [生成PDF] │
└──────────────────────────────────────────────────────────┘
```

- 块类型：一级标题、二级标题、三级标题、正文、摘要、参考文献
- 字体：宋体、黑体、楷体、仿宋、Times New Roman + 自定义输入
- 字号：三号、小三、四号、小四、五号 + 自定义输入

### 编辑区域

```
┌──────────────────────────────────┐
│ 章节导航侧边栏  │   编辑主区域         │
│                │                    │
│  ▸ 封面        │  [当前章节内容]       │
│  ▸ 摘要        │                    │
│  ▸ 第一章 绪论  │  用户在此书写/粘贴    │
│  ▸ 第二章 ...  │  内容，工具栏控制格式  │
│  ▸ 第三章 ...  │                    │
│  ▸ 参考文献     │                    │
│                │                    │
│  [+ 添加章节]   │                    │
└──────────────────────────────────┘
```

- 左侧章节导航对应 `chapters/chap01.tex`、`chap02.tex` 等文件
- 点击章节切换编辑区域内容
- 图片插入时自动归入对应章节的 `figures/chapXX/` 目录
- 添加/删除/排序章节，`main.tex` 的 `\input{}` 自动同步更新

## 七、API 设计

```
POST   /api/compile              # 编译生成 PDF
  请求：{ document: JSON, template_id: string }
  响应：{ pdf_url: string }

GET    /api/preview/{task_id}     # 获取生成的 PDF 文件
  响应：PDF 文件流

POST   /api/template/upload       # 上传 LaTeX 模板
  请求：multipart/form-data (.zip)
  响应：{ template_id, chapters_structure }

POST   /api/template/generate     # 粘贴格式规范 → LLM 生成模板
  请求：{ format_text: string }
  响应：{ config: JSON }

POST   /api/template/confirm      # 用户确认配置后生成 .cls
  请求：{ config: JSON }
  响应：{ template_id }

POST   /api/llm/chat              # 写作辅助（透传大模型）
  请求：{ text: string, action: "polish"|"continue"|"summarize"|"translate" }
  响应：{ result: string }

POST   /api/llm/config            # 保存大模型配置
  请求：{ url, api_key, model_name }

GET    /api/llm/test              # 测试大模型连接
  响应：{ status: "ok"|"error", message }
```

### 文档 JSON 结构

```json
{
  "template_id": "uploaded-xxx",
  "global_config": {
    "title": "基于XX的XX研究",
    "author": "张三",
    "university": "XX大学"
  },
  "chapters": [
    {
      "id": "chap01",
      "title": "绪论",
      "blocks": [
        { "type": "heading2", "content": "研究背景", "font": "黑体", "size": "小三" },
        { "type": "paragraph", "content": "近年来...", "font": "宋体", "size": "小四" },
        { "type": "image", "src": "fig1.png", "caption": "系统架构图" }
      ]
    }
  ]
}
```

## 八、项目源码结构

```
wotex/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Editor/          # TipTap 编辑器 + 自定义节点
│   │   │   ├── Toolbar/         # 工具栏（块类型/字体/字号）
│   │   │   ├── Sidebar/         # 章节导航侧边栏
│   │   │   ├── PdfPreview/      # PDF 在线预览
│   │   │   ├── TemplateManager/ # 模板上传/格式规范粘贴
│   │   │   └── LlmConfig/      # 大模型配置面板
│   │   ├── hooks/               # 自定义 hooks
│   │   ├── types/               # TypeScript 类型定义
│   │   └── App.tsx
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── api/                 # 路由层
│   │   │   ├── compile.py
│   │   │   ├── template.py
│   │   │   └── llm.py
│   │   ├── services/            # 业务逻辑
│   │   │   ├── latex_generator.py   # JSON → .tex 文件生成
│   │   │   ├── compiler.py          # 调用 xelatex 编译
│   │   │   ├── template_parser.py   # 上传模板解析整理
│   │   │   └── llm_client.py        # 大模型调用（OpenAI 协议）
│   │   ├── models/              # 数据模型
│   │   └── main.py
│   └── requirements.txt
├── templates/                   # 模板存储目录
│   └── default/                 # 内置默认论文模板
├── output/                      # 编译输出目录
└── README.md
```

## 九、MVP 范围与迭代路线

### MVP（v0.1）包含

- TipTap 编辑器 + 工具栏（块类型、字体、字号）
- 章节导航侧边栏，支持添加/删除/切换章节
- 内置一套默认论文模板
- 上传 LaTeX 模板 → 整理结构 → 对接编辑器
- JSON → LaTeX 生成 → XeLaTeX 编译 → PDF
- 在线预览 + 下载 PDF
- 大模型配置面板（URL + Key + 模型名）
- 写作辅助（选中文字 → 润色/续写/缩写/翻译）

### MVP 不包含

- 粘贴格式规范生成模板（v0.2）
- 所见即所得模板编辑器（v0.3）
- 用户系统 / 云存储
- Docker 容器化部署
- 多协议大模型适配

### 迭代路线

| 阶段 | 内容 |
|------|------|
| v0.1 | MVP 核心功能上线 |
| v0.2 | 粘贴格式规范 → LLM 解析 → 生成模板 |
| v0.3 | 表单式模板配置器（可视化调整格式参数） |
| v0.4 | TeX Live 安装自动化 / Docker 容器化 |
| v0.5 | 扩展块类型（列表、表格、代码块、脚注等） |
