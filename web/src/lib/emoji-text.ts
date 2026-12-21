/** True when the string is only emoji graphemes (and whitespace). */
export function isEmojiOnlyText(value: string) {
  const text = value.trim();
  if (!text) return false;
  const remainder = text
    .replace(/\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|\uFE0F|\uFE0E)?(?:\u200D\p{Extended_Pictographic}(?:\p{Emoji_Modifier}|\uFE0F|\uFE0E)?)*/gu, "")
    .replace(/\p{Regional_Indicator}{2}/gu, "")
    .replace(/[0-9#*]\uFE0F?\u20E3/g, "")
    .replace(/[\uFE0F\uFE0E\u200D\u20E3]/g, "")
    .replace(/\s+/g, "");
  return remainder.length === 0;
}
