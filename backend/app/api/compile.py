import os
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
    pdf_path = os.path.join("output", project_id, "main.pdf")
    if not os.path.exists(pdf_path):
        raise HTTPException(status_code=404, detail="PDF not found")
    return FileResponse(pdf_path, media_type="application/pdf", filename="thesis.pdf")
