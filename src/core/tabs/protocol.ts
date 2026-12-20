/** Multi-tab message protocol (F05). Messages from other tabs are untrusted: always parse. */
import { TABS } from '../../config';

export type TabRole = 'main' | 'A' | 'B';

export type BusBody =
  | { type: 'hello'; role: TabRole }
  | { type: 'heartbeat'; role: TabRole; active: boolean; epoch: number; since: number; hasPip: boolean }
  | { type: 'claim'; epoch: number }
  | { type: 'hidden' }
  | { type: 'visible' }
  | { type: 'bye' }
  | { type: 'looking'; t: number }
  | { type: 'pip-transfer'; to: 'A' | 'B'; y: number; vy: number; facing: -1 | 1 }
  | { type: 'pip-ack' }
  | { type: 'state'; gateOpen: number; bridgeOut: number }
  | { type: 'level-complete' }
  | { type: 'ping'; nonce: string };

export type BusMessage = BusBody & { from: string };

type Rec = Record<string, unknown>;

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isRole = (v: unknown): v is TabRole => v === 'main' || v === 'A' || v === 'B';

/** Validates a raw value as a bus message; returns `null` if anything is off. */
export function parseBusMessage(raw: unknown): BusMessage | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null;
  const m = raw as Rec;
  const from = m.from;
  if (typeof from !== 'string' || from.length < 1 || from.length > 64) return null;
  switch (m.type) {
    case 'hello':
      return isRole(m.role) ? { type: 'hello', role: m.role, from } : null;
    case 'heartbeat': {
      const { role, active, epoch, since, hasPip } = m;
      if (!isRole(role) || typeof active !== 'boolean' || typeof hasPip !== 'boolean') return null;
      if (!isNum(epoch) || !isNum(since)) return null;
      return { type: 'heartbeat', role, active, epoch, since, hasPip, from };
    }
    case 'claim':
      return isNum(m.epoch) ? { type: 'claim', epoch: m.epoch, from } : null;
    case 'hidden':
    case 'visible':
    case 'bye':
    case 'pip-ack':
    case 'level-complete':
      return { type: m.type, from };
    case 'looking':
      return isNum(m.t) ? { type: 'looking', t: m.t, from } : null;
    case 'pip-transfer': {
      const { to, y, vy, facing } = m;
      if ((to !== 'A' && to !== 'B') || !isNum(y) || !isNum(vy)) return null;
      if (facing !== -1 && facing !== 1) return null;
      return { type: 'pip-transfer', to, y, vy, facing, from };
    }
    case 'state':
      return isNum(m.gateOpen) && isNum(m.bridgeOut)
        ? { type: 'state', gateOpen: m.gateOpen, bridgeOut: m.bridgeOut, from }
        : null;
    case 'ping': {
      const nonce = m.nonce;
      return typeof nonce === 'string' && nonce.length <= 64 ? { type: 'ping', nonce, from } : null;
    }
    default:
      return null;
  }
}

export interface StorageEnvelope {
  id: string;
  t: number;
  msg: BusMessage;
}

export function encodeStorageEnvelope(env: StorageEnvelope): string {
  return JSON.stringify(env);
}

export function decodeStorageEnvelope(text: string | null): StorageEnvelope | null {
  if (text === null) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Rec;
  if (typeof r.id !== 'string' || r.id.length === 0 || r.id.length > 96 || !isNum(r.t)) return null;
  const msg = parseBusMessage(r.msg);
  return msg ? { id: r.id, t: r.t, msg } : null;
}

/** How many ids the storage fallback remembers to drop duplicates. */
export const SEEN_IDS = TABS.seenIds;
