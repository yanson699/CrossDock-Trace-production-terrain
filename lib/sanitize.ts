export function sanitizeText(value: string, maxLength = 160) {
  return value
    .replace(/[<>`{}]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);
}

export function sanitizeCode(value: string, maxLength = 40) {
  return sanitizeText(value, maxLength)
    .toUpperCase()
    .replace(/[^A-Z0-9/_-]/g, "");
}

export function sanitizeOptional(value?: string, maxLength = 240) {
  const cleaned = sanitizeText(value ?? "", maxLength);
  return cleaned.length ? cleaned : undefined;
}
