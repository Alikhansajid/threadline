"""
FastAPI entry point for the Threadline AI agent service.

Security:
  • x-internal-secret header — only the Next.js server knows the secret.
  • x-organization-id header — set server-side from Clerk auth, never from
    the browser.  Python always uses this for all DB queries.
"""

import os
from contextlib import asynccontextmanager

from dotenv import load_dotenv

load_dotenv()  # load .env before any module reads os.environ

from fastapi import FastAPI, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware

from models import ChatRequest, ChatResponse
from database import init_pool, close_pool, fetch_org_context
from context_builder import build_context
from agent import chat
from guardrails import validate_input, validate_output


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage the asyncpg pool lifecycle."""
    await init_pool()
    yield
    await close_pool()


app = FastAPI(title="Threadline AI Agent", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        os.environ.get("NEXT_PUBLIC_APP_URL", "http://localhost:3000")
    ],
    allow_methods=["POST"],
    allow_headers=["*"],
)

INTERNAL_SECRET = os.environ.get("INTERNAL_API_SECRET", "")


@app.post("/chat", response_model=ChatResponse)
async def chat_endpoint(
    request: ChatRequest,
    x_organization_id: str = Header(...),
    x_internal_secret: str = Header(...),
):
    # ── Verify shared secret ──
    if x_internal_secret != INTERNAL_SECRET:
        raise HTTPException(status_code=403, detail="Forbidden")

    # ── Validate org ID format ──
    if not x_organization_id or len(x_organization_id) < 10:
        raise HTTPException(status_code=400, detail="Invalid organization ID")

    # ── Input guardrails ──
    is_valid, error_message = validate_input(request.message)
    if not is_valid:
        return ChatResponse(response=error_message, warnings=[], usage={})

    # ── Fetch fresh org data (every message, prevents stale-context hallucinations) ──
    try:
        raw_data = await fetch_org_context(x_organization_id)
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"Data fetch failed: {e}"
        )

    # ── Build structured context ──
    context = build_context(raw_data)

    # ── Get response from Claude ──
    try:
        response_text, usage = await chat(
            user_message=request.message,
            context_data=context,
            conversation_history=request.conversation_history,
        )
    except Exception as e:
        raise HTTPException(
            status_code=500, detail=f"AI service error: {e}"
        )

    # ── Output guardrails ──
    verified_response, warnings = validate_output(response_text, context)

    return ChatResponse(
        response=verified_response,
        warnings=warnings,
        usage=usage,
    )


@app.get("/health")
async def health():
    return {"status": "ok"}
