from openai import AsyncOpenAI

from app.models.llm import LlmConfigModel

SYSTEM_PROMPTS = {
    "polish": (
        "你是一位资深中文学术编辑。你的任务：\n"
        "1. 改进语法、清晰度、简洁性和学术风格\n"
        "2. 保持作者的原始含义和论证逻辑\n"
        "3. 只返回润色后的文本，不包含解释\n"
        "4. 如果原文已经写得很好，原样返回"
    ),
    "continue": (
        "你是一个学术论文写作助手。请根据以下文本的上下文和风格，"
        "续写一段内容。保持术语一致性和论证逻辑连贯。只返回续写的文本。"
    ),
    "summarize": (
        "你是一个学术论文摘要生成助手。请为以下文本生成一段简洁的摘要，"
        "突出核心观点和关键发现。只返回摘要文本。"
    ),
    "translate": (
        "你是一位科学翻译专家。如果以下文本是中文，请翻译为学术英文；"
        "如果是英文，请翻译为学术中文。使用领域标准术语，确保自然的目标语言表达。"
        "只返回翻译结果。"
    ),
}


def _get_client(config: LlmConfigModel) -> AsyncOpenAI:
    return AsyncOpenAI(
        api_key=config.api_key,
        base_url=f"{config.url.rstrip('/')}/v1",
    )


async def chat_completion(config: LlmConfigModel, text: str, action: str) -> str:
    """调用大模型进行写作辅助（非流式，会话级透传配置）。"""
    system_prompt = SYSTEM_PROMPTS.get(action)
    if not system_prompt:
        raise ValueError(f"不支持的操作: {action}")

    client = _get_client(config)
    response = await client.chat.completions.create(
        model=config.model_name,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": text},
        ],
        temperature=0.7,
    )
    return response.choices[0].message.content


async def chat_completion_stream(config: LlmConfigModel, text: str, action: str):
    """调用大模型进行写作辅助（流式 SSE，会话级透传配置）。"""
    system_prompt = SYSTEM_PROMPTS.get(action)
    if not system_prompt:
        raise ValueError(f"不支持的操作: {action}")

    client = _get_client(config)
    stream = await client.chat.completions.create(
        model=config.model_name,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": text},
        ],
        temperature=0.7,
        stream=True,
    )
    async for chunk in stream:
        if chunk.choices[0].delta.content:
            yield chunk.choices[0].delta.content


async def test_connection(config: LlmConfigModel) -> dict:
    """测试大模型连接是否可用。"""
    try:
        result = await chat_completion(config, "你好", "polish")
        return {"status": "ok", "message": "连接成功"}
    except Exception as e:
        return {"status": "error", "message": str(e)}
