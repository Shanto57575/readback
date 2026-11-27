// Text normalization used before every comparison, so "Chicken-Burger!" and "chicken burger"
// are the same string. The menu API stores aliases normalized with this same function.

const BANGLA_DIGIT_ZERO = 0x09e6; // '০'; the Bangla digits ০-৯ are U+09E6..U+09EF

export function normalizeText(input: string): string {
  return (
    input
      // One canonical form for Bangla vowel signs and other composed characters.
      .normalize("NFC")
      .toLowerCase()
      .replace(/[০-৯]/g, (digit) => String(digit.charCodeAt(0) - BANGLA_DIGIT_ZERO))
      // Punctuation and symbols (including the Bangla danda '।') become a space, so
      // "coca-cola" becomes "coca cola". Combining marks (\p{M}) are kept: Bangla needs them.
      .replace(/[\p{P}\p{S}]/gu, " ")
      .replace(/\s+/g, " ")
      .trim()
  );
}
