import {
  createPaperclipRunRequest,
  normalizeAdapterError,
  normalizePaperclipRunResult,
} from "./contracts.mjs";

export class MockPaperclipAdapter {
  constructor({ handler = async () => ({ status: "completed", output: { text: "mock adapter completed" } }) } = {}) {
    if (typeof handler !== "function") throw new TypeError("handler must be a function");
    this.handler = handler;
  }

  async run(input, { signal } = {}) {
    const request = createPaperclipRunRequest(input);
    if (signal?.aborted) {
      return normalizePaperclipRunResult({
        request,
        status: "cancelled",
        output: null,
      });
    }

    try {
      const result = await this.handler(request, { signal });
      if (signal?.aborted) {
        return normalizePaperclipRunResult({ request, status: "cancelled" });
      }
      return normalizePaperclipRunResult({ request, ...result });
    } catch (error) {
      return normalizePaperclipRunResult({
        request,
        status: "failed",
        error: normalizeAdapterError(error),
      });
    }
  }
}