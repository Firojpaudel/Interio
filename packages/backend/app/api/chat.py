import uuid
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.agents.shopping_agent import ShoppingAgent
from app.core.database import db_session
from app.core.llm_router import get_completion
from app.models.user import User
from app.services.vector_store import VectorStore

router = APIRouter()
vector_store = VectorStore()
agent = ShoppingAgent(vector_store)


async def _get_user_preferences(user_id: str, session, client_config: dict = None):
    """Get user preferences, merging database config with client-provided config."""
    prefs = {}
    
    # Try to get from database (may not exist)
    try:
        user = (
            await session.execute(select(User).where(User.id == uuid.UUID(user_id)))
        ).scalar_one_or_none()
        if user:
            prefs = {"llm_config": user.llm_config, "disliked_products": []} | (user.style_profile or {})
    except Exception:
        pass  # Database tables may not exist yet
    
    # Client-provided config overrides database config
    if client_config:
        prefs["llm_config"] = client_config
    
    return prefs


@router.websocket("/ws/chat/{user_id}")
async def chat_websocket(websocket: WebSocket, user_id: str, session=Depends(db_session)):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_json()
            message = data.get("message")
            session_id = data.get("session_id")
            
            # Get LLM config from client (extension settings)
            client_llm_config = data.get("llm_config")
            
            # Get user browsing context from client
            user_context = data.get("user_context", "")
            
            # Get image if present
            image = data.get("image")
            
            # Merge preferences
            user_prefs = await _get_user_preferences(user_id, session, client_llm_config)
            
            # Add browsing context to message for personalization
            enhanced_message = message
            if user_context:
                enhanced_message = f"{message}\n\n[User browsing context: {user_context}]"

            try:
                async for event in agent.run(enhanced_message, user_id, session_id, user_prefs, image=image):
                    # Handle the single response from optimized agent
                    if "process_and_respond" in event:
                        response_data = event["process_and_respond"]
                        
                        # Send text stream/chunks
                        if "messages" in response_data and response_data["messages"]:
                            content = response_data["messages"][-1].get("content", "")
                            if content:
                                await websocket.send_json({"type": "token", "content": content})
                        
                        # Send generated image if available
                        if "generated_image" in response_data and response_data["generated_image"]:
                             await websocket.send_json({
                                 "type": "image", 
                                 "url": response_data["generated_image"],
                                 "alt": "AI Generated Visualization"
                             })

                        # Send products cards if available
                        if "products" in response_data and response_data["products"]:
                             await websocket.send_json({
                                 "type": "products", 
                                 "products": response_data["products"]
                             })

                await websocket.send_json({"type": "done"})
            except Exception as e:
                import traceback
                print(f"Error processing message: {e}")
                traceback.print_exc()
                
                error_msg = str(e)
                if "429" in error_msg or "quota" in error_msg.lower() or "rate" in error_msg.lower():
                    await websocket.send_json({
                        "type": "error",
                        "message": "API quota exceeded. Please try a different provider in settings or wait a few minutes."
                    })
                else:
                    await websocket.send_json({
                        "type": "error",
                        "message": f"Error: {error_msg[:100]}"
                    })
    except WebSocketDisconnect:
        return
