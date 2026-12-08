import { describe, expect, it } from "vitest";
import { hashSeed, inteiro, pick, seededRandom, shuffle } from "./rng.js";

describe("rng", () => {
  it("hashSeed é estável (valores congelados)", () => {
    expect(hashSeed("abc")).not.toBe(hashSeed("abd"));
    expect([hashSeed("abc"), hashSeed("masmorra")]).toMatchInlineSnapshot(`
      [
        482950588,
        53253762,
      ]
    `);
  });

  it("seededRandom repete a sequência para a mesma semente", () => {
    const a = seededRandom("x");
    const b = seededRandom("x");
    const sa = Array.from({ length: 3 }, () => a());
    expect(Array.from({ length: 3 }, () => b())).toEqual(sa);
    expect(sa.every(v => v >= 0 && v < 1)).toBe(true);
    expect(sa).toMatchInlineSnapshot(`
      [
        0.152479556389153,
        0.19745178194716573,
        0.20770923607051373,
      ]
    `);
  });

  it("pick, shuffle e inteiro são determinísticos e respeitam limites", () => {
    const r = seededRandom("y");
    const lista = [1, 2, 3, 4, 5];
    expect(lista).toContain(pick(r, lista));
    const emb = shuffle(r, lista);
    expect([...emb].sort()).toEqual(lista);
    expect(lista).toEqual([1, 2, 3, 4, 5]);
    for (let i = 0; i < 200; i++) {
      const v = inteiro(r, 3, 7);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThanOrEqual(7);
    }
    expect(() => pick(r, [])).toThrow();
    expect(() => inteiro(r, 2, 1)).toThrow();
  });
});
