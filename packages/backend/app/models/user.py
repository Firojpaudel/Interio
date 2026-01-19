import uuid
from typing import Any, Dict

from sqlalchemy import JSON, Column, String
from sqlalchemy.dialects.postgresql import UUID

from app.core.database import Base
from app.core.config import LLMConfig


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True)
    llm_config = Column(JSON, default=LLMConfig().model_dump)
    style_profile = Column(JSON, default=dict)
    budget_range = Column(JSON, default=lambda: {"min": 0, "max": 10000})

    def llm_cfg(self) -> Dict[str, Any]:
        return self.llm_config or LLMConfig().model_dump()
