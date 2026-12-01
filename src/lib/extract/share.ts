export function extractUrlFromText(text: string | null | undefined): string {
  return text?.match(/https?:\/\/\S+/)?.[0] ?? '';
}
