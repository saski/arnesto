// Only these native IDs are reviewed. Listing a route is not proof of entitlement.
export const models = Object.freeze([
  { key: 'astra', label: 'Astra', id: 'gpt-6.2-astra', client: 'codex' },
  { key: 'sol', label: 'Sol', id: 'gpt-6.2-sol', client: 'codex' },
  { key: 'neon', label: 'Neon', id: 'gemini-4-neon-medium', client: 'agy', quota: 'gemini' },
  { key: 'sonnet', label: 'Claude Sonnet 5.5', id: 'claude-sonnet-5-5-medium', client: 'agy', quota: '3p' },
  { key: 'opus', label: 'Claude Opus 5.5', id: 'claude-opus-5-5-medium', client: 'agy', quota: '3p' },
].map(Object.freeze));

export function resolveModel(name) {
  const key = name === 'claude-sonnet' ? 'sonnet' : name === 'claude-opus' ? 'opus' : name;
  return models.find(m => m.key === key || m.id === name);
}

export function requireReviewer(id, client) {
  const match = models.find(m => m.id === id && m.client === client);
  if (!match) throw new Error('Unsupported reviewer for this client; no review sent.');
  return match;
}
