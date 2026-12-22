"""Groq access shared by every agent.

Handles the three things that used to break runs: a retired model name, a
rate-limited key, and replies that are not quite JSON.
"""
import itertools
import json
import os
import re
import threading
import time

from dotenv import load_dotenv
from langchain_groq import ChatGroq

load_dotenv()

PRIMARY_MODEL = os.getenv("GROQ_MODEL", "openai/gpt-oss-120b")
FALLBACK_MODEL = os.getenv("GROQ_FALLBACK_MODEL", "openai/gpt-oss-20b")
MAX_WAIT_SECONDS = 25

_counter = itertools.count()
_lock = threading.Lock()


class LLMError(RuntimeError):
    """Raised with a message that is safe to show to the user."""


def api_keys() -> list[str]:
    keys = [v.strip() for k, v in sorted(os.environ.items()) if k.startswith("GROQ_API_KEY") and v.strip()]
    if not keys:
        raise LLMError("The server has no GROQ_API_KEY configured.")
    return keys


def _client(model: str, key: str, temperature: float, max_tokens: int, json_mode: bool) -> ChatGroq:
    options = {"response_format": {"type": "json_object"}} if json_mode else {}
    return ChatGroq(
        model=model,
        temperature=temperature,
        groq_api_key=key,
        max_tokens=max_tokens,
        max_retries=0,  # failover is handled below, across keys
        timeout=60,
        reasoning_effort="low",
        model_kwargs=options,
    )


def _status(error: Exception) -> int | None:
    return getattr(error, "status_code", None)


def _retry_after(error: Exception) -> float:
    response = getattr(error, "response", None)
    try:
        return float(response.headers.get("retry-after", 5))
    except (AttributeError, TypeError, ValueError):
        return 5.0


def complete(messages, temperature: float = 0.3, max_tokens: int = 2000, json_mode: bool = False) -> str:
    """Try each key on the main model, then the fallback model, then wait once."""
    keys = api_keys()
    with _lock:
        offset = next(_counter)
    keys = keys[offset % len(keys):] + keys[: offset % len(keys)]
    last: Exception | None = None

    for round_number in range(2):
        waits = []
        for model in (PRIMARY_MODEL, FALLBACK_MODEL):
            for key in keys:
                try:
                    reply = _client(model, key, temperature, max_tokens, json_mode).invoke(messages)
                    text = (reply.content or "").strip()
                    if text:
                        return text
                    last = LLMError("The model returned an empty reply.")
                except Exception as error:  # the SDK raises several unrelated types
                    last = error
                    status = _status(error)
                    print(f"[LLM] {model} failed: status={status} {type(error).__name__}")
                    if status == 429:
                        waits.append(_retry_after(error))
                    elif status == 404:
                        break  # model is gone, other keys will not help
        if round_number == 0 and waits and min(waits) <= MAX_WAIT_SECONDS:
            time.sleep(min(waits) + 0.5)
        else:
            break

    if isinstance(last, LLMError):
        raise last
    if last is not None and _status(last) == 429:
        raise LLMError("The language model is rate limited. Wait a minute and try again.") from last
    if last is not None and _status(last) in (401, 403):
        raise LLMError("The language model rejected the server's API key.") from last
    raise LLMError("The language model could not be reached.") from last


def parse_json(text: str):
    """Parse a JSON reply, tolerating code fences and surrounding prose."""
    fenced = re.search(r"```(?:json)?\s*(.*?)```", text, re.S)
    if fenced:
        text = fenced.group(1)
    text = text.strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        pass
    starts = [i for i in (text.find("{"), text.find("[")) if i != -1]
    if starts:
        try:
            return json.JSONDecoder().raw_decode(text[min(starts):])[0]
        except json.JSONDecodeError:
            pass
    raise LLMError("The language model returned malformed data.")


def ask_list(prompt: str, key: str, temperature: float = 0.2, max_tokens: int = 2000) -> list[dict]:
    """Ask for `{key: [...]}` and return only the dict items."""
    for attempt in range(2):
        try:
            data = parse_json(complete(prompt, temperature, max_tokens, json_mode=True))
            break
        except LLMError as error:
            if attempt or "malformed" not in str(error):
                raise
    items = data.get(key, []) if isinstance(data, dict) else data
    return [item for item in items if isinstance(item, dict)] if isinstance(items, list) else []
