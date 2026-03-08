import asyncio
import os
import re
import logging

logger = logging.getLogger(__name__)

# 常见 LaTeX 错误的中文友好提示
ERROR_PATTERNS = {
    r"! LaTeX Error: File `(.+)\' not found":
        "缺少文件：{}。请确认文件路径正确或安装对应的 LaTeX 宏包。",
    r"! Font .+ not found":
        "字体未找到。请检查字体是否已安装，或改用 fontset=fandol。",
    r"! Undefined control sequence":
        "未定义的命令。可能缺少 \\usepackage 或命令拼写有误。",
    r"! Missing \$ inserted":
        "数学模式错误。文本中可能包含未转义的 $、_ 或 ^ 字符。",
}


def humanize_error(error_line: str) -> str:
    """将 LaTeX 错误转换为用户友好的中文提示"""
    for pattern, message in ERROR_PATTERNS.items():
        match = re.search(pattern, error_line)
        if match:
            return message.format(*match.groups()) if match.groups() else message
    return f"编译错误：{error_line}"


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
        for line in log_content.split("\n"):
            if line.startswith("!") or ":" in line and "Error" in line:
                errors.append(humanize_error(line.strip()))
        error_msg = "\n".join(errors[:5]) if errors else "编译失败，请检查 LaTeX 源文件"
        logger.error(f"latexmk compilation failed:\n{log_content[-2000:]}")
        raise RuntimeError(error_msg)

    pdf_path = os.path.join(project_dir, "main.pdf")
    if not os.path.exists(pdf_path):
        raise FileNotFoundError("PDF not generated after compilation")

    return pdf_path
