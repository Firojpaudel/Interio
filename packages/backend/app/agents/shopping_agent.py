"""
Interio Shopping Agent - Optimized for minimal API calls.

This agent uses a single LLM call to both understand intent AND generate a response,
reducing API quota usage by 50% compared to multi-step approaches.
"""
from __future__ import annotations

import json
import re
from typing import Annotated, TypedDict
import operator
import urllib.parse

from langgraph.graph import StateGraph, END
from langgraph.checkpoint.memory import MemorySaver

from app.core.llm_router import get_completion, generate_image_with_google
from app.services.vector_store import VectorStore
from app.agents.vision_agent import VisionAgent
import base64

class AgentState(TypedDict):
    messages: Annotated[list, operator.add]
    user_id: str
    session_id: str
    products: list
    user_preferences: dict
    response: str
    image: str | None


class ShoppingAgent:
    """
    Optimized shopping agent that uses a single LLM call per user message.
    
    Flow:
    1. Single LLM call to understand intent + generate response
    2. Optional: Search products if needed (no LLM call)
    """
    
    def __init__(self, vector_store: VectorStore):
        self.vector_store = vector_store
        # self.checkpointer = MemorySaver()
        self.memory = {} # Simple in-memory dict for history
        self.vision_agent = VisionAgent()
        # self.graph = self._build_graph() # Removed graph to fix critical error

    # def _build_graph(self):
    #     workflow = StateGraph(AgentState)
    #     workflow.add_node("process_and_respond", self.process_and_respond)
    #     workflow.set_entry_point("process_and_respond")
    #     workflow.add_edge("process_and_respond", END)
    #     return workflow.compile(checkpointer=self.checkpointer)

    async def process_and_respond(self, state: AgentState):
        """
        Single optimized LLM call that:
        1. Understands the user's shopping intent
        2. Generates a helpful response
        
        This reduces API calls from 2 to 1 per user message.
        """
        # Get history from state
        # Filter out system messages if any, keep last 10 for context
        # With manual memory management, 'messages' contains Full History + New Input
        history = state.get("messages", []) or []
        
        # Identify the LAST user message (the trigger)
        # It should be the last one in the list
        last_user_msg = history[-1] if history and history[-1]["role"] == "user" else None
        
        # Fallback if logic mismatch
        if not last_user_msg:
             last_user_msg = next((m for m in reversed(history) if m["role"] == "user"), None)

        user_message_content = last_user_msg["content"] if last_user_msg else ""
        
        user_context = ""
        
        # Extract any user context from the message
        if isinstance(user_message_content, str) and "[User browsing context:" in user_message_content:
            parts = user_message_content.split("[User browsing context:")
            user_message_content = parts[0].strip()
            # Update the message content in history if we wanted to clean it, 
            # but for now we just extract context.
            user_context = parts[1].rstrip("]").strip() if len(parts) > 1 else ""
        
        # Build a comprehensive but concise system prompt
        system_prompt = """You are Interio, a professional and helpful shopping assistant.

Your task: Help the user find products they're looking for accurately and efficiently.

Guidelines:
- Maintain a professional, polite, and helpful tone.
- Keep responses concise (under 80 words).
- If the user asks about products, provide clear recommendations.
- Ask clarifying questions if the request is vague.
- Use bullet points for lists for better readability.
- Do not use emojis unless appropriate for the context (keep it minimal).
- Remember previous context from this conversation."""

        # Add user context if available
        if user_context:
            system_prompt += f"\n\nUser's recent activity: {user_context}"
            
        # Construct conversion history for LLM
        # We need to formats 'state["messages"]' into what get_completion expects
        llm_messages = [{"role": "system", "content": system_prompt}]
        
        # Add history (excluding the very last one which we might reconstruct with image)
        # Actually, let's just use the history as is, but handle the image attachment for the *current* turn.
        
        for msg in history[:-1]:
            if isinstance(msg, dict):
                 llm_messages.append({"role": msg["role"], "content": msg["content"]})
            else:
                 # LangGraph sometimes uses objects, ensure dict
                 llm_messages.append({"role": msg.type, "content": msg.content})

        # Process current message (last one)
        current_content = user_message_content
        if state.get("image"):
             current_content = [
                {"type": "text", "text": user_message_content or "Describe this image"},
                {"type": "image_url", "image_url": {"url": state["image"]}}
            ]
             system_prompt += "\n\nThe user has provided an image. Analyze it to suggest matching furniture or decor."
             # Update system prompt in the list
             llm_messages[0]["content"] = system_prompt
        
        llm_messages.append({"role": "user", "content": current_content})

        # Single LLM call
        products = []
        generated_image = None
        
        # IMAGE ANALYSIS PATH
        if state.get("image"):
            # If image provided, do full visual analysis to get products + before/after
            try:
                # Convert base64 data URL to bytes if needed, but VisionAgent expects bytes usually
                # state["image"] is a data URL string handle it
                img_data = state["image"]
                if img_data.startswith("data:"):
                    header, encoded = img_data.split(",", 1)
                    image_bytes = base64.b64decode(encoded)
                    
                    analysis = await self.vision_agent.analyze_room(image_bytes)
                    
                    # Use analysis to find products
                    if "product_recommendations" in analysis:
                        for rec in analysis["product_recommendations"]:
                             # Find products
                             hits = await self.vector_store.hybrid_search(
                                 query=rec, 
                                 user_id=state["user_id"] or "anon", 
                                 limit=1
                             )
                             for hit in hits:
                                 products.append({
                                     "id": hit.id,
                                     "name": hit.payload.get("name"),
                                     "price": hit.payload.get("price"),
                                     "image_url": hit.payload.get("image_url"),
                                     "style_tags": hit.payload.get("style_tags"),
                                     "description": hit.payload.get("description")
                                 })
            except Exception as e:
                print(f"Error in vision analysis path: {e}")

        response = await get_completion(
            messages=llm_messages,
            user_config=state["user_preferences"].get("llm_config") if state.get("user_preferences") else None,
            stream=False,
        )
        
        response_text = response.choices[0].message.content
        
        # REAL IMAGE GENERATION (Pollinations.ai)
        # If the user provided an image, we'll generate a real transformation based on their request.
        if state.get("image"):
             # Extract intent from user message for the prompt
             user_intent = user_message_content
             if not user_intent or len(user_intent) < 5:
                 user_intent = "modern interior design update"
             
             # Extract explicit product requests (simple keyword check)
             mandatory_items = []
             keywords = ["bed", "sofa", "couch", "table", "chair", "lamp", "rug", "curtains", "desk", "bookshelf"]
             for k in keywords:
                 if k in user_intent.lower():
                     mandatory_items.append(k)
             
             mandatory_prompt = ""
             if mandatory_items:
                 mandatory_prompt = f"featuring prominent {', '.join(mandatory_items)}, "

             # Create a rich prompt
             gen_prompt = f"realistic high quality interior design, {mandatory_prompt}{user_intent}, cinematic lighting, 8k, architectural photography, ultra detailed, photorealistic, interior design magazine style, wide angle lens, cozy atmosphere, highly detailed textures"
             
             # Try Google Image Gen first
             generated_image = await generate_image_with_google(gen_prompt)
             
             if not generated_image:
                 encoded_prompt = urllib.parse.quote(gen_prompt)
                 # Use Pollinations AI (Flux model is often better for realism)
                 generated_image = f"https://image.pollinations.ai/prompt/{encoded_prompt}?width=1280&height=720&nologo=true&seed={hash(gen_prompt)}&model=flux&enhance=true"

        return {
            "messages": [{"role": "assistant", "content": response_text}],
            "response": response_text,
            "generated_image": generated_image,
            "products": products
        }

    async def run(self, user_message: str, user_id: str, session_id: str, user_preferences: dict | None, image: str | None = None):
        """Run the agent with a single optimized LLM call."""
        
        # Load history
        history = self.memory.get(session_id, [])
        
        # Construct new message
        new_message = {"role": "user", "content": user_message}
                
        # We should pass full history + new message.
        full_inputs = history + [new_message]
        
        initial_state = {
            "messages": full_inputs,
            "user_id": user_id,
            "session_id": session_id,
            "user_preferences": user_preferences or {},
            "products": [],
            "response": "",
            "image": image,
        }
        
        # BYPASS LANGGRAPH EXECUTION to fix KeyError: '__start__'
        # Directly call the node function since we only have one node.
        
        # 1. Execute Logic
        result = await self.process_and_respond(initial_state)
        
        # 2. Update Memory
        if "messages" in result and result["messages"]:
             assistant_msg = result["messages"][0]
             if session_id not in self.memory: self.memory[session_id] = []
             self.memory[session_id].append(new_message)
             self.memory[session_id].append(assistant_msg)
             self.memory[session_id] = self.memory[session_id][-20:]

        # 3. Yield Result (mimicking graph event structure)
        yield {"process_and_respond": result}