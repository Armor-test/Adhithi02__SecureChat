/** Military-style message classifications (encrypted inside E2E payload). */

export const CLASSIFICATIONS = [
  { id: 'UNCLASSIFIED', label: 'UNCLASSIFIED', color: 'green', border: 'border-green-700', bg: 'bg-green-950/50', text: 'text-green-400' },
  { id: 'CONFIDENTIAL', label: 'CONFIDENTIAL', color: 'yellow', border: 'border-yellow-700', bg: 'bg-yellow-950/50', text: 'text-yellow-400' },
  { id: 'SECRET', label: 'SECRET', color: 'orange', border: 'border-orange-700', bg: 'bg-orange-950/50', text: 'text-orange-400' },
  { id: 'TOP_SECRET', label: 'TOP SECRET', color: 'red', border: 'border-red-700', bg: 'bg-red-950/50', text: 'text-red-400' },
];

export function getClassificationStyle(id) {
  return CLASSIFICATIONS.find((c) => c.id === id) || CLASSIFICATIONS[0];
}

export function packSecurePayload(body, classification = 'UNCLASSIFIED') {
  return JSON.stringify({ v: 1, body, classification });
}

export function unpackSecurePayload(decrypted) {
  try {
    const p = JSON.parse(decrypted);
    if (p?.v === 1 && typeof p.body === 'string') {
      return {
        body: p.body,
        classification: p.classification || 'UNCLASSIFIED',
      };
    }
  } catch {
    /* legacy plaintext messages */
  }
  return { body: decrypted, classification: 'UNCLASSIFIED' };
}
