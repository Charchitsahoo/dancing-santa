import { describe, expect, it, vi } from "vitest";
import { emitMagic, getMagicState, listenerCount, onMagic, setMagicState, subscribeMagicState } from "./magic-bus";

describe("magic bus", () => {
  it("delivers events and stops after unsubscribe", () => {
    const fn = vi.fn();
    const off = onMagic(fn);
    emitMagic({ type: "flash" });
    expect(fn).toHaveBeenCalledTimes(1);
    off();
    emitMagic({ type: "flash" });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(listenerCount()).toBe(0);
  });

  it("survives a listener that unsubscribes while handling", () => {
    const second = vi.fn();
    const off = onMagic(() => off());
    const off2 = onMagic(second);
    emitMagic({ type: "flash" });
    expect(second).toHaveBeenCalled();
    off2();
  });

  it("publishes mode changes once, and only when something changed", () => {
    const sub = vi.fn();
    const off = subscribeMagicState(sub);
    const before = getMagicState();
    setMagicState({ mode: "normal" });
    expect(sub).not.toHaveBeenCalled();
    expect(getMagicState()).toBe(before);
    setMagicState({ mode: "surprise", phase: "show" });
    expect(sub).toHaveBeenCalledTimes(1);
    expect(getMagicState()).toEqual({ mode: "surprise", phase: "show" });
    setMagicState({ mode: "normal", phase: "idle" });
    off();
  });
});
