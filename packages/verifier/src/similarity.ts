// Hand-written Levenshtein distance and a 0..1 similarity score.
//
// Strings are compared by Unicode code point after NFC, not by UTF-16 unit or by grapheme:
// - UTF-16 units would split characters outside the Basic Multilingual Plane in two.
// - Graphemes would treat a Bangla consonant plus its vowel sign (e.g. "কো") as one unit, so a
//   wrong vowel sign would cost the same as a wrong letter. Code points make it cheaper, which
//   is what we want for small transcription differences.
// NFC first, so the same text typed in composed or decomposed form compares as equal.

export function levenshtein(a: string, b: string): number {
  const source = toCodePoints(a);
  const target = toCodePoints(b);

  // Classic dynamic programming, keeping only the previous row.
  let previous = Array.from({ length: target.length + 1 }, (_, j) => j);
  for (let i = 1; i <= source.length; i++) {
    const current = [i];
    for (let j = 1; j <= target.length; j++) {
      const cost = source[i - 1] === target[j - 1] ? 0 : 1;
      const deletion = (previous[j] ?? 0) + 1;
      const insertion = (current[j - 1] ?? 0) + 1;
      const substitution = (previous[j - 1] ?? 0) + cost;
      current.push(Math.min(deletion, insertion, substitution));
    }
    previous = current;
  }
  return previous[target.length] ?? 0;
}

// 1 = identical, 0 = nothing in common. Rounded to 4 decimals so that a score that is exactly on
// a threshold (e.g. 1 - 3/10 = 0.7) compares equal to it instead of losing to float rounding.
export function similarity(a: string, b: string): number {
  const maxLength = Math.max(toCodePoints(a).length, toCodePoints(b).length);
  if (maxLength === 0) return 1;
  const score = 1 - levenshtein(a, b) / maxLength;
  return Math.round(score * 10_000) / 10_000;
}

function toCodePoints(text: string): string[] {
  return Array.from(text.normalize("NFC"));
}
