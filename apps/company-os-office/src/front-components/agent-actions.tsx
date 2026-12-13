import { useEffect, useRef, useState } from 'react';
import { RestApiClient, RestApiClientError } from 'twenty-client-sdk/rest';
import { IconMessage, IconTerminal } from 'twenty-ui/icon';
import { Button, Input, Select, Textarea } from 'twenty-ui/primitives/input';
import { Text } from 'twenty-ui/primitives/typography';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import { GITHUB_REPO, type OfficeAgent } from 'src/office/snapshot';
import {
  MAX_OFFICE_MESSAGE_LENGTH, OFFICE_AGENT_ID, OFFICE_MESSAGES_PATH, type OfficeMessageResult,
} from 'src/office/office-commands';

const bodyStyle = { display: 'grid', gap: theme.spacing[3], minWidth: 0 };

const launcherUrl = (action: 'chat' | 'add', agent: string) => `companyos-office://${action}/${agent}`;

type NewAgentFormProps = { onClose: () => void };

export const NewAgentForm = ({ onClose }: NewAgentFormProps) => {
  const [name, setName] = useState('');
  const slug = name.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const valid = OFFICE_AGENT_ID.test(slug);

  return (
    <section aria-label="Nouvel agent" style={{ ...bodyStyle, maxWidth: 430 }}>
      <label>
        <Text size="sm" weight="medium">Nom de l’agent</Text>
        <Input autoFocus value={name} onValueChange={setName} placeholder="Ex. Veille marché" maxLength={50} />
      </label>
      <Text size="sm" color="secondary">
        Définis sa mission dans Codex, puis valide sa fiche pour l’ajouter à l’équipe.
      </Text>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] }}>
        <Button size="sm" variant="ghost" onClick={onClose}>Annuler</Button>
        {valid
          ? <Button size="sm" color="accent" variant="solid" render={<a href={launcherUrl('add', slug)} />}>Ouvrir le premier 1:1</Button>
          : <Button size="sm" color="accent" variant="solid" disabled>Ouvrir le premier 1:1</Button>}
      </div>
    </section>
  );
};

type AgentActionsProps = { agent: OfficeAgent; name: string };

export const AgentActions = ({ agent, name }: AgentActionsProps) => {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [claim, setClaim] = useState<string>('none');
  const [sending, setSending] = useState(false);
  const [delivery, setDelivery] = useState<'pending' | 'delivered' | null>(null);
  const [commit, setCommit] = useState<string>();
  const [error, setError] = useState('');
  const requestId = useRef<string | null>(null);

  const request = async (action: 'send' | 'status', id: string) =>
    new RestApiClient().post<OfficeMessageResult>(OFFICE_MESSAGES_PATH, {
      action, id, agent: agent.id, message: text, claim: claim === 'none' ? undefined : claim, videoUrl,
    });

  const send = async () => {
    if (sending || !text.trim()) return;
    setSending(true);
    setError('');
    try {
      requestId.current ??= `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      const result = await request('send', requestId.current);
      if ('error' in result) setError(result.error);
      else {
        setDelivery(result.status);
        setCommit(result.commit);
      }
    } catch (failure) {
      const status = failure instanceof RestApiClientError ? ` (HTTP ${failure.status})` : '';
      setError(`Impossible de confirmer le dépôt${status}. Réessaie, le même message ne sera envoyé qu’une fois.`);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    const id = requestId.current;
    if (!open || delivery !== 'pending' || !id) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const result = await request('status', id);
        if (!cancelled && 'status' in result && result.status === 'delivered') {
          setCommit(result.commit);
          setDelivery('delivered');
        }
      } catch {
        // The relay retries independently of the page.
      }
    }, 6_000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [open, delivery]);

  const reset = () => {
    setText('');
    setVideoUrl('');
    setClaim('none');
    setDelivery(null);
    setCommit(undefined);
    setError('');
    requestId.current = null;
  };

  const taskOptions = [{ value: 'none', label: 'Aucune tâche liée' }, ...agent.tasks.map((task) => ({
    value: task.id, label: task.title,
  }))];

  return (
    <div style={bodyStyle}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: theme.spacing[2] }}>
        {OFFICE_AGENT_ID.test(agent.id) && (
          <Button size="sm" startIcon={<IconTerminal />} render={<a href={launcherUrl('chat', agent.id)} />}>
            Ouvrir un 1:1
          </Button>
        )}
        <Button size="sm" startIcon={<IconMessage />} aria-expanded={open} onClick={() => setOpen(!open)}>
          Envoyer un message
        </Button>
      </div>
      {open && (
        <section aria-label={`Message à ${name}`} style={bodyStyle}>
          {delivery ? (
            <div role="status">
              <Text weight="medium">{delivery === 'delivered' ? 'Déposé dans le bus GitHub' : 'Livraison vers GitHub en attente'}</Text>
              {commit && <Text size="sm" render={<a href={`${GITHUB_REPO}/commit/${commit}`} target="_blank" rel="noreferrer" />}>Voir le dépôt ↗</Text>}
            </div>
          ) : (
            <>
              {agent.id === 'video' && <label>
                <Text size="sm" weight="medium">Lien public de la vidéo</Text>
                <Input value={videoUrl} onValueChange={setVideoUrl} type="url" />
              </label>}
              <label>
                <Text size="sm" weight="medium">Message</Text>
                <Textarea value={text} onValueChange={setText} rows={4} maxLength={MAX_OFFICE_MESSAGE_LENGTH}
                  placeholder="Dis-lui ce dont tu as besoin." />
              </label>
              {agent.tasks.length > 0 && (
                <Select.Root value={claim} items={taskOptions} onValueChange={(value) => value && setClaim(value)}>
                  <Select.Trigger size="sm" aria-label="Lier à une tâche">
                    <Select.Value>{taskOptions.find((option) => option.value === claim)?.label}</Select.Value>
                    <Select.Icon />
                  </Select.Trigger>
                  <Select.Portal>
                    <Select.Positioner alignItemWithTrigger={false}>
                      <Select.Popup>
                        <Select.List>{taskOptions.map(({ value, label }) => (
                          <Select.Item key={value} value={value}><Select.ItemText>{label}</Select.ItemText></Select.Item>
                        ))}</Select.List>
                      </Select.Popup>
                    </Select.Positioner>
                  </Select.Portal>
                </Select.Root>
              )}
              {error && <Text role="alert" size="sm">{error}</Text>}
            </>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: theme.spacing[2] }}>
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
              {delivery ? 'Fermer' : 'Annuler'}
            </Button>
            {delivery === 'delivered'
              ? <Button size="sm" onClick={reset}>Nouveau message</Button>
              : !delivery && <Button size="sm" color="accent" variant="solid" loading={sending}
                disabled={sending || !text.trim() || (agent.id === 'video' && !videoUrl.trim())}
                onClick={() => void send()}>Envoyer</Button>}
          </div>
        </section>
      )}
    </div>
  );
};
