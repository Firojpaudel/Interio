from functools import lru_cache
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = Field(default="postgresql+asyncpg://dev:dev123@localhost:5432/shopping")
    redis_url: str = Field(default="redis://localhost:6379/0")
    qdrant_url: str = Field(default="http://localhost:6333")
    qdrant_api_key: str | None = None
    allowed_origins: list[str] = Field(default_factory=lambda: ["*"])
    embedding_model: str = Field(default="BAAI/bge-small-en-v1.5")

    # LLM keys
    anthropic_api_key: str | None = None
    openai_api_key: str | None = None
    gemini_api_key: str | None = None
    deepseek_api_key: str | None = None
    ollama_api_base: str | None = Field(default="http://localhost:11434")

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


class LLMConfig(BaseModel):
    provider: str = "gemini"
    model: str = "gemini-2.5-flash-lite"
    api_key: str | None = None
    api_base: str | None = None
    temperature: float = 0.7
    max_tokens: int = 2000


@lru_cache
def get_settings() -> Settings:
    return Settings()
