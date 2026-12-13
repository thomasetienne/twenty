import { defineLogicFunction } from 'twenty-sdk/define';
import type { RoutePayload } from 'twenty-sdk/logic-function';

const handler = async ({ body, userWorkspaceId }: RoutePayload<Record<string, unknown>>) => {
  if (!userWorkspaceId) return { error: 'Une session du workspace Twenty est requise.' };
  const secret = process.env.DRIVE_STORAGE_SECRET;
  const base = process.env.DRIVE_STORAGE_URL;
  if (!secret || !base) return { error: 'Le stockage Fichiers est en cours de configuration.' };
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { error: 'Requête invalide.' };

  try {
    const target = new URL('/drive', base);
    if (target.protocol !== 'https:' || target.username || target.password) return { error: 'Adresse de stockage invalide.' };
    const response = await fetch(target, {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + secret, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      redirect: 'error',
    });
    if (response.status === 401) return { error: 'Le stockage Fichiers doit être reconnecté.' };
    return await response.json();
  } catch {
    return { error: 'Impossible de joindre le stockage. Réessaie.' };
  }
};

export default defineLogicFunction({
  universalIdentifier: '0246b2e0-fa2b-4ace-966f-0563619c2206',
  name: 'office-drive',
  description: 'Explorer et gérer les fichiers privés du Company OS.',
  handler,
  timeoutSeconds: 12,
  httpRouteTriggerSettings: { path: '/agent-office/drive', httpMethod: 'POST', isAuthRequired: true },
});
