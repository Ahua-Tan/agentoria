export class ModelGatewayError extends Error {
  constructor(message, { code = "model_gateway_error", status = null, retryable = false, cause } = {}) {
    super(message, { cause });
    this.name = "ModelGatewayError";
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

export function normalizeChatResponse(payload) {
  const choice = payload?.choices?.[0];
  const message = choice?.message ?? {};
  const toolCalls = Array.isArray(message.tool_calls)
    ? message.tool_calls.map((call) => ({
        id: String(call.id ?? ""),
        type: String(call.type ?? "function"),
        name: String(call.function?.name ?? ""),
        arguments: parseToolArguments(call.function?.arguments),
      }))
    : [];

  return {
    id: payload?.id ? String(payload.id) : null,
    model: payload?.model ? String(payload.model) : null,
    finishReason: choice?.finish_reason ? String(choice.finish_reason) : null,
    text: typeof message.content === "string" ? message.content : "",
    toolCalls,
    usage: normalizeUsage(payload?.usage),
    raw: payload,
  };
}

function parseToolArguments(value) {
  if (value && typeof value === "object") return value;
  if (typeof value !== "string" || value.trim() === "") return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return { _raw: value };
  }
}

function normalizeUsage(usage) {
  if (!usage || typeof usage !== "object") return null;
  return {
    inputTokens: numberOrNull(usage.prompt_tokens ?? usage.input_tokens),
    outputTokens: numberOrNull(usage.completion_tokens ?? usage.output_tokens),
    totalTokens: numberOrNull(usage.total_tokens),
  };
}

function numberOrNull(value) {
  return Number.isFinite(Number(value)) ? Number(value) : null;
}

export function classifyHttpFailure(status) {
  if (status === 401 || status === 403) {
    return { code: "provider_auth_failed", retryable: false };
  }
  if (status === 408 || status === 409 || status === 425 || status === 429) {
    return { code: "provider_backoff_required", retryable: true };
  }
  if (status >= 500 && status <= 599) {
    return { code: "provider_unavailable", retryable: true };
  }
  return { code: "provider_request_failed", retryable: false };
}
