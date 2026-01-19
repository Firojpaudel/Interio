import base64
import json
from app.core.llm_router import get_completion

class VisionAgent:
    def __init__(self):
        pass

    async def analyze_room(self, image_bytes: bytes, user_config: dict | None = None) -> dict:
        """
        Analyze a room image to extract style, colors, and layout suggestions.
        """
        
        # Convert to base64
        base64_image = base64.b64encode(image_bytes).decode('utf-8')
        image_url = f"data:image/jpeg;base64,{base64_image}"

        prompt = """
        You are an expert interior designer and spatial planner. 
        Analyze this room photo for a furniture matching & visualization app.

        Provide the following in strictly valid JSON format:
        1. "room_type": (e.g., Living Room, Bedroom)
        2. "style": (e.g., Minimalist, Industrial, Boho)
        3. "colors": List of 3-5 dominant hex color codes found in the room.
        4. "layout_suggestions": A brief string describing where to place new furniture.
        5. "product_recommendations": List of 3 furniture categories that would fit this room (e.g., "Velvet Loveseat", "Oversized Rug").
        6. "lighting_condition": (e.g., Natural, Dim, Artificial)
        
        Do not include markdown formatting (```json). Just the JSON string.
        """

        messages = [
            {
                "role": "user", 
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": image_url}
                    }
                ]
            }
        ]

        # Force a capable vision model if user default is weak/text-only
        # For now, we rely on the router or user_config. 
        # Ideally we'd override 'model' here if we knew which models support vision.
        # But let's assume the user picks a vision model (GPT-4o, Claude 3.5 Sonnet, Gemini Pro Vision).
        
        response = await get_completion(
            messages=messages,
            user_config=user_config,
            stream=False
        )
        
        content = response.choices[0].message.content
        
        # Strip code blocks if present
        clean_content = content.replace("```json", "").replace("```", "").strip()
        
        try:
            return json.loads(clean_content)
        except json.JSONDecodeError:
            return {
                "error": "Failed to parse analysis results",
                "raw": content
            }
