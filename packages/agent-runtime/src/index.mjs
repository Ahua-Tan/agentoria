export const AGENT_RUN_STATES = Object.freeze([
  "queued",
  "running",
  "waiting_tool",
  "waiting_agent",
  "waiting_approval",
  "paused",
  "completed",
  "failed",
  "cancelled",
]);

export const TERMINAL_AGENT_RUN_STATES = new Set(["completed", "failed", "cancelled"]);

export function createAgentRunContext({ agentId, runId, taskId = null, input, tools = [] } = {}) {
  if (!agentId || !runId) throw new TypeError("agentId and runId are required");
  return Object.freeze({
    agentId: String(agentId),
    runId: String(runId),
    taskId: taskId ? String(taskId) : null,
    input: input ?? null,
    tools: Array.isArray(tools) ? tools.map(String) : [],
  });
}

export function canTransitionRun(from, to) {
  if (!AGENT_RUN_STATES.includes(from) || !AGENT_RUN_STATES.includes(to)) return false;
  if (TERMINAL_AGENT_RUN_STATES.has(from)) return false;
  if (from === to) return true;
  const transitions = {
    queued: new Set(["running", "cancelled"]),
    running: new Set(["waiting_tool", "waiting_agent", "waiting_approval", "paused", "completed", "failed", "cancelled"]),
    waiting_tool: new Set(["running", "failed", "cancelled"]),
    waiting_agent: new Set(["running", "failed", "cancelled"]),
    waiting_approval: new Set(["running", "paused", "failed", "cancelled"]),
    paused: new Set(["queued", "running", "cancelled"]),
  };
  return transitions[from]?.has(to) ?? false;
}
