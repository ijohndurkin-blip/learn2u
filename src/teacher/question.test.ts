import { describe, expect, it } from 'vitest';
import { GATE_FACTORS, makeQuestion } from './question';

describe('teacher gate question', () => {
  it('only uses the 6 to 9 times tables', () => {
    let seed = 7;
    const rng = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let i = 0; i < 500; i++) {
      const q = makeQuestion(rng);
      expect(GATE_FACTORS).toContain(q.a);
      expect(GATE_FACTORS).toContain(q.b);
      expect(q.answer).toBe(q.a * q.b);
    }
  });

  it('gives a different question after a wrong answer', () => {
    const first = { a: 7, b: 8, answer: 56 };
    let n = 0;
    const rng = () => [0.3, 0.6, 0.3, 0.6, 0.9, 0.1][n++ % 6]; // 7×8 again, then 9×6
    expect(makeQuestion(rng, first)).toEqual({ a: 9, b: 6, answer: 54 });
  });
});
