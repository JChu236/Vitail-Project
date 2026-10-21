import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { LEAFLET_MAP_DOCUMENT } from '../services/leafletMapDocument';
import { createMapCommand, MAP_COMMAND, MAP_EVENT, parseMapEvent, sanitizeMapPath, sanitizeMapPoint } from '../services/mapProtocol';

export default function WalkMap({
  position,
  path = [],
  active = false,
  paused = false,
  height = 210,
  webGeolocation = false,
  onWebPosition,
  onWebLocationError,
}) {
  const frame = useRef(null);
  const sequence = useRef(0);
  const ready = useRef(false);
  const snapshot = useRef({ position, path, active, paused, webGeolocation });
  const [error, setError] = useState('');

  useEffect(() => {
    snapshot.current = { position, path, active, paused, webGeolocation };
  }, [active, path, paused, position, webGeolocation]);

  const send = useCallback((type, payload = {}) => {
    if (!ready.current || !frame.current?.contentWindow) return;
    frame.current.contentWindow.postMessage(createMapCommand(type, payload, `web-map-${++sequence.current}`), '*');
  }, []);

  const sync = useCallback(() => {
    const value = snapshot.current;
    send(MAP_COMMAND.SET_MODE, { mode: value.paused ? 'paused' : value.active ? 'active' : 'idle' });
    send(MAP_COMMAND.SET_GEOLOCATION, { enabled: value.webGeolocation && !value.paused });
    send(MAP_COMMAND.SET_PATH, { points: sanitizeMapPath(value.path) });
    const point = sanitizeMapPoint(value.position);
    if (point) send(MAP_COMMAND.SET_POSITION, { point, center: true });
  }, [send]);

  useEffect(() => {
    const listener = (event) => {
      if (event.source !== frame.current?.contentWindow) return;
      const parsed = parseMapEvent(event.data);
      if (!parsed.ok) return;
      if (parsed.message.type === MAP_EVENT.READY) {
        ready.current = true;
        setError('');
        sync();
      } else if (parsed.message.type === MAP_EVENT.POSITION) {
        onWebPosition?.(parsed.message.payload.point);
      } else if (parsed.message.type === MAP_EVENT.GEO_ERROR) {
        onWebLocationError?.(parsed.message.payload.message);
      } else if (parsed.message.type === MAP_EVENT.ERROR) setError('The map could not update.');
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, [onWebLocationError, onWebPosition, sync]);

  useEffect(() => { if (ready.current) sync(); }, [active, path, paused, position, sync, webGeolocation]);

  return (
    <View style={[styles.container, active && styles.active, { height }]}>
      {React.createElement('iframe', {
        ref: frame,
        title: 'Walk map',
        srcDoc: LEAFLET_MAP_DOCUMENT,
        style: { width: '100%', height: '100%', border: 0 },
      })}
      {error ? <View style={styles.error}><Text style={styles.errorText}>{error}</Text></View> : null}
      <Pressable
        onPress={() => send(MAP_COMMAND.CENTER_USER)}
        disabled={!position}
        style={[styles.locate, !position && styles.disabled]}
      >
        <Text style={styles.locateText}>◎</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 22, backgroundColor: '#DDD9D0' },
  active: { borderRadius: 0 },
  error: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', backgroundColor: '#DDD9D0' },
  errorText: { color: '#687078' },
  locate: { position: 'absolute', right: 12, bottom: 12, width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF' },
  locateText: { color: '#0F4C81', fontSize: 30, lineHeight: 34, fontWeight: '700' },
  disabled: { opacity: 0.45 },
});
