import json
import os
from typing import Literal

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, field_validator

from graph.pipeline import build_pipeline
from utils.llm import LLMError, complete
from utils.ratelimit import RateLimit
from utils.text import clip

load_dotenv()

app = FastAPI(title="Hiatus API")
app.add_middleware(
    CORSMiddleware,
    # FRONTEND_URL may list several origins separated by commas.
    allow_origins=["http://localhost:3000", "http://localhost:3001", "https://hiatus-three.vercel.app",
                   *[o.strip().rstrip("/") for o in os.getenv("FRONTEND_URL", "").split(",") if o.strip()]],
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

pipeline = build_pipeline()
limit_analyze = RateLimit(6, 600)
limit_chat = RateLimit(20, 300)


class AnalyzeRequest(BaseModel):
    topic: str = Field(min_length=3, max_length=300)
    max_papers: int = Field(16, ge=6, le=24)
    year_from: int | None = Field(None, ge=1900, le=2100)
    include_preprints: bool = True

    @field_validator("topic", mode="before")
    @classmethod
    def tidy(cls, value):
        return " ".join(str(value).split())


class ChatTurn(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=6000)


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)
    topic: str = Field(max_length=300)
    history: list[ChatTurn] = Field(default_factory=list, max_length=40)
    papers: list[dict] = Field(default_factory=list, max_length=30)
    claims: list[dict] = Field(default_factory=list, max_length=120)
    gaps: list[dict] = Field(default_factory=list, max_length=10)
    contradictions: list[dict] = Field(default_factory=list, max_length=10)


def start_state(req: AnalyzeRequest) -> dict:
    return {**req.model_dump(), "papers": [], "claims": [], "contradictions": [], "gaps": [], "warnings": [], "error": ""}


def event(name: str, data: dict) -> str:
    return f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


def run_events(req: AnalyzeRequest):
    """Yield one event per finished stage, so progress on screen is real progress."""
    state = start_state(req)
    yield event("start", {"topic": req.topic})
    try:
        for mode, chunk in pipeline.stream(state, stream_mode=["updates", "custom"]):
            if mode == "custom":
                yield event("progress", chunk)
                continue
            for stage, update in chunk.items():
                state.update(update)
                yield event("stage", {"stage": stage, **update})
    except Exception as error:
        print(f"[Pipeline] {type(error).__name__}: {error}")
        state["error"] = "The analysis stopped unexpectedly. Try running it again."
    yield event("error", {"message": state["error"]}) if state["error"] else event("done", {"topic": req.topic})


@app.get("/")
def root():
    return {"status": "ok", "service": "Hiatus API"}


@app.post("/analyze/stream", dependencies=[Depends(limit_analyze)])
def analyze_stream(req: AnalyzeRequest):
    return StreamingResponse(run_events(req), media_type="text/event-stream",
                             headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"})


@app.post("/analyze", dependencies=[Depends(limit_analyze)])
def analyze(req: AnalyzeRequest):
    result = pipeline.invoke(start_state(req))
    if result.get("error"):
        raise HTTPException(502, result["error"])
    return {k: result[k] for k in ("topic", "papers", "sources", "claims", "contradictions", "gaps", "warnings")}


@app.post("/chat", dependencies=[Depends(limit_chat)])
def chat(req: ChatRequest):
    def lines(items, render, limit):
        return clip("\n".join(render(i) for i in items), limit).replace(" [P", "\n[P")

    papers = lines(req.papers, lambda p: f"[{p.get('id')}] {p.get('title')} ({p.get('year')})", 3500)
    claims = lines(req.claims, lambda c: f"[{c.get('paper')}] {c.get('claim')}", 7000)
    gaps = "\n".join(f"{i}. {g.get('title')}: {clip(g.get('description'), 350)} (evidence: {', '.join(map(str, g.get('evidence') or []))})"
                     for i, g in enumerate(req.gaps, 1))
    tensions = "\n".join(f"- {c.get('paper_a')} vs {c.get('paper_b')}: {clip(c.get('analysis'), 250)}" for c in req.contradictions)
    system = f"""You answer questions about one literature scan on "{req.topic}".
Use only the material below. Cite papers inline by id, like [P3]. If the material does not answer the question, say so and suggest what to search for. Never invent papers, numbers or citations. You have seen abstracts, not full papers.
Answer in under 150 words unless asked for more, in short plain paragraphs. Use a list only for things that are really a list. No tables, no closing summary.

Papers:
{papers}

Claims from abstracts:
{claims}

Gaps found:
{gaps}

Disagreements:
{tensions or 'None'}"""
    messages = [("system", system), *[(t.role, clip(t.content, 1200)) for t in req.history[-6:]], ("user", req.message)]
    try:
        return {"response": complete(messages, 0.4, 1200)}
    except LLMError as error:
        raise HTTPException(503, str(error)) from error
