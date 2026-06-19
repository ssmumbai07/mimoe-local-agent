# Local AI Agent on mimOE

A small, dependency-free AI agent that runs entirely **on-device** through
mimik's mimOE local inference engine. It uses a hand-written reason → act →
observe loop (no agent framework) and talks to a local model over mimOE's
OpenAI-compatible API.

## What it does

A tool-using agent with one tool:

- **calculator** — evaluates arithmetic expressions

Given a question, the agent decides whether it needs the tool, calls it, feeds
the result back to the model, and loops until it produces a final answer. The
tool design is generic — adding more tools is just adding more functions to the
`tools` map and listing them in the system prompt.

## How it connects to mimOE ("BYO Framework")

mimOE exposes an **OpenAI-compatible** inference endpoint locally, so no
mimik-specific SDK is needed. The agent just POSTs to:

```
http://localhost:8083/mimik-ai/openai/v1/chat/completions
```

with a standard chat-completions body and a Bearer API key. That is the entire
"Bring Your Own Framework" idea — point ordinary OpenAI-shaped calls at the
local endpoint instead of the cloud.

## Setup

1. Install mimOE Studio and start the runtime (it serves on `localhost:8083`).
2. In the **AI Models** view, download and **Load** a model. This project uses
   `qwen3-1.7b` (see "Model choice" below).
3. Requires Node.js 18+ (uses built-in `fetch`). No `npm install` needed.
4. Run it:
   ```bash
   node agent.js
   ```

## Example output

```
[model step 1] {"action": "calculator", "action_input": "4871 * 3926 + 1789"}
[tool: calculator("4871 * 3926 + 1789")] -> 19125335
[model step 2] {"action": "final", "action_input": "19125335"}
=== FINAL ANSWER ===
19125335
```

This shows the full agent cycle: the model decides it needs the calculator,
the tool runs and returns `19125335`, and the model uses that result to give
its final answer.

## Design choices (and why)

**Raw `fetch`, no framework.** The assignment allows raw API calls, and I chose
them deliberately: the agent loop is small enough that writing it by hand keeps
the mechanics fully transparent and dependency-free. Frameworks like LangChain
wrap exactly this reason/act/observe loop — implementing it directly shows I
understand what they abstract.

**Model: qwen3-1.7b, not SmolLM2.** I first validated the pipeline with the
bundled `smollm-360m` (the model named in the brief). It confirmed the endpoint
works, but at 360M parameters it does not follow instructions reliably — asked
to "say hello in one word," it produced unrelated code. mimOE's own UI labels
the recommended models "tool-use capable," and `qwen3-1.7b` is flagged for tool
use, so I pointed the agent at it. The code is identical for either model —
only the model name changes — so this is a config decision, not a code one.

**Explicit JSON action protocol instead of native function-calling.** Small
local models emit OpenAI-style `tool_call` JSON unreliably, so rather than
depend on that, I defined a simple contract in the system prompt: the model
replies with `{"action": ..., "action_input": ...}`. This is robust and
model-agnostic.

**Stripping `<think>` blocks.** qwen3 is a reasoning model and wraps its
chain-of-thought in `<think>...</think>` before the real reply. The agent
strips this out before parsing the JSON — a direct result of observing the
model's actual output.

**`temperature: 0` and a step cap.** Temperature 0 keeps the small model
deterministic and on-format. The loop is capped at 5 steps so a confused model
can't run forever, and non-JSON / unknown-tool responses fail gracefully
instead of crashing.

## Things I explored / noticed

- mimOE exposes **two** OpenAI-compatible base URLs: a plain inference endpoint
  and a *traceable* one routed through mimik's AI Router
  (`/mimik-ai/airouter/openai/v1`), which feeds the Studio **Traces** view. I
  used the plain endpoint for reliability after the router returned a
  non-standard (empty/streamed) body for non-streaming requests.
- Context windows differ widely between bundled models (smollm ~2,048 tokens
  vs qwen ~12,000), which is a real constraint when building agents that need
  room for tool instructions plus conversation history.
- The small model occasionally emits more than one action JSON in a single
  reply when a request needs multiple steps. I kept the demo focused on a
  single tool to keep behavior reliable, since chaining multiple tools in one
  turn is not dependable on a model this small.

## Limitations

- Built on a small local model, so complex multi-step reasoning can be flaky.
  The design (deterministic temperature, strict JSON contract, step cap,
  graceful parse failures) is chosen to make it as reliable as possible within
  that constraint.
- The agent ships with a single tool to keep the focus on the agent loop
  itself; the tool registry is structured so more can be added trivially.
