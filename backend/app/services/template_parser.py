import os
import re
import uuid
import zipfile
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
