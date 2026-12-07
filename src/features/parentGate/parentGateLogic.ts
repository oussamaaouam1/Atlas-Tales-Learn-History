/** Parent gate (CLAUDE.md hard rule; BUILD_GUIDE §7): a multiplication a young child is unlikely to answer. */
export interface GateChallenge {
  a: number;
  b: number;
}

/** Two factors from 6 to 9, so the answer always has two digits. */
export function makeChallenge(random: () => number = Math.random): GateChallenge {
  const pick = () => 6 + Math.floor(random() * 4);
  return { a: pick(), b: pick() };
}

/** Accepts Western (0-9) and Arabic-Indic (٠-٩) digits, ignoring spaces. */
export function parseAnswer(text: string): number | null {
  const western = text.trim().replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660));
  if (!/^[0-9]{1,3}$/.test(western)) return null;
  return Number(western);
}

export function isCorrect(challenge: GateChallenge, text: string): boolean {
  return parseAnswer(text) === challenge.a * challenge.b;
}
