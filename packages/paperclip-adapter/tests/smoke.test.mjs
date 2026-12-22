import assert from "node:assert/strict";
import {
  MockPaperclipAdapter,
  PaperclipAdapterContractError,
  createPaperclipRunRequest,
} from "../src/index.mjs";

const request = createPaperclipRunRequest({
  agentId: "forge",
  runId: "run-42",
  taskId: "task-7",
  input: { prompt: "增加标签筛选" },
  tools: [{ name: "read_file", parameters: { type: "object" } }],
  metadata: { apiKey: "must-not-leak", source: "paperclip" },
});
assert.equal(request.agentId, "forge");
assert.equal(request.tools[0].name, "read_file");
assert.equal(request.metadata.apiKey, "[REDACTED]");

const adapter = new MockPaperclipAdapter({
  handler: async (received) => {
    assert.deepEqual(received, request);
    return {
      status: "completed",
      output: { text: "补丁已生成，等待人工审批" },
      usage: { inputTokens: 10, outputTokens: 4, totalTokens: 14 },
    };
  },
});
const completed = await adapter.run(request);
assert.equal(completed.status, "completed");
assert.equal(completed.output.text, "补丁已生成，等待人工审批");
assert.deepEqual(completed.usage, { inputTokens: 10, outputTokens: 4, totalTokens: 14 });

const failed = await new MockPaperclipAdapter({
  handler: async () => {
    throw new Error("provider rejected Authorization: Bearer super-secret-token");
  },
}).run(request);
assert.equal(failed.status, "failed");
assert.match(failed.error.message, /Bearer \[REDACTED\]/);
assert.doesNotMatch(JSON.stringify(failed), /super-secret-token/);

const controller = new AbortController();
controller.abort();
const cancelled = await adapter.run(request, { signal: controller.signal });
assert.equal(cancelled.status, "cancelled");

assert.throws(
  () => createPaperclipRunRequest({ agentId: "forge", input: "missing run id" }),
  (error) => error instanceof PaperclipAdapterContractError,
);

console.log("Agentoria Paperclip adapter smoke test passed.");