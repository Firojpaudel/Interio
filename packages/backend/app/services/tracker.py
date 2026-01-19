from datetime import datetime

from sqlalchemy import insert

from app.core.database import async_session
from app.models.interaction import Interaction
from app.services.personalization import update_user_preferences


class InteractionTracker:
    @staticmethod
    async def track_event(
        user_id: str,
        event_type: str,
        product_id: str | None = None,
        metadata: dict | None = None,
    ):
        metadata = metadata or {}
        async with async_session() as session:
            await session.execute(
                insert(Interaction).values(
                    user_id=user_id,
                    event_type=event_type,
                    product_id=product_id,
                    event_metadata=metadata,
                    timestamp=datetime.utcnow(),
                )
            )
            await session.commit()

        if event_type in {"purchase", "like", "dislike"}:
            update_user_preferences.delay(user_id)
