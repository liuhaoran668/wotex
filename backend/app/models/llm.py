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
