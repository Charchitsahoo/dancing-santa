/** Cheap deterministic pseudo-random number in [0, 1) from a number. Same input, same output. */
export function hash01(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}
