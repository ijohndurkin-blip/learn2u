/**
 * The adult check behind the gear: a times-table question from the 6, 7, 8 and 9
 * times tables only. Pupils may know the 2, 5 and 10 times tables from Year 2.
 */
export const GATE_FACTORS = [6, 7, 8, 9];

export interface GateQuestion {
  a: number;
  b: number;
  answer: number;
}

export function makeQuestion(rng: () => number = Math.random, previous?: GateQuestion): GateQuestion {
  for (;;) {
    const a = GATE_FACTORS[Math.floor(rng() * GATE_FACTORS.length) % GATE_FACTORS.length];
    const b = GATE_FACTORS[Math.floor(rng() * GATE_FACTORS.length) % GATE_FACTORS.length];
    if (!previous || a !== previous.a || b !== previous.b) return { a, b, answer: a * b };
  }
}
