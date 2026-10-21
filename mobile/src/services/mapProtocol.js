import { validCoordinate } from './walkMath';

export const MAP_PROTOCOL_VERSION = 1;

export const MAP_COMMAND = Object.freeze({
  SET_POSITION: 'SET_POSITION',
  SET_PATH: 'SET_PATH',
  SET_MODE: 'SET_MODE',
  SET_GEOLOCATION: 'SET_GEOLOCATION',
  CENTER_USER: 'CENTER_USER',
});

export const MAP_EVENT = Object.freeze({
  READY: 'READY',
  ACK: 'ACK',
  ERROR: 'ERROR',
  POSITION: 'POSITION',
  GEO_ERROR: 'GEO_ERROR',
});

const COMMANDS = new Set(Object.values(MAP_COMMAND));
const EVENTS = new Set(Object.values(MAP_EVENT));

export function createMapCommand(type, payload = {}, requestId) {
  if (!COMMANDS.has(type)) throw new Error(`Unknown map command: ${String(type)}`);
  if (typeof requestId !== 'string' || requestId.length === 0) {
    throw new Error('Map command requires a requestId.');
  }
  return { version: MAP_PROTOCOL_VERSION, direction: 'native-to-map', type, requestId, payload };
}

export function sanitizeMapPoint(point) {
  if (!validCoordinate(point)) return null;
  return { latitude: point.latitude, longitude: point.longitude };
}

export function sanitizeMapPath(path) {
  return Array.isArray(path) ? path.map(sanitizeMapPoint).filter(Boolean) : [];
}

export function parseMapEvent(raw) {
  let message;
  try {
    message = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return { ok: false, reason: 'invalid-json' };
  }
  if (!message || typeof message !== 'object' || Array.isArray(message)) {
    return { ok: false, reason: 'invalid-envelope' };
  }
  if (message.version !== MAP_PROTOCOL_VERSION) return { ok: false, reason: 'unsupported-version' };
  if (message.direction !== 'map-to-native' || !EVENTS.has(message.type)) {
    return { ok: false, reason: 'unknown-event' };
  }
  return {
    ok: true,
    message: {
      version: message.version,
      direction: message.direction,
      type: message.type,
      requestId: typeof message.requestId === 'string' ? message.requestId : null,
      payload: message.payload && typeof message.payload === 'object' ? message.payload : {},
    },
  };
}

export function commandInjectionScript(command) {
  const serialized = JSON.stringify(command).replace(/</g, '\\u003c');
  return `window.VitailMap.receive(${serialized}); true;`;
}
