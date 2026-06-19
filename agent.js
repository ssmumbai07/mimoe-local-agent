// agent.js — a small tool-using AI agent running on a LOCAL model via mimOE.
// No frameworks: just fetch + a hand-written reason/act/observe loop.

const BASE_URL = "http://localhost:8083/mimik-ai/openai/v1";
const API_KEY = "1234";
const MODEL = "qwen3-1.7b";

// --- 1. TOOLS -------------------------------------------------------------
// A "tool" is just a normal JS function the model is allowed to ask us to run.
const tools = {
  calculator: (input) => {
    // input is a math expression like "23 * 4 + 1"
    if (!/^[0-9+\-*/(). ]+$/.test(input)) return "Error: invalid expression.";
    try {
      return String(Function(`"use strict"; return (${input});`)());
    } catch (e) {
      return "Error: " + e.message;
    }
  },
};

// --- 2. SYSTEM PROMPT -----------------------------------------------------
// We teach the model the rules: how to ask for a tool, and how to answer.
const systemPrompt = `You are a helpful assistant that can use tools.

Available tools:
- calculator: evaluates a math expression. Example input: "12 * 7"

When you need a tool, reply with ONLY this JSON and nothing else:
{"action": "calculator", "action_input": "the expression"}

When you have the final answer, reply with ONLY this JSON:
{"action": "final", "action_input": "your answer to the user"}

Always respond with a single JSON object. Do not add extra text.`;

// --- 3. HELPERS -----------------------------------------------------------
// qwen is a reasoning model: it wraps its thinking in <think>...</think>.
// We strip that so we can parse the actual JSON it returns.
function stripThink(text) {
  return text.replace(/<think>[\s\S]*?<\/think>/g, "").trim();
}

// One call to the local model. Returns the assistant's text reply.
async function callModel(messages) {
  const res = await fetch(`${BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
    },
    body: JSON.stringify({ model: MODEL, messages, temperature: 0 }),
  });
  const data = await res.json();
  return data.choices[0].message.content;
}

// --- 4. THE AGENT LOOP ----------------------------------------------------
async function runAgent(question) {
  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: question },
  ];

  // Loop a few times max, so a confused model can't run forever.
  for (let step = 0; step < 5; step++) {
    const raw = await callModel(messages);
    const clean = stripThink(raw);
    console.log(`\n[model step ${step + 1}] ${clean}`);

    let decision;
    try {
      decision = JSON.parse(clean);
    } catch {
      // Model didn't return clean JSON — give up gracefully.
      return `Could not parse model output: ${clean}`;
    }

    if (decision.action === "final") {
      return decision.action_input;
    }

    const tool = tools[decision.action];
    if (!tool) {
      return `Unknown tool requested: ${decision.action}`;
    }

    // Run the tool and feed the result back to the model as a new message.
    const result = tool(decision.action_input);
    console.log(`[tool: ${decision.action}("${decision.action_input}")] -> ${result}`);
    messages.push({ role: "assistant", content: clean });
    messages.push({ role: "user", content: `Tool result: ${result}` });
  }

  return "Agent stopped: too many steps.";
}

// --- 5. RUN IT ------------------------------------------------------------
const answer = await runAgent("Use the calculator to compute 4871 * 3926 + 1789.");
console.log("\n=== FINAL ANSWER ===");
console.log(answer);