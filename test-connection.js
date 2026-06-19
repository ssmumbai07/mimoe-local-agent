// test-connection.js
// Goal: prove Node can talk to the local mimOE inference endpoint.
// This is the JavaScript equivalent of the curl command that already worked.

const BASE_URL = "http://localhost:8083/mimik-ai/openai/v1";
const API_KEY = "1234";
const MODEL = "qwen3-1.7b";

const response = await fetch(`${BASE_URL}/chat/completions`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${API_KEY}`,
  },
  body: JSON.stringify({
    model: MODEL,
    messages: [{ role: "user", content: "Say hello in exactly one word." }],
  }),
});

const data = await response.json();
console.log(JSON.stringify(data, null, 2));