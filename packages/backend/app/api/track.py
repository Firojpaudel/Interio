from fastapi import APIRouter

from app.services.tracker import InteractionTracker

router = APIRouter()


@router.post("/track")
async def track_event(event_type: str, product_id: str | None = None, user_id: str | None = None):
    await InteractionTracker.track_event(
        user_id=user_id or "anon",
        event_type=event_type,
        product_id=product_id,
        metadata={},
    )
    return {"status": "ok"}
