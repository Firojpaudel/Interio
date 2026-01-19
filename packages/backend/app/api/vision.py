from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from app.agents.vision_agent import VisionAgent
from app.services.vector_store import VectorStore
from app.core.llm_router import generate_image_with_google
import json
import urllib.parse

router = APIRouter()
vector_store = VectorStore() # Should use dependency injection in production

@router.post("/generate-from-sketch")
async def generate_from_sketch(
    file: UploadFile = File(...),
    prompt: str = "A realistic modern interior design"
):
    """
    Convert a hand-drawn sketch into a realistic room visualization using AI.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    # In a real implementation, this would call Stable Diffusion XL ControlNet (Canny/Scribble).
    # Since we are mocking for the hackathon/demo, we use a curated list of high-end design inspirations
    # that match current 2024-2025 interior design trends (Biophilic, Japandi, Sustainable Luxe).
    
    # Map keywords to high-quality Unsplash source images
    design_styles = {
        "minimalist": "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?q=80&w=1200",
        "industrial": "https://images.unsplash.com/photo-1615529182904-14819c35db37?q=80&w=1200",
        "boho": "https://images.unsplash.com/photo-1522444196651-d959e38e69d7?q=80&w=1200",
        "luxury": "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1200",
        "scandinavian": "https://images.unsplash.com/photo-1556228453-efd6c1ff04f6?q=80&w=1200",
        "modern": "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?q=80&w=1200",
        "biophilic": "https://images.unsplash.com/photo-1586023492125-27b2c045efd7?q=80&w=1200",
        "classic": "https://images.unsplash.com/photo-1616486338812-3dadae4b4f9d?q=80&w=1200",
        "eclectic": "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?q=80&w=1200",
        "default": "https://images.unsplash.com/photo-1631679706909-1844bbd07221?q=80&w=1200"
    }

    generated_url = design_styles["default"]
    
    p_lower = prompt.lower()
    for style, url in design_styles.items():
        if style in p_lower:
            generated_url = url
            break
            
    return {
        "original_sketch_received": True,
        "generated_image_url": generated_url,
        "prompt_used": prompt
    }

@router.post("/analyze-room")
async def analyze_room_endpoint(file: UploadFile = File(...)):
    """
    Analyze uploaded room image using VisionAgent (Claude/GPT-4o) and recommend products.
    """
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    image_bytes = await file.read()
    
    # 1. Analyze Room
    agent = VisionAgent()
    # In a real app, pass user_config from DB
    analysis = await agent.analyze_room(image_bytes)
    
    if "error" in analysis:
        return analysis

    # Generate a unique visualization using a generative model (via Pollinations.ai)
    # This provides a unique, AI-generated room concept based on the analysis
    
    room_type = analysis.get("room_type", "Living Room")
    style = analysis.get("style", "Modern")
    colors = " ".join(analysis.get("colors", []))
    
    # Construct a descriptive prompt for generation
    rec_text = ", ".join(analysis.get("product_recommendations", []))
    # Make prompt highly detailed and explicit about furniture
    gen_prompt = f"professional interior design photograph, {style} {room_type}, featuring prominent {rec_text}, {colors} color palette, soft daylight, hq, 4k, award winning interior design, detailed furniture textures"
    
    # Try Google Image Gen first (Imagen 3 via Gemini API)
    # This keeps everything within the user's preferred ecosystem
    visualization_url = await generate_image_with_google(gen_prompt)
    
    if not visualization_url:
        print("Google Image Gen failed or not configured, falling back to Pollinations")
        encoded_prompt = urllib.parse.quote(gen_prompt)
        # Use Pollinations AI for free generation (no API key needed)
        visualization_url = f"https://image.pollinations.ai/prompt/{encoded_prompt}?width=1280&height=720&nologo=true&seed={hash(gen_prompt)}&model=flux&enhance=true"
    
    analysis["visualization_url"] = visualization_url

    products = []
    
    # Extract style and recommendations from analysis
    style = analysis.get("style", "")
    recommendations = analysis.get("product_recommendations", [])
    
    # Search for each recommended category + style
    for category in recommendations:
        try:
            query = f"{style} {category}"
            results = await vector_store.hybrid_search(
                query=query, 
                user_id="anon", 
                limit=2
            )
            
            # Format results
            for r in results:
                products.append({
                    "id": r.id,
                    "score": r.score,
                    **r.payload
                })
        except Exception as e:
            print(f"Search failed for {category}: {e}")
            
    return {
        "analysis": analysis,
        "visualization_url": visualization_url,
        "recommended_products": products
    }
