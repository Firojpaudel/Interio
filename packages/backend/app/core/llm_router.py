from __future__ import annotations

import os
import base64
from typing import Any, Dict, List, Optional
from dataclasses import dataclass

from litellm import Router

from app.core.config import LLMConfig, get_settings

try:
    from google import genai
    from google.genai import types
except ImportError:
    genai = None
    types = None

settings = get_settings()


def _default_model_list() -> List[Dict[str, Any]]:
    return [
        {
            "model_name": "gpt-4o",
            "litellm_params": {
                "model": "gpt-4o",
                "api_key": settings.openai_api_key or os.getenv("OPENAI_API_KEY"),
            },
        },
        {
            "model_name": "claude-sonnet",
            "litellm_params": {
                "model": "claude-3-5-sonnet-20241022",
                "api_key": settings.anthropic_api_key or os.getenv("ANTHROPIC_API_KEY"),
            },
        },
        {
            "model_name": "gemini-flash",
            "litellm_params": {
                "model": "gemini/gemini-1.5-flash",
                "api_key": settings.gemini_api_key or os.getenv("GEMINI_API_KEY"),
            },
        },
        {
            "model_name": "deepseek-chat",
            "litellm_params": {
                "model": "deepseek/deepseek-chat",
                "api_key": settings.deepseek_api_key or os.getenv("DEEPSEEK_API_KEY"),
            },
        },
        {
            "model_name": "llama3-local",
            "litellm_params": {
                "model": "ollama/llama3.1:70b",
                "api_base": settings.ollama_api_base,
            },
        },
    ]


router = Router(
    model_list=_default_model_list(),
    num_retries=0,  # Don't retry on failure
    retry_after=60,  # Wait 60s before retry if enabled
    allowed_fails=1,  # Mark model as failed after 1 failure
    cooldown_time=60,  # Cooldown failed models for 60s
)


@dataclass
class GenAIMessage:
    content: str

@dataclass
class GenAIChoice:
    message: GenAIMessage

@dataclass
class GenAIResponse:
    choices: List[GenAIChoice]


import asyncio

async def _get_google_genai_completion(
    messages: list, 
    model: str, 
    api_key: str, 
    stream: bool = False
):
    if not genai:
        raise ImportError("google-genai package is not installed.")

    # FIX: vertexai=False to use standard API keys
    # Vertex AI requires OAuth2 tokens, which is complicating things for simple API key usage.
    # The 'vertexai=True' flag was the cause of the 401 UNAUTHENTICATED error.
    client = genai.Client(
        vertexai=False,
        api_key=api_key,
    )

    # Convert messages to Google GenAI format
    contents = []
    for msg in messages:
        if msg["role"] == "system":
            # Prepend system prompt to the first user message or just use system_instruction if available.
            # For simplicity, we'll turn it into a user message or handle it via config.system_instruction which is supported in new SDK.
            pass # TODO: use config.system_instruction
        
        parts = []
        if isinstance(msg["content"], str):
            parts.append(types.Part.from_text(text=msg["content"]))
        elif isinstance(msg["content"], list):
            for part in msg["content"]:
                if part.get("type") == "text":
                    parts.append(types.Part.from_text(text=part["text"]))
                elif part.get("type") == "image_url":
                    # Handle data URI
                    img_url = part.get("image_url", {}).get("url", "")
                    if img_url.startswith("data:"):
                        try:
                            # Extract mime type and base64 data
                            header, b64_data = img_url.split(",", 1)
                            # header example: "data:image/jpeg;base64"
                            mime_type = header.split(";")[0].split(":")[1]
                            image_bytes = base64.b64decode(b64_data)
                            parts.append(types.Part.from_bytes(data=image_bytes, mime_type=mime_type))
                        except Exception as e:
                            print(f"Error processing image data URI: {e}")
        
        # Mapping roles: system -> user/system param, user -> user, assistant -> model
        role = "user"
        if msg["role"] == "assistant":
            role = "model"
        
        if msg["role"] != "system":
             contents.append(types.Content(role=role, parts=parts))

    # Extract system prompt if present
    system_instruction = None
    for msg in messages:
        if msg["role"] == "system":
            system_instruction = msg["content"]
            break

    # Search tool config
    # WARNING: GoogleSearch heavily increases latency (5s+). Only use if needed.
    # For now, disabling it to speed up response unless requested.
    # tools = [types.Tool(google_search=types.GoogleSearch())]
    tools = [] 

    config = types.GenerateContentConfig(
        temperature=1,
        top_p=0.95,
        max_output_tokens=8000,
        safety_settings=[
            types.SafetySetting(category="HARM_CATEGORY_HATE_SPEECH", threshold="OFF"),
            types.SafetySetting(category="HARM_CATEGORY_DANGEROUS_CONTENT", threshold="OFF"),
            types.SafetySetting(category="HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold="OFF"),
            types.SafetySetting(category="HARM_CATEGORY_HARASSMENT", threshold="OFF"),
        ],
        tools=tools,
        system_instruction=system_instruction
    )

    if stream:
        raise NotImplementedError("Streaming not yet supported for Gemini 2.5 via this path")

    # Use Async Client for better performance
    response = await client.aio.models.generate_content(
        model=model,
        contents=contents,
        config=config,
    )

    # Extract text content
    text_content = ""
    if response.candidates and response.candidates[0].content and response.candidates[0].content.parts:
         for part in response.candidates[0].content.parts:
             if part.text:
                 text_content += part.text
    
    # Log the response to terminal
    print(f"\n--- LLM Response ---\n{text_content}\n--------------------\n")

    return GenAIResponse(choices=[GenAIChoice(message=GenAIMessage(content=text_content))])


async def generate_image_with_google(prompt: str, api_key: str | None = None) -> str | None:
    """
    Generate an image using Google's generative models.
    Tries Imagen 4.0 first, then falls back to Gemini 2.5 Flash Image.
    """
    if not genai:
        print("google-genai not installed")
        return None
        
    key = api_key or settings.gemini_api_key or os.getenv("GEMINI_API_KEY")
    if not key:
        print("No API key for image generation")
        return None

    client = genai.Client(vertexai=False, api_key=key)

    # Strategy 1: Imagen 4.0 (Latest High Quality)
    try:
        print("Attempting generation with imagen-4.0-generate-001...")
        response = await client.aio.models.generate_images(
            model='imagen-4.0-generate-001',
            prompt=prompt,
            config=types.GenerateImagesConfig(
                number_of_images=1,
                aspect_ratio="16:9",
                safety_filter_level="block_only_high"
            )
        )
        if response.generated_images:
            img = response.generated_images[0]
            b64_data = base64.b64encode(img.image.image_bytes).decode('utf-8')
            return f"data:image/png;base64,{b64_data}"
    except Exception as e:
        print(f"Imagen 4.0 failed ({e}), trying Gemini 2.5 Flash Image...")

    # Strategy 2: Gemini 2.5 Flash Image (Native Generation)
    try:
        # Prompt explicitly asks for generation
        gen_prompt = f"Generate a photorealistic image of: {prompt}"
        
        response = await client.aio.models.generate_content(
            model='gemini-2.5-flash-image',
            contents=gen_prompt,
            config=types.GenerateContentConfig(
                response_modalities=["IMAGE"]
            )
        )
        
        # Check for image parts in the candidates
        if response.candidates and response.candidates[0].content.parts:
            for part in response.candidates[0].content.parts:
                if part.inline_data: # Image data found
                    mime = part.inline_data.mime_type
                    b64_data = base64.b64encode(part.inline_data.data).decode('utf-8')
                    return f"data:{mime};base64,{b64_data}"
                    
    except Exception as e:
        print(f"Gemini 2.5 Flash Image Generation failed: {e}")

    return None


async def get_completion(messages: list, user_config: dict | None = None, stream: bool = True):
    """Unified completion function that respects per-user LLM config."""
    cfg = LLMConfig(**(user_config or {}))
    
    # Special handling for Gemini 2.5 Flash Lite using google-genai SDK
    if cfg.model == "gemini-2.5-flash-lite" or cfg.model == "gemini/gemini-1.5-flash" or cfg.model == "gemini/gemini-2.0-flash":
        model_to_use = "gemini-2.5-flash-lite"
        return await _get_google_genai_completion(
            messages=messages,
            model=model_to_use,
            api_key=cfg.api_key or settings.gemini_api_key or os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_CLOUD_API_KEY"),
            stream=stream
        )

    params: Dict[str, Any] = {
        "model": cfg.model,

        "messages": messages,
        "stream": stream,
    }

    # custom key overrides
    if cfg.api_key:
        params["api_key"] = cfg.api_key
    if cfg.api_base:
        params["api_base"] = cfg.api_base

    return await router.acompletion(**params)
