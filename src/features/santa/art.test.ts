import { describe, expect, it } from "vitest";
import { GRADIENTS, allFurShapes, furLayers, furStrokes } from "./art";
import { LEG_LEFT, COAT, BEARD, HAT, CARTOON_FACE, FACE_SHADE, HEAD_SKIN, type Shape } from "./art";
import { PART_BOXES } from "./sprites";

describe("fur", () => {
  const beard = allFurShapes().find((f) => f.id === "furBeard")!;

  it("is the same every time, so every render and the SVG match", () => {
    expect(furStrokes(beard, 0)).toBe(furStrokes({ ...beard }, 0));
    expect(furLayers(beard)[2].d).toBe(furLayers(beard)[2].d);
  });

  it("has three tones, back to front, getting brighter", () => {
    const layers = furLayers(beard);
    expect(layers.map((l) => l.color)).toEqual(["#b8b2a6", "#e4dfd3", "#ffffff"]);
    expect(layers[0].d).not.toBe(layers[1].d);
  });

  it("draws fewer hairs at lower detail", () => {
    const hairs = (d: string) => (d.match(/M/g) ?? []).length;
    const full = hairs(furLayers(beard, 1)[2].d);
    const half = hairs(furLayers(beard, 0.5)[2].d);
    expect(half).toBeLessThan(full);
    expect(half).toBeGreaterThan(full * 0.4);
  });

  it("gives every patch its own id", () => {
    const ids = allFurShapes().map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThan(10);
  });
});

describe("gradients", () => {
  const lists: Shape[][] = [LEG_LEFT, COAT, BEARD, HAT, CARTOON_FACE, FACE_SHADE, [HEAD_SKIN()]];

  it("every gradient a shape names exists", () => {
    for (const shape of lists.flat()) {
      if (typeof shape.fill === "object") expect(GRADIENTS[shape.fill.gradient]).toBeDefined();
    }
  });

  it("have stops in order between 0 and 1", () => {
    for (const g of Object.values(GRADIENTS)) {
      const offsets = g.stops.map(([o]) => o);
      expect([...offsets].sort((a, b) => a - b)).toEqual(offsets);
      expect(Math.min(...offsets)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...offsets)).toBeLessThanOrEqual(1);
    }
  });
});

describe("sprite boxes", () => {
  it("fit inside the artwork's drawing area", () => {
    for (const box of Object.values(PART_BOXES)) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.w).toBeLessThanOrEqual(320);
      expect(box.y + box.h).toBeLessThanOrEqual(420);
    }
  });

  it("cover the parts they hold", () => {
    // The pieces that stick out furthest: the pom-pom, the boots, the gloves and the beard's tip.
    const inside = (b: { x: number; y: number; w: number; h: number }, x: number, y: number) =>
      x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    expect(inside(PART_BOXES.head, 249, 70)).toBe(true);
    expect(inside(PART_BOXES.head, 160, 214)).toBe(true);
    expect(inside(PART_BOXES.head, 160, 16)).toBe(true);
    expect(inside(PART_BOXES.legL, 100, 388)).toBe(true);
    expect(inside(PART_BOXES.legR, 222, 388)).toBe(true);
    expect(inside(PART_BOXES.armL, 47, 252)).toBe(true);
    expect(inside(PART_BOXES.armR, 273, 252)).toBe(true);
  });
});
