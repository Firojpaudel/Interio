
import os
import asyncio
from dotenv import load_dotenv
import google.generativeai as genai

load_dotenv()

def list_models():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        print("GEMINI_API_KEY not found in env")
        return

    print(f"Checking models with key: {api_key[:5]}... using google-generativeai SDK")
    genai.configure(api_key=api_key)
    
    try:
        print("\nAvailable Models:")
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods or 'image' in m.name:
                print(f"- {m.name} ({m.supported_generation_methods})")
    except Exception as e:
        print(f"Error listing models: {e}")

if __name__ == "__main__":
    list_models()
