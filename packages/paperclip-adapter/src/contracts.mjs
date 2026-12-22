const SECRET_KEY_PATTERN = /(api[-_]?key|authorization|access[-_]?token|refresh[-_]?token|password|secret)/i;
const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9._~+\-/]+=*/gi;

export const PAPERCLIP_ADAPTER_STATUSES = Object.freeze([
  "queued",
  "running",
  "completed",
  "failed",
  "cancelled",
]);

export class PaperclipAdapterContractError extends Error {
  constructor(message, { code = "paperclip_adapter_contract_invalid", details = null, cause } = {}) {
    super(message, { cause });
    this.name = "PaperclipAdapterContractError";
    this.code = code;
    this.details = details;
  }
}

export function createPaperclipRunRequest({
  agentId,
  runId,
  taskId = null,
  input,
  tools = [],
  metadata = {},
} = {}) {
  const request = {
    version: 1,
    agentId: requiredId(agentId, "agentId"),
    runId: requiredId(runId, "runId"),
    taskId: optionalId(taskId, "taskId"),
    input: input ?? null,
    tools: normalizeTools(tools),
    metadata: normalizeMetadata(metadata),
  };

  return Object.freeze(request);
}

export function normalizePaperclipRunResult({ request, status, output = null, error = null, usage = null } = {}) {
  const normalizedRequest = createPaperclipRunRequest(request);
  if (!PAPERCLIP_ADAPTER_STATUSES.includes(status)) {
    throw new PaperclipAdapterContractError(`Unsupported adapter result status: ${String(status)}`);
  }

  const normalizedError = error == null ? null : normalizeAdapterError(error);
  if (status === "failed" && normalizedError == null) {
    throw new PaperclipAdapterContractError("Failed adapter results require an error");
  }
  if (status !== "failed" && normalizedError != null) {
    throw new PaperclipAdapterContractError("Only failed adapter results may contain an error");
  }

  return Object.freeze({
    version: normalizedRequest.version,
    agentId: normalizedRequest.agentId,
    runId: normalizedRequest.runId,
    taskId: normalizedRequest.taskId,
    status,
    output: output ?? null,
    error: normalizedError,
    usage: normalizeUsage(usage),
  });
}

export function normalizeAdapterError(error) {
  if (error && typeof error === "object" && error.code && error.message) {
    return Object.freeze({
      code: redactSecrets(String(error.code)),
      message: redactSecrets(String(error.message)),
      retryable: Boolean(error.retryable),
    });
  }

  return Object.freeze({
    code: "adapter_run_failed",
    message: redactSecrets(error instanceof Error ? error.message : String(error)),
    retryable: false,
  });
}

export function redactSecrets(value) {
  if (typeof value === "string") return value.replace(BEARER_PATTERN, "Bearer [REDACTED]");
  if (Array.isArray(value)) return value.map(redactSecrets);
  if (!value || typeof value !== "object") return value;

  const result = {};
  for (const [key, entry] of Object.entries(value)) {
    result[key] = SECRET_KEY_PATTERN.test(key) ? "[REDACTED]" : redactSecrets(entry);
  }
  return result;
}

function requiredId(value, field) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new PaperclipAdapterContractError(`${field} must be a non-empty string`, { details: { field } });
  }
  return value.trim();
}

function optionalId(value, field) {
  if (value == null || value === "") return null;
  return requiredId(value, field);
}

function normalizeTools(tools) {
  if (!Array.isArray(tools)) {
    throw new PaperclipAdapterContractError("tools must be an array", { details: { field: "tools" } });
  }
  return tools.map((tool, index) => {
    if (!tool || typeof tool !== "object" || Array.isArray(tool)) {
      throw new PaperclipAdapterContractError(`tools[${index}] must be an object`);
    }
    if (typeof tool.name !== "string" || tool.name.trim() === "") {
      throw new PaperclipAdapterContractError(`tools[${index}].name must be a non-empty string`);
    }
    return structuredClone(tool);
  });
}

function normalizeMetadata(metadata) {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    throw new PaperclipAdapterContractError("metadata must be an object", { details: { field: "metadata" } });
  }
  return structuredClone(redactSecrets(metadata));
}

function normalizeUsage(usage) {
  if (usage == null) return null;
  if (typeof usage !== "object" || Array.isArray(usage)) {
    throw new PaperclipAdapterContractError("usage must be an object or null");
  }
  return Object.freeze({
    inputTokens: numberOrNull(usage.inputTokens ?? usage.input_tokens),
    outputTokens: numberOrNull(usage.outputTokens ?? usage.output_tokens),
    totalTokens: numberOrNull(usage.totalTokens ?? usage.total_tokens),
  });
}

function numberOrNull(value) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}