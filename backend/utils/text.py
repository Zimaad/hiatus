import re


def clean(value) -> str:
    """Strip markup and collapse whitespace."""
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", str(value or ""))).strip()


def clip(value: str, limit: int) -> str:
    value = clean(value)
    return value if len(value) <= limit else value[:limit].rsplit(" ", 1)[0] + "…"


def normalise(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", " ", clean(value).lower()).strip()


def is_quoted(quote: str, source: str) -> bool:
    """True when the quote really appears in the source text."""
    needle = normalise(quote)
    return len(needle) >= 12 and needle in normalise(source)


def scope_claims(value: str) -> str:
    """The model has read a few papers, not the field. Rewrite "No study has" to say so."""
    value = re.sub(r"\bno (?:study|paper|research|work|trial|experiment) (has|is|was)\b", r"none of these papers \1", value, flags=re.I)
    value = re.sub(r"\bno (?:studies|papers|trials|experiments) (have|are|were)\b", r"none of these papers \1", value, flags=re.I)
    value = re.sub(r"\bno (?:data|evidence) (?:exists?|is available|are available)\b", "these papers have no data", value, flags=re.I)
    return re.sub(r"(^|[.!?]\s+)([a-z])", lambda m: m[1] + m[2].upper(), value)


def valid_ids(value, known: set[str]) -> list[str]:
    """Keep only ids that belong to papers in this run, in order, once each."""
    if isinstance(value, str):
        value = re.findall(r"P\d+", value)
    if not isinstance(value, list):
        return []
    seen = []
    for item in value:
        match = re.search(r"P\d+", str(item))
        if match and match.group() in known and match.group() not in seen:
            seen.append(match.group())
    return seen
