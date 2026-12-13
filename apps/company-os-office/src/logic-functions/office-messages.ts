import { createHash } from 'node:crypto';
import { defineLogicFunction } from 'twenty-sdk/define';
import type { LogicFunctionExecutionContext, RoutePayload } from 'twenty-sdk/logic-function';
import { RestApiClientError } from 'twenty-client-sdk/rest';

import { MAX_OFFICE_MESSAGE_LENGTH, OFFICE_AGENT_ID } from 'src/office/office-commands';
import { readSnapshot, stateClient } from 'src/office/state-store';

const REQUEST_ID = /^[a-z0-9-]{8,50}$/;
const SECRET = /(?:sk-|gh[pousr]_|github_pat_)[a-z0-9_-]{16,}|(?:AKIA[A-Z0-9]{16})|BEGIN [A-Z ]*PRIVATE KEY|eyJ[a-z0-9_-]{15,}\.[a-z0-9_-]+\.[a-z0-9_-]+/i;
const MESSAGE_RECORDS = '/rest/agentOfficeMessages';

type MessageInput = {
  action?: unknown;
  id?: unknown;
  agent?: unknown;
  message?: unknown;
  claim?: unknown;
  videoUrl?: unknown;
};
type MessageRecord = {
  envelope: { authorId: string };
  delivery: 'pending' | 'delivered';
  githubCommit?: string;
};

const recordIdFor = (authorId: string, requestId: string) => {
  const hash = createHash('sha256').update(`${authorId}:${requestId}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20, 32)}`;
};

const getMessage = async (id: string) => {
  try {
    const response = await stateClient().get<{ data: { agentOfficeMessage: MessageRecord } }>(
      `${MESSAGE_RECORDS}/${id}`,
    );
    return response.data.agentOfficeMessage;
  } catch (error) {
    if (error instanceof RestApiClientError && error.status === 404) return null;
    throw error;
  }
};

const handleMessage = async (
  { body, userWorkspaceId }: RoutePayload<MessageInput>,
  context: LogicFunctionExecutionContext,
) => {
  const authorId = userWorkspaceId ?? context?.userWorkspaceId;
  if (!authorId) return { error: 'Une session Twenty est requise.' };
  const requestId = body?.id;
  if (typeof requestId !== 'string' || !REQUEST_ID.test(requestId)) return { error: 'Identifiant de message invalide.' };
  const id = recordIdFor(authorId, requestId);

  const previous = await getMessage(id);
  if (previous) {
    if (previous.envelope.authorId !== authorId) return { error: 'Message introuvable.' };
    return { status: previous.delivery, commit: previous.githubCommit };
  }
  if (body?.action !== 'send') return { error: 'Message introuvable.' };

  const agentId = body.agent;
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (typeof agentId !== 'string' || !OFFICE_AGENT_ID.test(agentId) ||
      !message || message.length > MAX_OFFICE_MESSAGE_LENGTH || SECRET.test(message)) {
    return { error: 'Vérifie le destinataire et le texte du message. Les clés et identifiants secrets restent hors du bus.' };
  }
  const agent = (await readSnapshot())?.agents.find(({ id }) => id === agentId);
  if (!agent) return { error: 'Cet agent est absent de la dernière synchronisation.' };

  const claim = body.claim;
  if (claim && !agent.tasks.some(({ id }) => id === claim)) {
    return { error: 'Cette tâche a changé depuis l’ouverture de la fiche. Actualise le bureau.' };
  }

  let videoUrl: string | undefined;
  if (agentId === 'video') {
    try {
      const url = new URL(typeof body.videoUrl === 'string' ? body.videoUrl : '');
      if (url.protocol !== 'https:' || url.username || url.password) throw new Error();
      videoUrl = url.href;
    } catch {
      return { error: 'Ajoute un lien HTTPS public vers la vidéo.' };
    }
  }

  try {
    await stateClient().post(MESSAGE_RECORDS, {
      id,
      name: `Message à ${agentId}`,
      delivery: 'pending',
      envelope: { authorId, memberId: context?.workspaceMemberId ?? null, agentId, message, claim: claim || null, videoUrl },
    });
  } catch (error) {
    const stored = await getMessage(id);
    if (!stored || stored.envelope.authorId !== authorId) throw error;
    return { status: stored.delivery, commit: stored.githubCommit };
  }

  return { status: 'pending' };
};

export default defineLogicFunction({
  universalIdentifier: '3d504a92-a334-42cf-9eff-40116c4eb51f',
  name: 'office-messages',
  description: 'Déposer un message dans la file de livraison de la boîte d’un agent.',
  handler: handleMessage,
  timeoutSeconds: 12,
  httpRouteTriggerSettings: { path: '/agent-office/messages', httpMethod: 'POST', isAuthRequired: true },
});
