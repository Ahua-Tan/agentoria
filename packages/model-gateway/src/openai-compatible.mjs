import { classifyHttpFailure, ModelGatewayError, normalizeChatResponse } from "./contracts.mjs";

export class OpenAICompatibleGateway {
  constructor({ baseUrl, apiKey, model, fetchImpl = globalThis.fetch, timeoutMs = 60_000, headers = {} } = {}) {
    if (!baseUrl) throw new TypeError("baseUrl is required");
    if (typeof fetchImpl !== "function") throw new TypeError("fetchImpl must be a function");
    this.baseUrl = String(baseUrl).replace(/\/+$/, "");
    this.apiKey = apiKey ? String(apiKey) : "";
    this.model = model ? String(model) : "";
    this.fetchImpl = fetchImpl;
    this.timeoutMs = timeoutMs;
    this.headers = { ...headers };
  }

  async chat({ messages, tools = [], responseFormat, temperature, maxTokens, signal } = {}) {
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new TypeError("messages must be a non-empty array");
    }
    if (!this.model) throw new TypeError("model is required");

    const body = {
      model: this.model,
      messages,
      ...(tools.length ? { tools } : {}),
      ...(responseFormat ? { response_format: responseFormat } : {}),
      ...(temperature === undefined ? {} : { temperature }),
      ...(maxTokens === undefined ? {} : { max_tokens: maxTokens }),
    };

    const response = await this.#request("/chat/completions", body, signal);
    return normalizeChatResponse(response);
  }

  async *stream({ messages, tools = [], responseFormat, temperature, maxTokens, signal } = {}) {
    if (!Array.isArray(messages) || messages.length === 0) {
      throw new TypeError("messages must be a non-empty array");
    }
    if (!this.model) throw new TypeError("model is required");

    const body = {
      model: this.model,
      messages,
      stream: true,
      ...(tools.length ? { tools } : {}),
      ...(responseFormat ? { response_format: responseFormat } : {}),
      ...(temperature === undefined ? {} : { temperature }),
      ...(maxTokens === undefined ? {} : { max_tokens: maxTokens }),
    };

    const response = await this.#requestResponse("/chat/completions", body, signal);
    if (!response.body) throw new ModelGatewayError("Provider returned no stream body", { code: "provider_empty_stream" });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split(/\r?\n/);
        buffer = parts.pop() ?? "";
        for (const line of parts) {
          const data = line.trim();
          if (!data.startsWith("data:")) continue;
          const payload = data.slice(5).trim();
          if (payload === "[DONE]") return;
          try {
            yield JSON.parse(payload);
          } catch {
            throw new ModelGatewayError("Provider returned invalid stream JSON", { code: "provider_invalid_stream" });
          }
        }
      }
    } finally {
      reader.releaseLock?.();
    }
  }

  async validate() {
    const response = await this.#requestResponse("/models", undefined, undefined, "GET");
    return { ok: response.ok, status: response.status };
  }

  async #request(path, body, signal) {
    const response = await this.#requestResponse(path, body, signal);
    try {
      return await response.json();
    } catch (cause) {
      throw new ModelGatewayError("Provider returned invalid JSON", { code: "provider_invalid_json", status: response.status, cause });
    }
  }

  async #requestResponse(path, body, signal, method = "POST") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("request timeout")), this.timeoutMs);
    const forwardAbort = () => controller.abort(signal.reason);
    if (signal) {
      if (signal.aborted) forwardAbort();
      else signal.addEventListener("abort", forwardAbort, { once: true });
    }

    try {
      const response = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers: {
          accept: "application/json",
          ...(body === undefined ? {} : { "content-type": "application/json" }),
          ...(this.apiKey ? { authorization: `Bearer ${this.apiKey}` } : {}),
          ...this.headers,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const failure = classifyHttpFailure(response.status);
        let detail = "";
        try {
          const payload = await response.json();
          detail = typeof payload?.error?.message === "string" ? `: ${payload.error.message}` : "";
        } catch {}
        throw new ModelGatewayError(`Provider request failed (${response.status})${detail}`, {
          ...failure,
          status: response.status,
        });
      }
      return response;
    } catch (cause) {
      if (cause instanceof ModelGatewayError) throw cause;
      if (cause?.name === "AbortError") {
        throw new ModelGatewayError("Provider request timed out or was cancelled", {
          code: "provider_request_aborted",
          retryable: true,
          cause,
        });
      }
      throw new ModelGatewayError("Provider network request failed", {
        code: "provider_network_error",
        retryable: true,
        cause,
      });
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forwardAbort);
    }
  }
}
