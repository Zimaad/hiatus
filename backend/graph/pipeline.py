from langgraph.graph import END, StateGraph

from agents.analyst_agent import analyst_agent
from agents.checker_agent import checker_agent
from agents.gap_synthesizer import gap_synthesizer
from agents.reader_agent import reader_agent
from agents.search_agent import search_agent
from state import ResearchState


def _unless_failed(next_node: str):
    return lambda state: END if state.get("error") else next_node


def build_pipeline():
    graph = StateGraph(ResearchState)
    graph.add_node("search", search_agent)
    graph.add_node("reader", reader_agent)
    graph.add_node("analyst", analyst_agent)
    graph.add_node("synthesizer", gap_synthesizer)
    graph.add_node("checker", checker_agent)

    graph.set_entry_point("search")
    graph.add_conditional_edges("search", _unless_failed("reader"), ["reader", END])
    graph.add_conditional_edges("reader", _unless_failed("analyst"), ["analyst", END])
    graph.add_edge("analyst", "synthesizer")
    graph.add_conditional_edges("synthesizer", _unless_failed("checker"), ["checker", END])
    graph.add_edge("checker", END)
    return graph.compile()
