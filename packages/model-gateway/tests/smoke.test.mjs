import assert from "node:assert/strict";
import { OpenAICompatibleGateway, ModelGatewayError } from "../src/index.mjs";
import { AGENT_RUN_STATES, canTransitionRun, createAgentRunContext } from "../../agent-runtime/src/index.mjs";

const calls = [];
const gateway = new OpenAICompatibleGateway({
  baseUrl: "https://gateway.example/v1/",
  apiKey: "secret-value-that-must-not-be-logged",
  model: "test-model",
  fetchImpl: async (url, options) => {
    calls.push({ url, options });
    return new Response(JSON.stringify({
      id: "resp-1",
      model: "test-model",
      choices: [{
        finish_reason: "tool_calls",
        message: {
          role: "assistant",
          content: "",
          tool_calls: [{ id: "call-1", type: "function", function: { name: "get_fixture_employee", arguments: '{"id":"agent-1"}' } }],
        },
      }],
      usage: { prompt_tokens: 12, completion_tokens: 7, total_tokens: 19 },
    }), { status: 200, headers: { "content-type": "application/json" } });
  },
});

const result = await gateway.chat({
  messages: [{ role: "user", content: "读取员工信息" }],
  tools: [{ type: "function", function: { name: "get_fixture_employee", parameters: { type: "object" } } }],
});
assert.equal(calls[0].url, "https://gateway.example/v1/chat/completions");
assert.equal(calls[0].options.headers.authorization, "Bearer secret-value-that-must-not-be-logged");
assert.equal(JSON.parse(calls[0].options.body).tools[0].function.name, "get_fixture_employee");
assert.deepEqual(result.toolCalls[0].arguments, { id: "agent-1" });
assert.deepEqual(result.usage, { inputTokens: 12, outputTokens: 7, totalTokens: 19 });

const context = createAgentRunContext({ agentId: "atlas", runId: "run-1", input: "需求" });
assert.equal(context.agentId, "atlas");
assert.equal(canTransitionRun("queued", "running"), true);
assert.equal(canTransitionRun("completed", "running"), false);
assert.equal(AGENT_RUN_STATES.includes("waiting_approval"), true);

const retryableGateway = new OpenAICompatibleGateway({
  baseUrl: "https://gateway.example/v1",
  model: "test-model",
  fetchImpl: async () => new Response(JSON.stringify({ error: { message: "busy" } }), { status: 429 }),
});
await assert.rejects(() => retryableGateway.chat({ messages: [{ role: "user", content: "x" }] }), (error) => {
  assert.ok(error instanceof ModelGatewayError);
  assert.equal(error.code, "provider_backoff_required");
  assert.equal(error.retryable, true);
  return true;
});

console.log("Agentoria model gateway smoke test passed.");

