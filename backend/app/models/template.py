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
