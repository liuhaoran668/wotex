from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.api.compile import router as compile_router
from app.api.template import router as template_router
from app.api.llm import router as llm_router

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


app.include_router(compile_router)
app.include_router(template_router)
app.include_router(llm_router)


@app.get("/api/health")
async def health():
    return {"status": "ok"}
