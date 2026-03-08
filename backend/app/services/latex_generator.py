import os
import shutil
from typing import Any

from jinja2 import Environment, FileSystemLoader

from app.models.document import CompileRequest

TEMPLATES_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "templates")
OUTPUT_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "..", "output")


def _escape_latex(text: str) -> str:
    """转义 LaTeX 特殊字符，防止用户输入导致编译错误。"""
    if not isinstance(text, str):
        return str(text)
    replacements = {
        "&": r"\&",
        "%": r"\%",
        "$": r"\$",
        "#": r"\#",
        "_": r"\_",
        "{": r"\{",
        "}": r"\}",
        "~": r"\textasciitilde{}",
        "^": r"\textasciicircum{}",
        "\\": r"\textbackslash{}",
    }
    # 先替换反斜杠，再替换其他字符
    text = text.replace("\\", replacements["\\"])
    for char, replacement in replacements.items():
        if char != "\\":
            text = text.replace(char, replacement)
    return text


def serialize_tiptap_json_to_latex(content: dict[str, Any]) -> str:
    """将 TipTap JSON 文档结构转换为 LaTeX 文本。

    TipTap JSON 格式为 { "type": "doc", "content": [...] }，
    每个节点有 type 和可选的 content / text / marks 字段。
    """
    if not content or "content" not in content:
        return ""
    return _render_nodes(content["content"])


def _render_nodes(nodes: list[dict[str, Any]]) -> str:
    """递归渲染节点列表。"""
    parts: list[str] = []
    for node in nodes:
        parts.append(_render_node(node))
    return "\n".join(parts)


def _render_node(node: dict[str, Any]) -> str:
    """渲染单个 TipTap 节点为 LaTeX。"""
    node_type = node.get("type", "")
    content = node.get("content", [])

    if node_type == "paragraph":
        text = _render_inline(content)
        return f"{text}\n" if text else ""

    if node_type == "heading":
        level = node.get("attrs", {}).get("level", 2)
        text = _render_inline(content)
        # 映射为 LaTeX 层级（chapter 级由外层模板处理，这里从 section 开始）
        commands = {1: "section", 2: "subsection", 3: "subsubsection"}
        cmd = commands.get(level, "subsubsection")
        return f"\\{cmd}{{{text}}}"

    if node_type == "bulletList":
        items = "\n".join(_render_node(child) for child in content)
        return f"\\begin{{itemize}}\n{items}\n\\end{{itemize}}"

    if node_type == "orderedList":
        items = "\n".join(_render_node(child) for child in content)
        return f"\\begin{{enumerate}}\n{items}\n\\end{{enumerate}}"

    if node_type == "listItem":
        inner = _render_nodes(content).strip()
        return f"\\item {inner}"

    if node_type == "blockquote":
        inner = _render_nodes(content).strip()
        return f"\\begin{{quote}}\n{inner}\n\\end{{quote}}"

    if node_type == "codeBlock":
        text = _render_inline(content)
        return f"\\begin{{verbatim}}\n{text}\n\\end{{verbatim}}"

    if node_type == "hardBreak":
        return "\\\\"

    if node_type == "horizontalRule":
        return "\\noindent\\rule{\\textwidth}{0.4pt}"

    if node_type == "image":
        src = node.get("attrs", {}).get("src", "")
        alt = node.get("attrs", {}).get("alt", "")
        return (
            f"\\begin{{figure}}[htbp]\n"
            f"\\centering\n"
            f"\\includegraphics[width=0.8\\textwidth]{{{src}}}\n"
            f"\\caption{{{_escape_latex(alt)}}}\n"
            f"\\end{{figure}}"
        )

    if node_type == "table":
        return _render_table(node)

    # 未知节点类型：尝试递归渲染其 content
    if content:
        return _render_nodes(content)
    return ""


def _render_inline(nodes: list[dict[str, Any]]) -> str:
    """渲染行内节点列表（text + marks）。"""
    parts: list[str] = []
    for node in nodes:
        if node.get("type") == "text":
            text = _escape_latex(node.get("text", ""))
            marks = node.get("marks", [])
            for mark in marks:
                mark_type = mark.get("type", "")
                if mark_type == "bold":
                    text = f"\\textbf{{{text}}}"
                elif mark_type == "italic":
                    text = f"\\textit{{{text}}}"
                elif mark_type == "code":
                    text = f"\\texttt{{{text}}}"
                elif mark_type == "underline":
                    text = f"\\underline{{{text}}}"
                elif mark_type == "strike":
                    text = f"\\sout{{{text}}}"
            parts.append(text)
        elif node.get("type") == "hardBreak":
            parts.append("\\\\")
        else:
            # 嵌套行内节点
            inner = node.get("content", [])
            if inner:
                parts.append(_render_inline(inner))
    return "".join(parts)


def _render_table(node: dict[str, Any]) -> str:
    """渲染 TipTap 表格节点为 LaTeX tabular。"""
    rows = node.get("content", [])
    if not rows:
        return ""

    # 计算列数
    first_row = rows[0].get("content", [])
    col_count = len(first_row)
    col_spec = "|".join(["c"] * col_count)

    lines: list[str] = []
    lines.append(f"\\begin{{tabular}}{{|{col_spec}|}}")
    lines.append("\\hline")

    for row in rows:
        cells = row.get("content", [])
        cell_texts: list[str] = []
        for cell in cells:
            cell_content = cell.get("content", [])
            cell_texts.append(_render_nodes(cell_content).strip())
        lines.append(" & ".join(cell_texts) + " \\\\")
        lines.append("\\hline")

    lines.append("\\end{tabular}")
    return "\n".join(lines)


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
    env.filters["escape_latex"] = _escape_latex

    context = {
        "global_config": request.global_config.model_dump(),
        "chapters": [ch.model_dump(exclude={"content"}) for ch in request.chapters],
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
    for chapter in request.chapters:
        chapter_template = env.get_template("chapter.tex.j2")
        chapter_latex = serialize_tiptap_json_to_latex(chapter.content)
        chapter_content = chapter_template.render(chapter_latex=chapter_latex)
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
