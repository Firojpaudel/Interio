from __future__ import annotations

from datetime import datetime, timedelta
from typing import List

import numpy as np
from celery import Celery
from qdrant_client import models
from sqlalchemy import select

from app.core.config import get_settings
from app.core.database import async_session
from app.models.interaction import Interaction
from app.models.user import User
from app.services.vector_store import VectorStore

settings = get_settings()
celery_app = Celery("personalization", broker=settings.redis_url)


@celery_app.task
def update_user_preferences(user_id: str):
    """Background task to update user's preference vector."""
    import asyncio

    asyncio.run(_async_update(user_id))


async def _async_update(user_id: str):
    async with async_session() as session:
        since = datetime.utcnow() - timedelta(days=30)
        interactions = (
            await session.execute(
                select(Interaction).where(
                    Interaction.user_id == user_id, Interaction.timestamp >= since
                )
            )
        ).scalars().all()

        if len(interactions) < 3:
            return

        weights_map = {
            "purchase": 3.0,
            "like": 2.0,
            "add_to_cart": 1.5,
            "view": 0.3,
            "dislike": -2.0,
        }

        vector_store = VectorStore()
        product_vectors: List[list] = []
        interaction_weights: List[float] = []

        for interaction in interactions:
            if interaction.product_id:
                product = vector_store.client.retrieve(
                    collection_name="products", ids=[interaction.product_id]
                )
                if product:
                    product_vectors.append(product[0].vector)
                    interaction_weights.append(weights_map.get(interaction.event_type, 0.5))

        if not product_vectors:
            return

        vectors_array = np.array(product_vectors)
        weights_array = np.array(interaction_weights)
        preference_vector = np.average(vectors_array, axis=0, weights=weights_array)
        preference_vector = preference_vector / np.linalg.norm(preference_vector)

        vector_store.client.upsert(
            collection_name="user_preferences",
            points=[
                models.PointStruct(
                    id=user_id,
                    vector=preference_vector.tolist(),
                    payload={
                        "last_updated": datetime.utcnow().isoformat(),
                        "interaction_count": len(interactions),
                    },
                )
            ],
        )

        style_profile = _extract_style_profile(vector_store, interactions)
        await session.execute(
            select(User).where(User.id == user_id).execution_options(synchronize_session="fetch")
        )
        await session.execute(
            User.__table__.update()
            .where(User.id == user_id)
            .values(style_profile=style_profile, preferences_updated_at=datetime.utcnow())
        )
        await session.commit()


def _extract_style_profile(vector_store: VectorStore, interactions: List[Interaction]):
    style_counts: dict[str, int] = {}
    color_counts: dict[str, int] = {}
    category_counts: dict[str, int] = {}

    for interaction in interactions:
        if interaction.product_id and interaction.event_type in {"purchase", "like"}:
            product = vector_store.client.retrieve(
                collection_name="products", ids=[interaction.product_id]
            )
            if not product:
                continue
            payload = product[0].payload or {}
            for tag in payload.get("style_tags", []):
                style_counts[tag] = style_counts.get(tag, 0) + 1
            for color in payload.get("colors", []):
                color_counts[color] = color_counts.get(color, 0) + 1
            category = payload.get("category")
            if category:
                category_counts[category] = category_counts.get(category, 0) + 1

    return {
        "favorite_styles": sorted(style_counts, key=style_counts.get, reverse=True)[:5],
        "favorite_colors": sorted(color_counts, key=color_counts.get, reverse=True)[:5],
        "favorite_categories": sorted(category_counts, key=category_counts.get, reverse=True)[:3],
    }
