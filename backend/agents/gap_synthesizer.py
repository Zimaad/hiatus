"""Proposes open questions, each tied to the papers that raise it."""
from agents.analyst_agent import claims_block
from state import ResearchState
from utils.llm import LLMError, ask_list
from utils.text import clean, clip, normalise, scope_claims, valid_ids

TYPES = {"structural", "contradictory", "intersection"}
CONFIDENCE = {"high", "medium", "low"}


def gap_synthesizer(state: ResearchState) -> dict:
    tensions = "\n".join(f"- {c['paper_a']} vs {c['paper_b']}: {c['analysis']}" for c in state.get("contradictions", [])) or "None found."
    prompt = f"""You help a researcher decide what to study next about "{state['topic']}". From the claims below, propose 4 open questions this set of papers leaves unanswered.

Rules:
- Every gap must follow from specific papers. List their ids in "evidence", at least two.
- Be concrete: name the population, dataset, method or condition that is missing. "More research is needed" is not a gap.
- "structural": something nobody in the set tested. "contradictory": papers disagree and nobody resolved it. "intersection": two lines of work that have not been combined.
- "confidence" is how well these papers support that the gap is real. These are only abstracts, so use "high" rarely.
- "query" is a 4 to 8 word literature search that would find the paper filling this gap, if it exists.
- You have only seen these papers. Say what "these papers" do not cover. Never write "no study has" or "no data exist".
- Write in plain, direct sentences.

Return JSON: {{"gaps": [{{"title": "under 12 words", "description": "2 sentences on what is missing", "type": "structural", "why_it_matters": "1 sentence", "suggested_approach": "a first study someone could run, 1 or 2 sentences", "evidence": ["P1", "P4"], "confidence": "medium", "query": "..."}}]}}

Claims:
{claims_block(state)}

Disagreements:
{tensions}"""
    try:
        items = ask_list(prompt, "gaps", 0.3, 2400)
    except LLMError as error:
        return {"gaps": [], "error": str(error)}

    known = {p["id"] for p in state["papers"]}
    gaps, seen = [], set()
    for item in items:
        title, evidence = clean(item.get("title")), valid_ids(item.get("evidence"), known)
        if not title or not evidence or normalise(title) in seen:
            continue
        seen.add(normalise(title))
        kind, confidence = str(item.get("type", "")).lower(), str(item.get("confidence", "")).lower()
        gaps.append({
            "title": title, "description": scope_claims(clean(item.get("description"))),
            "type": kind if kind in TYPES else "structural",
            "why_it_matters": clean(item.get("why_it_matters")),
            "suggested_approach": clean(item.get("suggested_approach")),
            "evidence": evidence, "confidence": confidence if confidence in CONFIDENCE else "low",
            "query": clip(item.get("query") or title, 120),
        })
    if not gaps:
        return {"gaps": [], "error": "The papers found do not support any specific gap. Try a narrower topic."}
    return {"gaps": gaps[:5]}
