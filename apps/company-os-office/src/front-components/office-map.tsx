import { getPublicAssetUrl } from 'twenty-sdk/utils';
import { themeCssVariables as theme } from 'twenty-ui/theme';

import type { OfficeAgent } from 'src/office/snapshot';

export const DESKS = [
  { id: 'prospection', name: 'Prospection', x: 59, y: 98, sprite: 1 },
  { id: 'growth', name: 'Growth', x: 134, y: 98, sprite: 3 },
  { id: 'grok', name: 'Grok · X', x: 210, y: 98, sprite: 0 },
  { id: 'video', name: 'Vidéo', x: 285, y: 98, sprite: 4 },
  { id: 'chief-of-staff', name: 'Bras droit', x: 389, y: 98, sprite: 2 },
  { id: 'ops', name: 'Ops', x: 469, y: 98, sprite: 0 },
  { id: 'quality', name: 'Qualité', x: 73, y: 244, sprite: 3 },
  { id: 'reviewer', name: 'Reviewer', x: 169, y: 244, sprite: 1 },
  { id: 'finance', name: 'Finance', x: 264, y: 244, sprite: 2 },
  { id: 'support', name: 'Support', x: 389, y: 244, sprite: 4 },
  { id: 'delivery', name: 'Delivery', x: 469, y: 244, sprite: 1 },
];

const ROOMS = [
  { label: 'ACQUISITION', x: 30, y: 41 },
  { label: 'PILOTAGE', x: 359, y: 41 },
  { label: 'CONTRÔLE', x: 30, y: 188 },
  { label: 'RELATION', x: 359, y: 188 },
];

export const STATUS = {
  working: { label: 'En cours déclaré', color: '#67d5a4' },
  review: { label: 'À relire', color: '#f4c27a' },
  queued: { label: 'En attente', color: '#99bde6' },
  error: { label: 'Dernier run en échec', color: '#ff9a94' },
  idle: { label: 'Sans tâche active', color: '#a3b6ad' },
} as const;

export type OfficeStatus = keyof typeof STATUS;

export const agentStatus = (agent: OfficeAgent): OfficeStatus => {
  if (agent.tasks.some((task) => task.state === 'IN-PROGRESS')) return 'working';
  if (agent.tasks.some((task) => task.state === 'REVIEW' || task.state === 'SHIPPED')) return 'review';
  if (agent.lastRun && agent.lastRun.result !== 0) return 'error';
  if (agent.pending || agent.tasks.some((task) => task.state === 'CLAIMED')) return 'queued';
  return 'idle';
};

export const agentName = (id: string) => DESKS.find((desk) => desk.id === id)?.name ?? id;

type OfficeMapProps = {
  agents: OfficeAgent[];
  selected: string | null;
  filter: OfficeStatus | 'all';
  onSelect: (id: string) => void;
};

export const OfficeMap = ({ agents, selected, filter, onSelect }: OfficeMapProps) => {
  const agentById = new Map(agents.map((agent) => [agent.id, agent]));

  return (
    <div role="group" aria-label="Plan du bureau" style={{
      overflowX: 'auto', border: `1px solid ${theme.border.color.medium}`,
      borderRadius: theme.border.radius.md, background: '#17211f',
    }}>
      <div style={{ minWidth: 450, position: 'relative', aspectRatio: '528 / 304' }}>
        <img
          src={getPublicAssetUrl('art/bureau.png')}
          alt=""
          style={{ width: '100%', height: '100%', position: 'absolute', imageRendering: 'pixelated' }}
        />
        {ROOMS.map((room) => (
          <span key={room.label} style={{
            position: 'absolute', left: `${room.x / 5.28}%`, top: `${room.y / 3.04}%`,
            color: '#f8ead2', background: '#142525', padding: '4px 7px', borderRadius: 4,
            letterSpacing: 1.5, fontSize: 9, fontWeight: 700, fontFamily: 'monospace',
            pointerEvents: 'none',
          }}>{room.label}</span>
        ))}
        {DESKS.map((desk) => {
          const agent = agentById.get(desk.id);
          if (!agent) return null;
          const state = agentStatus(agent);
          const setting = STATUS[state];
          const isSelected = selected === desk.id;

          return (
            <button type="button" key={desk.id}
              onClick={() => onSelect(desk.id)}
              aria-label={`${desk.name} · ${setting.label}`}
              aria-pressed={isSelected}
              style={{
                position: 'absolute', left: `${desk.x / 5.28}%`, top: `${(desk.y - 20) / 3.04}%`,
                transform: isSelected ? 'translate(-50%, -3px)' : 'translateX(-50%)',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2,
                background: 'transparent', border: 0, borderRadius: 7, cursor: 'pointer',
                padding: '1px 3px', color: '#fff8ec', fontFamily: 'inherit',
                opacity: filter === 'all' || filter === state || isSelected ? 1 : 0.3,
              }}>
              <img src={getPublicAssetUrl(`art/agent-${desk.sprite}.png`)} alt="" style={{
                width: 'clamp(28px, 5vw, 58px)', height: 'clamp(28px, 5vw, 58px)',
                imageRendering: 'pixelated', filter: isSelected
                  ? 'drop-shadow(0 0 3px #f4c27a)' : 'drop-shadow(0 2px 0 #18221e)',
              }} />
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap',
                background: isSelected ? '#ffe4ae' : '#20302c',
                color: isSelected ? '#26352b' : '#fff8ec',
                border: `1px solid ${isSelected ? '#ffe4ae' : '#53645b'}`,
                borderRadius: 5, padding: '3px 6px', fontSize: 10, fontWeight: 700,
              }}>
                <span aria-hidden style={{ width: 6, height: 6, background: setting.color, borderRadius: '50%' }} />
                {desk.name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
