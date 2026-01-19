import uuid
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select

from app.core.database import get_session
from app.core.llm_router import get_completion
from app.models.user import User

router = APIRouter()


class LLMConfigUpdate(BaseModel):
    provider: str
    model: str
    api_key: str | None = None
    api_base: str | None = None
    temperature: float | None = 0.7
    max_tokens: int | None = 2000


@router.post("/users/llm-config")
async def update_llm_config(config: LLMConfigUpdate, user_id: uuid.UUID, session=Depends(get_session)):
    user = (
        await session.execute(select(User).where(User.id == user_id))
    ).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    # Validate key with lightweight echo
    try:
        response = await get_completion(
            messages=[{"role": "user", "content": "hello"}],
            user_config=config.model_dump(),
            stream=False,
        )
        if not response:
            raise ValueError("LLM returned no response")
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Invalid LLM config: {exc}") from exc

    user.llm_config = config.model_dump()
    await session.commit()
    return {"status": "success", "message": f"Using {config.provider} - {config.model}"}
