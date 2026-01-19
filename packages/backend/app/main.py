from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import chat, products, track, users, vision
from app.core.config import get_settings
from app.services.vector_store import VectorStore

settings = get_settings()
vector_store = VectorStore()
vector_store.ensure_collections()

app = FastAPI(title="AI Shopping Assistant")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(users.router, prefix="/api")
app.include_router(chat.router, prefix="/api")
app.include_router(vision.router, prefix="/api")
app.include_router(products.router, prefix="/api")
app.include_router(track.router, prefix="/api")


@app.get("/health")
async def health():
    return {"status": "ok"}
