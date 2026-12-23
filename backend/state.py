from typing import List, TypedDict


class ResearchState(TypedDict, total=False):
    topic: str
    max_papers: int
    year_from: int | None
    include_preprints: bool
    papers: List[dict]
    sources: dict
    claims: List[dict]
    contradictions: List[dict]
    gaps: List[dict]
    warnings: List[str]
    error: str
