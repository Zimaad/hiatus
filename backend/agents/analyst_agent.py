"""Finds pairs of papers whose claims pull against each other."""
from state import ResearchState
from utils.llm import LLMError, ask_list
from utils.text import clean, valid_ids

SEVERITIES = {"direct", "partial", "contextual"}


def claims_block(state: ResearchState) -> str:
    years = {p["id"]: p["year"] for p in state["papers"]}
    return "\n".join(f"[{c['paper']}, {years.get(c['paper'])}] ({c['type']}) {c['claim']}" for c in state["claims"])


def analyst_agent(state: ResearchState) -> dict:
    prompt = f"""These claims come from different papers about "{state['topic']}". Find pairs of papers that disagree.

Rules:
- Each pair must cite two different papers from the list.
- Both papers must make a claim about the same outcome. Two different outcomes are not a disagreement, even on the same topic.
- "direct": same outcome, comparable subjects and setup, opposite result. "partial": they disagree only under some conditions. "contextual": a different species, dose, task or timing probably explains it. Most real cases are contextual.
- Papers that merely study different things do not disagree. Return an empty list if nothing qualifies.
- Write plainly. No jargon that is not in the claims.

Return JSON with at most 4 items: {{"contradictions": [{{"paper_a": "P1", "a": "what paper A claims", "paper_b": "P2", "b": "what paper B claims", "analysis": "why they differ, in one or two sentences", "severity": "direct"}}]}}

Claims:
{claims_block(state)}"""
    try:
        items = ask_list(prompt, "contradictions", 0.2, 1800)
    except LLMError as error:
        # Gaps can still be found without this step.
        return {"contradictions": [], "warnings": [*state.get("warnings", []), f"Disagreements were skipped: {error}"]}

    known = {p["id"] for p in state["papers"]}
    contradictions = []
    for item in items:
        a, b = valid_ids(item.get("paper_a"), known), valid_ids(item.get("paper_b"), known)
        if not a or not b or a[0] == b[0] or not item.get("a") or not item.get("b"):
            continue
        severity = str(item.get("severity", "")).lower()
        contradictions.append({
            "paper_a": a[0], "a": clean(item["a"]), "paper_b": b[0], "b": clean(item["b"]),
            "analysis": clean(item.get("analysis")), "severity": severity if severity in SEVERITIES else "contextual",
        })
    return {"contradictions": contradictions[:4]}
