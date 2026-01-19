from __future__ import annotations

from typing import Any, Dict, List, Optional

import numpy as np
from fastembed import TextEmbedding
from qdrant_client import QdrantClient, models

from app.core.config import get_settings

settings = get_settings()


class VectorStore:
    """Wrapper around Qdrant with hybrid search + personalization hooks."""

    def __init__(self):
        self.client = QdrantClient(url=settings.qdrant_url, api_key=settings.qdrant_api_key)
        self._embedding_model = None

    @property
    def embedding_model(self):
        if self._embedding_model is None:
            self._embedding_model = TextEmbedding(model_name=settings.embedding_model)
        return self._embedding_model

    def ensure_collections(self):
        if not self.client.collection_exists("products"):
            self.client.create_collection(
                collection_name="products",
                vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE),
            )
            self.client.create_payload_index(
                collection_name="products",
                field_name="price",
                field_schema=models.PayloadSchemaType.FLOAT,
            )
            self.client.create_payload_index(
                collection_name="products",
                field_name="category",
                field_schema=models.PayloadSchemaType.KEYWORD,
            )

        if not self.client.collection_exists("user_preferences"):
            self.client.create_collection(
                collection_name="user_preferences",
                vectors_config=models.VectorParams(size=384, distance=models.Distance.COSINE),
            )

    async def index_product(self, product: Dict[str, Any]):
        text = f"{product['name']} {product['description']} {' '.join(product.get('style_tags', []))}"
        embedding = list(self.embedding_model.embed([text]))[0]
        self.client.upsert(
            collection_name="products",
            points=[
                models.PointStruct(
                    id=product["id"],
                    vector=embedding.tolist(),
                    payload={
                        "name": product["name"],
                        "price": product["price"],
                        "category": product["category"],
                        "style_tags": product.get("style_tags", []),
                        "colors": product.get("colors", []),
                        "image_url": product.get("image_url"),
                        "in_stock": product.get("in_stock", True),
                    },
                )
            ],
        )

    async def hybrid_search(
        self,
        query: str,
        user_id: str,
        filters: Optional[Dict[str, Any]] = None,
        limit: int = 12,
    ):
        filters = filters or {}
        query_vector = list(self.embedding_model.embed([query]))[0]

        must_conditions: List[models.FieldCondition] = []
        if filters.get("max_price"):
            must_conditions.append(
                models.FieldCondition(
                    key="price", range=models.Range(lte=float(filters["max_price"]))
                )
            )
        if filters.get("category"):
            must_conditions.append(
                models.FieldCondition(
                    key="category", match=models.MatchValue(value=filters["category"])
                )
            )
        if filters.get("in_stock_only"):
            must_conditions.append(
                models.FieldCondition(key="in_stock", match=models.MatchValue(value=True))
            )

        search_results = self.client.search(
            collection_name="products",
            query_vector=query_vector.tolist(),
            query_filter=models.Filter(must=must_conditions) if must_conditions else None,
            limit=limit * 2,
        )

        user_prefs = self._get_user_vector(user_id)
        if user_prefs is not None:
            for result in search_results:
                product_vector = np.array(result.vector)
                similarity_to_user = float(np.dot(user_prefs, product_vector))
                result.score = 0.7 * result.score + 0.3 * similarity_to_user
            search_results.sort(key=lambda x: x.score, reverse=True)

        return search_results[:limit]

    def _get_user_vector(self, user_id: str) -> Optional[np.ndarray]:
        # Handle anonymous or invalid UUIDs gracefully
        if not user_id or user_id == "anon":
            return None
            
        try:
             # Validate if it's a real UUID, otherwise Qdrant will throw 400
             import uuid
             uuid.UUID(user_id)
        except ValueError:
             return None

        try:
            pref = self.client.retrieve(
                collection_name="user_preferences", ids=[user_id], with_payload=False
            )
            if pref:
                return np.array(pref[0].vector)
        except Exception as e:
            # Fallback for any other Qdrant retrieval errors
            print(f"Failed to retrieve user vector: {e}")
            pass
            
        return None
