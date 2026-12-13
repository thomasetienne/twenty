import { useEffect, useRef, useState } from 'react';
import { RestApiClient } from 'twenty-client-sdk/rest';
import { defineFrontComponent } from 'twenty-sdk/define';
import { InlineBanner } from 'twenty-ui/components/feedback';
import { LightIconButton } from 'twenty-ui/components/input';
import { IconArrowUpRight, IconBrandGithub, IconPlus, IconRefresh } from 'twenty-ui/icon';
import { Status } from 'twenty-ui/primitives/data-display';
import { Skeleton } from 'twenty-ui/primitives/feedback';
import { Button, Select } from 'twenty-ui/primitives/input';
import { ListItem } from 'twenty-ui/primitives/navigation';
import { Card } from 'twenty-ui/primitives/surfaces';
import { Heading, Text } from 'twenty-ui/primitives/typography';
import { themeCssVariables as theme } from 'twenty-ui/theme';
import 'twenty-ui/style.css';

import { AgentActions, NewAgentForm } from './agent-actions';
import { MAIN_PAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { agentName, agentStatus, OfficeMap, STATUS, type OfficeStatus } from './office-map';
import { GITHUB_REPO, type OfficeAgent, type OfficeSnapshot, READ_SNAPSHOT_PATH } from 'src/office/snapshot';

const FILTERS: { value: OfficeStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'Tous les statuts' },
  { value: 'working', label: 'En cours' },
  { value: 'review', label: 'À relire' },
  { value: 'queued', label: 'En attente' },
  { value: 'error', label: 'En échec' },
];

const STATUS_COLORS = {
  working: 'blue',
  review: 'amber',
  queued: 'gray',
  error: 'red',
  idle: 'gray',
} as const;

const TASK_LABELS = {
  CLAIMED: 'Prise en charge',
  'IN-PROGRESS': 'En cours',
  REVIEW: 'À relire',
  SHIPPED: 'Livrée',
  DONE: 'Terminée',
  RELEASED: 'Libérée',
};

const formatTime = (date: string) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris',
  }).format(new Date(date));

type OfficeSelectProps<TValue extends string> = {
  label: string;
  value: TValue;
  items: { value: TValue; label: string }[];
  onChange: (value: TValue) => void;
};

const OfficeSelect = <TValue extends string,>({
  label,
  value,
  items,
  onChange,
}: OfficeSelectProps<TValue>) => (
  <Select.Root
    value={value}
    items={items}
    onValueChange={(next) => {
      if (next !== null) onChange(next);
    }}
  >
    <Select.Trigger size="sm" aria-label={label} style={{ width: 'fit-content', minWidth: 140, maxWidth: '100%' }}>
      <Select.Value>{items.find((item) => item.value === value)?.label}</Select.Value>
      <Select.Icon />
    </Select.Trigger>
    <Select.Portal>
      <Select.Positioner alignItemWithTrigger={false} sideOffset={4}>
        <Select.Popup>
          <Select.List>
            {items.map((item) => (
              <Select.Item key={item.value} value={item.value}>
                <Select.ItemText>{item.label}</Select.ItemText>
                <Select.ItemIndicator />
              </Select.Item>
            ))}
          </Select.List>
        </Select.Popup>
      </Select.Positioner>
    </Select.Portal>
  </Select.Root>
);

type AgentDetailProps = {
  agent: OfficeAgent;
  agents: OfficeAgent[];
  commit: string;
  onSelect: (id: string) => void;
};

const AgentDetail = ({ agent, agents, commit, onSelect }: AgentDetailProps) => {
  const state = agentStatus(agent);
  const claimsUrl = `${GITHUB_REPO}/blob/${commit}/bus/claims.md`;

  return (
    <Card.Root render={<section />} aria-label={`Fiche de ${agentName(agent.id)}`}>
      <Card.Header style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: theme.spacing[2] }}>
        <OfficeSelect
          label="Choisir un agent"
          value={agent.id}
          items={agents.map(({ id }) => ({ value: id, label: agentName(id) }))}
          onChange={onSelect}
        />
        <Status color={STATUS_COLORS[state]}>{STATUS[state].label}</Status>
      </Card.Header>
      <Card.Content divider style={{ display: 'grid', gap: theme.spacing[3] }}>
        <AgentActions key={agent.id} agent={agent} name={agentName(agent.id)} />
        <Text size="sm" color="secondary">{agent.role}</Text>
      </Card.Content>
      <Card.Content divider style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: theme.spacing[2] }}>
        <Heading level={2} size="md">Tâches ouvertes</Heading>
        {agent.tasks.length === 0 && <Text size="sm" color="tertiary">Aucune tâche ouverte.</Text>}
        {agent.tasks.map((task) => (
          <ListItem
            key={task.id}
            render={<a href={claimsUrl} target="_blank" rel="noreferrer" />}
            description={`${TASK_LABELS[task.state]} · ${formatTime(task.updatedAt)}`}
            descriptionPlacement="below"
          >
            {task.title}
          </ListItem>
        ))}
        {agent.pending > 0 && (
          <ListItem
            render={<a href={`${GITHUB_REPO}/tree/${commit}/bus/inbox/${agent.id}`} target="_blank" rel="noreferrer" />}
            endIcon={<IconArrowUpRight size={14} />}
          >
            {agent.pending} message{agent.pending > 1 ? 's' : ''} dans la boîte
          </ListItem>
        )}
      </Card.Content>
      <Card.Content divider style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: theme.spacing[2] }}>
        <Heading level={2} size="md">Dernier résultat</Heading>
        {agent.lastRun ? <>
          <Text size="sm">
            {agent.lastRun.summary || (agent.lastRun.result ? 'Exécution en échec' : 'Exécution terminée')}
          </Text>
          <ListItem
            render={<a href={`${GITHUB_REPO}/blob/${commit}/${agent.lastRun.logPath}`} target="_blank" rel="noreferrer" />}
            description={formatTime(agent.lastRun.at)}
            endIcon={<IconArrowUpRight size={14} />}
          >
            Voir le journal
          </ListItem>
        </> : <Text size="sm" color="tertiary">Aucun résultat publié.</Text>}
      </Card.Content>
    </Card.Root>
  );
};

const MainPage = () => {
  const [snapshot, setSnapshot] = useState<OfficeSnapshot | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);
  const [addingAgent, setAddingAgent] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [filter, setFilter] = useState<OfficeStatus | 'all'>('all');
  const controller = useRef<AbortController | null>(null);

  const refresh = async () => {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setLoading(true);
    try {
      const result = await new RestApiClient().get<{ snapshot: OfficeSnapshot | null }>(
        READ_SNAPSHOT_PATH, { signal: request.signal },
      );
      if (!request.signal.aborted) {
        setSnapshot(result.snapshot);
        setError(false);
      }
    } catch {
      if (!request.signal.aborted) setError(true);
    } finally {
      if (!request.signal.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    const timer = setInterval(() => void refresh(), 90_000);
    return () => {
      clearInterval(timer);
      controller.current?.abort();
    };
  }, []);

  const agents = snapshot?.agents ?? [];
  const visible = agents.filter((agent) => filter === 'all' || filter === agentStatus(agent));
  const current = visible.find((agent) => agent.id === selected)
    ?? visible.find((agent) => agentStatus(agent) === 'working') ?? visible[0];
  const running = agents.filter((agent) => agentStatus(agent) === 'working').length;
  const inbox = agents.reduce((total, agent) => total + agent.pending, 0);

  return (
    <div style={{ color: theme.font.color.primary }}>
      <div role="group" aria-label="Suivi du bureau" style={{
        display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
        gap: theme.spacing[2], padding: `${theme.spacing[2]} ${theme.spacing[4]}`,
        borderBottom: `1px solid ${theme.border.color.light}`,
      }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: theme.spacing[3], alignItems: 'center' }}>
          {snapshot && <>
            <OfficeSelect label="Filtrer par statut" value={filter} items={FILTERS} onChange={setFilter} />
            <Text size="sm" color="secondary">
              {agents.length} agents · {running} avec une tâche en cours · {inbox} messages dans le bus
            </Text>
          </>}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing[1] }}>
          {snapshot && (
            <Text
              size="sm"
              color="tertiary"
              render={<a
                href={`${GITHUB_REPO}/commit/${snapshot.commit}`}
                target="_blank"
                rel="noreferrer"
              />}
              style={{ display: 'inline-flex', alignItems: 'center', gap: theme.spacing[1] }}
            >
              <IconBrandGithub aria-hidden size={14} />
              GitHub · {formatTime(snapshot.committedAt)}
              <IconArrowUpRight aria-hidden size={12} />
            </Text>
          )}
          <LightIconButton
            size="sm"
            aria-label="Actualiser le bureau"
            tooltip="Actualiser"
            onClick={() => void refresh()}
            disabled={loading}
          >
            <IconRefresh />
          </LightIconButton>
          <Button size="sm" startIcon={<IconPlus />} aria-expanded={addingAgent} onClick={() => setAddingAgent(!addingAgent)}>Nouvel agent</Button>
        </div>
      </div>
      <div style={{ display: 'grid', gap: theme.spacing[4], padding: theme.spacing[4] }}>
        {addingAgent && <NewAgentForm onClose={() => setAddingAgent(false)} />}
        {error && <InlineBanner status="warning">Impossible d’actualiser le bureau.</InlineBanner>}
        {!snapshot && !error && (
          loading ? <Skeleton layout="block" width="100%" height={240} aria-label="Lecture de l’état du Company OS" />
            : <Text color="secondary">Première synchronisation GitHub en attente.</Text>
        )}
        {snapshot && <div style={{
          display: 'flex', flexWrap: 'wrap', gap: theme.spacing[4], alignItems: 'flex-start',
        }}>
          <div style={{ flex: '3 1 500px', minWidth: 0 }}>
            <OfficeMap agents={agents} selected={current?.id ?? null} filter={filter} onSelect={(id) => {
              setFilter('all');
              setSelected(id);
            }} />
          </div>
          <aside style={{ flex: '1 1 295px', minWidth: 0 }}>
            {current
              ? <AgentDetail agent={current} agents={visible} commit={snapshot.commit} onSelect={setSelected} />
              : <Text color="secondary">Aucun agent dans ce filtre.</Text>}
          </aside>
        </div>}
      </div>
    </div>
  );
};

export default defineFrontComponent({
  universalIdentifier: MAIN_PAGE_FRONT_COMPONENT_UNIVERSAL_IDENTIFIER,
  name: 'bureau-des-agents',
  description: 'Carte et état des tâches du Company OS.',
  component: MainPage,
});
