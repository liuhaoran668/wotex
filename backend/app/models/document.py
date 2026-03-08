from pydantic import BaseModel
from typing import Any


class Chapter(BaseModel):
    id: str
    title: str
    content: dict[str, Any]


class GlobalConfig(BaseModel):
    title: str = ""
    author: str = ""
    university: str = ""


class CompileRequest(BaseModel):
    template_id: str = "default"
    global_config: GlobalConfig
    chapters: list[Chapter]
