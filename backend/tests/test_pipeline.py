"""Offline tests: the network and the language model are replaced with fakes."""
import json

import pytest
from fastapi.testclient import TestClient

import main
from agents import analyst_agent, checker_agent, gap_synthesizer, reader_agent, search_agent
from utils import llm
from utils.text import is_quoted, scope_claims, valid_ids

ABSTRACT = "We measure retrieval accuracy on twelve long documents. Accuracy falls by 18 percent when answers sit in the middle of the context window. " * 2


def paper(title, source="OpenAlex", **extra):
    return search_agent._paper(title, extra.pop("abstract", ABSTRACT), 2024, ["A. Author"], "https://example.org", source, **extra)


@pytest.fixture(autouse=True)
def no_limits():
    main.limit_analyze.hits.clear()
    main.limit_chat.hits.clear()


@pytest.fixture
def client():
    return TestClient(main.app)


@pytest.fixture
def fake_run(monkeypatch):
    monkeypatch.setattr(search_agent, "SOURCES", {
        "OpenAlex": lambda *a: [paper("Lost in the middle"), paper("Long context holds up")],
        "arXiv": lambda *a: (_ for _ in ()).throw(RuntimeError("down")),
    })
    monkeypatch.setattr(reader_agent, "ask_list", lambda *a: [
        {"paper": "P1", "claim": "Accuracy falls", "quote": "Accuracy falls by 18 percent", "type": "finding"},
        {"paper": "P2", "claim": "Accuracy holds", "quote": "this sentence was invented by the model", "type": "nonsense"},
        {"paper": "P9", "claim": "Paper that does not exist", "quote": "", "type": "finding"},
    ])
    monkeypatch.setattr(analyst_agent, "ask_list", lambda *a: [
        {"paper_a": "P1", "a": "falls", "paper_b": "P2", "b": "holds", "analysis": "setup", "severity": "direct"},
        {"paper_a": "P1", "a": "x", "paper_b": "P1", "b": "y"},
    ])
    monkeypatch.setattr(gap_synthesizer, "ask_list", lambda *a: [
        {"title": "Nobody tested tables", "evidence": ["P1", "P7"], "type": "structural", "confidence": "medium", "query": "tables long context"},
        {"title": "Unsupported idea", "evidence": ["P42"]},
    ])
    monkeypatch.setattr(checker_agent, "search_openalex", lambda *a: [paper("Existing table study")])
    monkeypatch.setattr(checker_agent, "ask_list", lambda *a: [{"gap": 1, "status": "studied", "reason": "Existing table study covers it."}])


def events(response):
    blocks = [b.split("\n") for b in response.text.strip().split("\n\n")]
    return [(b[0].removeprefix("event: "), json.loads(b[1].removeprefix("data: "))) for b in blocks]


def test_stream_reports_each_real_stage(client, fake_run):
    received = events(client.post("/analyze/stream", json={"topic": "long context retrieval"}))
    assert [d["stage"] for n, d in received if n == "stage"] == ["search", "reader", "analyst", "synthesizer", "checker"]
    assert received[0][0] == "start" and received[-1][0] == "done"
    assert any(n == "progress" and d["done"] == 2 for n, d in received)


def test_only_supported_output_survives(client, fake_run):
    data = client.post("/analyze", json={"topic": "long context retrieval"}).json()
    assert data["sources"]["arXiv"] == "unavailable"
    assert [c["paper"] for c in data["claims"]] == ["P1", "P2"]
    assert data["claims"][0]["quote"] and data["claims"][1]["quote"] == ""
    assert len(data["contradictions"]) == 1
    assert [g["title"] for g in data["gaps"]] == ["Nobody tested tables"]
    assert data["gaps"][0]["evidence"] == ["P1"]
    assert data["gaps"][0]["closest"][0]["title"] == "Existing table study"
    assert data["gaps"][0]["status"] == "studied"


def test_gaps_are_marked_unchecked_when_the_check_fails(monkeypatch):
    def fail(*_):
        raise llm.LLMError("rate limited")
    gap = {"title": "G", "description": "d", "query": "q"}
    monkeypatch.setattr(checker_agent, "search_openalex", lambda *a: [paper("Near")])
    monkeypatch.setattr(checker_agent, "ask_list", fail)
    result = checker_agent.checker_agent({"gaps": [gap]})
    assert result["gaps"][0]["status"] == "unchecked" and "rate limited" in result["warnings"][0]


def test_all_sources_down_is_reported(client, monkeypatch):
    def down(*_):
        raise RuntimeError
    monkeypatch.setattr(search_agent, "SOURCES", {"OpenAlex": down, "arXiv": down})
    name, data = events(client.post("/analyze/stream", json={"topic": "anything"}))[-1]
    assert name == "error" and "could be reached" in data["message"]


def test_merge_removes_duplicates_and_thin_abstracts():
    merged = search_agent.merge({
        "OpenAlex": [paper("Same Title!"), paper("Thin", abstract="too short")],
        "arXiv": [paper("same title", "arXiv", preprint=True), paper("Preprint only", "arXiv", preprint=True)],
    }, "title", 10, include_preprints=False)
    assert [p["title"] for p in merged] == ["Same Title!"] and merged[0]["id"] == "P1"


def test_openalex_abstract_is_rebuilt_in_order():
    assert search_agent._rebuild_abstract({"world": [1], "hello": [0, 2]}) == "hello world hello"


@pytest.mark.parametrize("text", ['{"a": [1]}', '```json\n{"a": [1]}\n```', 'Sure! {"a": [1]} Hope that helps'])
def test_parse_json_variants(text):
    assert llm.parse_json(text) == {"a": [1]}


def test_quotes_and_ids_are_checked():
    assert is_quoted("falls by 18 PERCENT", "Accuracy falls by 18 percent.") and not is_quoted("rises by 18 percent", "falls by 18 percent")
    assert valid_ids(["P1", "[P2]", "P1", "P99", 3], {"P1", "P2"}) == ["P1", "P2"]


class Reply:
    def __init__(self, content):
        self.content = content


def test_claims_about_the_whole_field_are_scoped():
    assert scope_claims("No study has followed adults. No data exist on teens.") == "None of these papers has followed adults. These papers have no data on teens."
    assert scope_claims("Two groups disagree about dose.") == "Two groups disagree about dose."


def test_llm_moves_to_next_key_then_fallback_model(monkeypatch):
    monkeypatch.setattr(llm, "api_keys", lambda: ["k1", "k2"])
    tried = []

    class Limited(Exception):
        status_code = 429

    def fake_client(model, key, *_):
        class Client:
            def invoke(self, _):
                tried.append((model, key))
                if model == llm.PRIMARY_MODEL:
                    raise Limited
                return Reply("ok")
        return Client()

    monkeypatch.setattr(llm, "_client", fake_client)
    assert llm.complete("hi") == "ok"
    assert {k for m, k in tried if m == llm.PRIMARY_MODEL} == {"k1", "k2"} and tried[-1][0] == llm.FALLBACK_MODEL


def test_chat_failure_is_an_error_not_an_answer(client, monkeypatch):
    def fail(*_):
        raise llm.LLMError("The language model could not be reached.")
    monkeypatch.setattr(main, "complete", fail)
    response = client.post("/chat", json={"message": "hi", "topic": "t"})
    assert response.status_code == 503 and "could not be reached" in response.json()["detail"]


def test_chat_sees_papers_and_history(client, monkeypatch):
    seen = {}
    monkeypatch.setattr(main, "complete", lambda messages, *_: seen.update(m=messages) or "answer [P1]")
    body = {"message": "which?", "topic": "t", "papers": [{"id": "P1", "title": "Lost in the middle", "year": 2024}],
            "history": [{"role": "user", "content": "earlier question"}]}
    assert client.post("/chat", json=body).json() == {"response": "answer [P1]"}
    assert "Lost in the middle" in seen["m"][0][1] and seen["m"][1] == ("user", "earlier question")


def test_input_validation_and_rate_limit(client, fake_run):
    assert client.post("/analyze", json={"topic": "  a "}).status_code == 422
    codes = [client.post("/analyze", json={"topic": "long context"}).status_code for _ in range(7)]
    assert codes[-1] == 429
