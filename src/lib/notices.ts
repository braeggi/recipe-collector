export type NoticeTone = 'info' | 'success' | 'error';
export type Notice = { tone: NoticeTone; text: string };

const notices: Record<string, Notice> = {
  imported: { tone: 'success', text: 'Als privat gespeichert.' },
  'photo-imported': { tone: 'success', text: 'Als privat gespeichert. Vergleiche Mengen und Schritte mit deinem Foto.' },
  'recipe-saved': { tone: 'success', text: 'Rezept gespeichert.' },
  deleted: { tone: 'success', text: 'Rezept gelöscht.' },
  'visibility-saved': { tone: 'success', text: 'Sichtbarkeit gespeichert.' },
  'friend-sent': { tone: 'success', text: 'Anfrage gesendet.' },
  'friend-not-found': { tone: 'error', text: 'Kein Konto mit dieser E-Mail-Adresse gefunden.' },
  'friend-self': { tone: 'error', text: 'Du kannst dich nicht selbst hinzufügen.' },
  'friend-exists': { tone: 'info', text: 'Ihr seid bereits verbunden oder eine Anfrage ist offen.' },
  'friend-accepted': { tone: 'success', text: 'Freundschaft bestätigt.' },
  'friend-removed': { tone: 'success', text: 'Entfernt.' },
  'link-sent': { tone: 'info', text: 'Wir haben dir einen Link per E-Mail gesendet.' },
  'auth-error': { tone: 'error', text: 'Der Link ist ungültig oder abgelaufen. Fordere einen neuen an.' },
};

export function noticeFor(key: string | null | undefined): Notice | null {
  if (!key) return null;
  return Object.hasOwn(notices, key) ? notices[key] : null;
}
