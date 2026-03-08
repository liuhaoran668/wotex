from fastapi import APIRouter, HTTPException
from fastapi.responses import StreamingResponse

from app.models.llm import LlmConfigModel, LlmChatRequest, LlmChatResponse
from app.services.llm_client import (
    chat_completion,
    chat_completion_stream,
    test_connection,
)

router = APIRouter(prefix="/api/llm", tags=["llm"])


@router.post("/test")
async def test_llm(config: LlmConfigModel):
    """测试大模型连接。"""
    result = await test_connection(config)
    return result


@router.post("/chat", response_model=LlmChatResponse)
async def llm_chat(request: LlmChatRequest, config: LlmConfigModel):
    """写作辅助：润色/续写/缩写/翻译（非流式，会话级透传配置）。"""
    try:
        result = await chat_completion(config, request.text, request.action)
        return LlmChatResponse(result=result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"大模型调用失败: {str(e)}")


@router.post("/stream")
async def llm_stream(request: LlmChatRequest, config: LlmConfigModel):
    """写作辅助：流式 SSE 输出，用户实时看到 AI 逐字生成。"""
    async def generate():
        try:
            async for token in chat_completion_stream(config, request.text, request.action):
                yield f"data: {token}\n\n"
            yield "data: [DONE]\n\n"
        except Exception as e:
            yield f"data: [ERROR] {str(e)}\n\n"

    return StreamingResponse(generate(), media_type="text/event-stream")
