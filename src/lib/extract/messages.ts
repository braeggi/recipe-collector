import type { ExtractErrorCode } from './errors';

const messages: Record<ExtractErrorCode, string> = {
  INVALID_URL: 'Das ist keine gültige Webadresse.',
  INVALID_PHOTO: 'Dieses Foto lässt sich nicht verwenden. Nimm ein anderes Bild, am besten als JPEG.',
  UPLOAD_FAILED: 'Die Fotos liessen sich nicht hochladen. Prüfe deine Verbindung und versuche es erneut.',
  FETCH_FAILED: 'Die Seite liess sich nicht laden. Versuche es später erneut oder mit einem anderen Link.',
  INSUFFICIENT_CONTENT: 'In diesem Video steht kein vollständiges Rezept. Nimm den Rezept-Link aus der Beschreibung oder der Bio.',
  NOT_A_RECIPE: 'Auf dieser Seite wurde kein Rezept gefunden.',
  QUOTA_EXCEEDED: 'Du hast heute alle 10 Importe verbraucht. Morgen geht es weiter.',
  AI_FAILED: 'Das Rezept liess sich nicht auswerten. Versuche es erneut.',
};

export function isExtractErrorCode(value: string): value is ExtractErrorCode {
  return Object.hasOwn(messages, value);
}

export function extractErrorMessage(code: ExtractErrorCode): string {
  return messages[code];
}
