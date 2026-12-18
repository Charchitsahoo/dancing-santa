import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isAbortError, throwIfAborted, withTimeout } from "./async";

describe("withTimeout", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("resolves with the value when the promise wins", async () => {
    const result = withTimeout(Promise.resolve(42), 1000, () => new Error("late"));
    await expect(result).resolves.toBe(42);
  });

  it("rejects with the timeout error when the promise is too slow", async () => {
    const never = new Promise<void>(() => {});
    const result = withTimeout(never, 1000, () => new Error("too slow"));
    const assertion = expect(result).rejects.toThrow("too slow");
    await vi.advanceTimersByTimeAsync(1001);
    await assertion;
  });

  it("passes through the original error", async () => {
    const result = withTimeout(Promise.reject(new Error("boom")), 1000, () => new Error("late"));
    await expect(result).rejects.toThrow("boom");
  });
});

describe("abort helpers", () => {
  it("throws an AbortError only when the signal is aborted", () => {
    const controller = new AbortController();
    expect(() => throwIfAborted(controller.signal)).not.toThrow();
    controller.abort();
    let caught: unknown;
    try {
      throwIfAborted(controller.signal);
    } catch (e) {
      caught = e;
    }
    expect(isAbortError(caught)).toBe(true);
    expect(isAbortError(new Error("x"))).toBe(false);
  });
});
