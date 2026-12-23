# Hiatus audit, December 2026

What was wrong, and what changed on the `revamp` branch.

## Broken

| Problem | Now |
| --- | --- |
| Every scan and chat failed. Groq retired the Llama model the code asked for | Uses current models, set by environment variable, with a fallback model |
| Progress was a set of timers, unrelated to the work | The server streams an event as each stage finishes |
| Leaving the Lab mid-scan left the button dead, with no way to cancel | Scans keep running as you move around, and can be stopped |
| Semantic Scholar was the only source and often refused requests | OpenAlex, arXiv and Semantic Scholar run in parallel. One failing does not stop a scan |
| Groq keys were picked at random, so a limited key failed the scan | Moves to the next key, then to the fallback model |
| Chat errors were shown as if they were answers | Errors are errors, and your question stays in the box |
| The library showed "empty" when loading failed | Shows the failure, with a retry |
| Tailwind 4 ignored `tailwind.config.ts`, so many classes did nothing | One stylesheet with the design values in it |
| `.gitignore` had a Python rule, `lib/`, that hid new files in `frontend/app/lib` | Rule limited to the backend |
| Links to `/signup` and `/contact` led nowhere. "Forgot?" and the library filter did nothing | Removed, or made to work |

## Unreliable results

| Problem | Now |
| --- | --- |
| Gaps were not tied to any paper | Every gap cites papers from the scan, or it is dropped |
| Nothing checked whether a gap was real | A new stage searches for work that already answers it |
| Quotes could be invented | A quote is kept only if it appears in the abstract |
| "No study has…" was written after reading a handful of papers | Rewritten to "None of these papers has…" |
| The graph drew connections that did not exist | The map draws only recorded citations and disagreements |
| Chat could not see the papers or earlier messages | It sees both, and cites papers you can click |
| Saved scans had no abstracts, authors or links | All kept, with Markdown and BibTeX export |

## Untrue or fake

| Problem | Now |
| --- | --- |
| Settings showed invented API keys, and switches that did nothing | Only settings that work: scan options, name, export, delete |
| Search data claimed a 4.9 rating from 128 reviews | Removed. It could have earned a Google penalty |
| Pricing sold SSO and on-premise plans that do not exist | Says it is free, and what the limits are |
| Blog posts were signed by invented people. "Ivy League" claims had no source | Removed |

## Security

| Problem | Now |
| --- | --- |
| The API accepted requests from any site, with no limits | Known origins only, with limits per visitor |
| "Protected" pages relied on a cookie anyone could set | Removed. Firestore rules are the real protection |
| No Firestore rules in the project | Added `firestore.rules`. **Not deployed** |

## Still open

- Hiatus reads abstracts, not full papers.
- Semantic Scholar refused every request in testing, because there is no API key.
- All visitors share the same Groq quota. A busy day will hit it.
- Rate limits are kept in memory, so they reset on restart and are not shared between servers.
- Signing in, syncing and deleting an account were not tested, to avoid creating accounts in the live Firebase project.
