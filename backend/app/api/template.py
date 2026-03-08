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
