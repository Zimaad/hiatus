"""Finds papers in OpenAlex, arXiv and Semantic Scholar at the same time.

Any one of them can be down or rate limited without failing the run.
"""
import os
import re
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor

import requests

from state import ResearchState
from utils.text import clean, normalise

TIMEOUT = 15
HEADERS = {"User-Agent": "Hiatus/2.0 (research gap finder)"}
ATOM = {"a": "http://www.w3.org/2005/Atom", "x": "http://arxiv.org/schemas/atom"}
STOPWORDS = {"a", "an", "and", "the", "of", "in", "on", "for", "to", "with", "by", "is", "are", "how", "what", "from", "vs"}


def _paper(title, abstract, year, authors, url, source, citations=None, venue="", preprint=False) -> dict:
    return {
        "title": clean(title), "abstract": clean(abstract), "year": year,
        "authors": [clean(a) for a in authors if a][:8], "url": url, "source": source,
        "citations": citations, "venue": clean(venue), "preprint": preprint,
    }


def _rebuild_abstract(index: dict | None) -> str:
    """OpenAlex stores abstracts as {word: [positions]}."""
    if not index:
        return ""
    return " ".join(word for _, word in sorted((p, w) for w, positions in index.items() for p in positions))


def search_openalex(topic: str, limit: int, year_from: int | None) -> list[dict]:
    filters = ["has_abstract:true", "type:article|preprint|review"]
    if year_from:
        filters.append(f"from_publication_date:{year_from}-01-01")
    params = {
        "search": topic, "per-page": limit, "filter": ",".join(filters),
        "select": "title,abstract_inverted_index,publication_year,authorships,doi,id,cited_by_count,primary_location,type",
    }
    if os.getenv("OPENALEX_API_KEY"):
        params["api_key"] = os.environ["OPENALEX_API_KEY"]
    response = requests.get("https://api.openalex.org/works", params=params, headers=HEADERS, timeout=TIMEOUT)
    response.raise_for_status()
    papers = []
    for work in response.json().get("results", []):
        location = work.get("primary_location") or {}
        papers.append(_paper(
            work.get("title"), _rebuild_abstract(work.get("abstract_inverted_index")), work.get("publication_year"),
            [(a.get("author") or {}).get("display_name") for a in work.get("authorships") or []],
            work.get("doi") or work.get("id"), "OpenAlex", work.get("cited_by_count"),
            (location.get("source") or {}).get("display_name") or "", work.get("type") == "preprint",
        ))
    return papers


def search_arxiv(topic: str, limit: int, year_from: int | None) -> list[dict]:
    words = [w for w in re.findall(r"[\w-]+", topic) if w.lower() not in STOPWORDS][:6]
    if not words:
        return []
    params = {"search_query": " AND ".join(f"all:{w}" for w in words), "max_results": limit, "sortBy": "relevance"}
    response = requests.get("https://export.arxiv.org/api/query", params=params, headers=HEADERS, timeout=TIMEOUT)
    response.raise_for_status()
    papers = []
    for entry in ET.fromstring(response.content).findall("a:entry", ATOM):
        year = int((entry.findtext("a:published", "0000", ATOM))[:4] or 0) or None
        if year_from and year and year < year_from:
            continue
        papers.append(_paper(
            entry.findtext("a:title", "", ATOM), entry.findtext("a:summary", "", ATOM), year,
            [a.findtext("a:name", "", ATOM) for a in entry.findall("a:author", ATOM)],
            entry.findtext("a:id", "", ATOM), "arXiv", None, "arXiv", True,
        ))
    return papers


def search_semantic_scholar(topic: str, limit: int, year_from: int | None) -> list[dict]:
    params = {"query": topic, "limit": limit, "fields": "title,abstract,year,authors,url,citationCount,venue"}
    if year_from:
        params["year"] = f"{year_from}-"
    headers = dict(HEADERS)
    if os.getenv("SEMANTIC_SCHOLAR_API_KEY"):
        headers["x-api-key"] = os.environ["SEMANTIC_SCHOLAR_API_KEY"]
    response = requests.get("https://api.semanticscholar.org/graph/v1/paper/search", params=params, headers=headers, timeout=TIMEOUT)
    response.raise_for_status()
    return [_paper(
        p.get("title"), p.get("abstract"), p.get("year"), [a.get("name") for a in p.get("authors") or []],
        p.get("url"), "Semantic Scholar", p.get("citationCount"), p.get("venue") or "",
        "arxiv" in (p.get("venue") or "").lower(),
    ) for p in response.json().get("data") or []]


SOURCES = {"OpenAlex": search_openalex, "arXiv": search_arxiv, "Semantic Scholar": search_semantic_scholar}


def merge(results: dict[str, list[dict]], topic: str, limit: int, include_preprints: bool) -> list[dict]:
    """Combine ranked lists, drop duplicates, and favour papers several sources rank highly."""
    terms = {w for w in normalise(topic).split() if w not in STOPWORDS}
    merged: dict[str, dict] = {}
    scores: dict[str, float] = {}
    for papers in results.values():
        for rank, paper in enumerate(papers):
            key = normalise(paper["title"])
            if not key or len(paper["abstract"]) < 120 or (paper["preprint"] and not include_preprints):
                continue
            if key not in merged:
                words = set(normalise(paper["title"] + " " + paper["abstract"]).split())
                overlap = len(terms & words) / max(len(terms), 1)
                merged[key], scores[key] = dict(paper), overlap * 0.05
            elif merged[key].get("citations") is None:
                merged[key]["citations"] = paper["citations"]
            scores[key] += 1 / (30 + rank)
    ranked = sorted(merged, key=lambda k: scores[k], reverse=True)[:limit]
    return [{"id": f"P{i}", **merged[key]} for i, key in enumerate(ranked, 1)]


def search_agent(state: ResearchState) -> dict:
    topic, limit = state["topic"], state.get("max_papers", 16)

    def run(item):
        name, search = item
        try:
            return name, search(topic, limit, state.get("year_from")), None
        except Exception as error:
            status = getattr(getattr(error, "response", None), "status_code", None)
            print(f"[Search] {name} failed: {type(error).__name__} {status or ''}")
            return name, [], "rate limited" if status == 429 else "unavailable"

    with ThreadPoolExecutor(len(SOURCES)) as pool:
        outcomes = list(pool.map(run, SOURCES.items()))

    papers = merge({name: found for name, found, _ in outcomes}, topic, limit, state.get("include_preprints", True))
    update = {"papers": papers, "sources": {name: failure or f"{len(found)} found" for name, found, failure in outcomes}}
    if not papers:
        if all(failure for _, _, failure in outcomes):
            update["error"] = "None of the paper databases could be reached. Try again in a minute."
        else:
            update["error"] = "No papers with abstracts matched this topic. Try broader or more common terms."
    return update
