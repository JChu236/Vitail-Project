import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { LEAFLET_MAP_DOCUMENT } from '../services/leafletMapDocument';
import {
  commandInjectionScript,
  createMapCommand,
  MAP_COMMAND,
  MAP_EVENT,
  parseMapEvent,
  sanitizeMapPath,
  sanitizeMapPoint,
} from '../services/mapProtocol';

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
  const webView = useRef(null);
  const sequence = useRef(0);
  const ready = useRef(false);
  const snapshot = useRef({ position, path, active, paused, webGeolocation });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [key, setKey] = useState(0);

  useEffect(() => {
    snapshot.current = { position, path, active, paused, webGeolocation };
  }, [active, path, paused, position, webGeolocation]);

  const send = useCallback((type, payload = {}) => {
    if (!ready.current || !webView.current) return;
    const command = createMapCommand(type, payload, `map-${++sequence.current}`);
    webView.current.injectJavaScript(commandInjectionScript(command));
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
    if (!ready.current) return;
    send(MAP_COMMAND.SET_MODE, { mode: paused ? 'paused' : active ? 'active' : 'idle' });
  }, [active, paused, send]);
  useEffect(() => {
    if (ready.current) send(MAP_COMMAND.SET_GEOLOCATION, { enabled: webGeolocation && !paused });
  }, [paused, send, webGeolocation]);
  useEffect(() => { if (ready.current) send(MAP_COMMAND.SET_PATH, { points: sanitizeMapPath(path) }); }, [path, send]);
  useEffect(() => {
    const point = sanitizeMapPoint(position);
    if (ready.current && point) send(MAP_COMMAND.SET_POSITION, { point, center: active });
  }, [active, position, send]);

  const onMessage = (event) => {
    const parsed = parseMapEvent(event.nativeEvent.data);
    if (!parsed.ok) return;
    if (parsed.message.type === MAP_EVENT.READY) {
      ready.current = true;
      setLoading(false);
      setError('');
      sync();
    } else if (parsed.message.type === MAP_EVENT.POSITION) {
      onWebPosition?.(parsed.message.payload.point);
    } else if (parsed.message.type === MAP_EVENT.GEO_ERROR) {
      onWebLocationError?.(parsed.message.payload.message);
    } else if (parsed.message.type === MAP_EVENT.ERROR) {
      setError('The map could not update. Walk tracking is still active.');
      setLoading(false);
    }
  };

  const retry = () => {
    ready.current = false;
    setError('');
    setLoading(true);
    setKey((value) => value + 1);
  };

  return (
    <View style={[styles.container, active && styles.active, { height }]}>
      <WebView
        key={key}
        ref={webView}
        source={{ html: LEAFLET_MAP_DOCUMENT, baseUrl: 'https://vitail.local' }}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        geolocationEnabled
        setSupportMultipleWindows={false}
        onMessage={onMessage}
        onLoadStart={() => { ready.current = false; setLoading(true); }}
        onError={() => { setLoading(false); setError('Map unavailable. Walk tracking is still active.'); }}
        style={styles.webView}
      />
      {loading && !error ? (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color="#CD533B" />
          <Text style={styles.overlayText}>Loading map…</Text>
        </View>
      ) : null}
      {error ? (
        <View style={styles.overlay}>
          <Text style={styles.overlayText}>{error}</Text>
          <Pressable onPress={retry} style={styles.retry}><Text style={styles.retryText}>Retry</Text></Pressable>
        </View>
      ) : null}
      {!error ? (
        <Pressable
          onPress={() => send(MAP_COMMAND.CENTER_USER)}
          disabled={!position}
          style={[styles.locate, !position && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel="Centre map on current location"
        >
          <Text style={styles.locateText}>◎</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 22, backgroundColor: '#DDD9D0', elevation: 3 },
  active: { borderRadius: 0, elevation: 0 },
  webView: { ...StyleSheet.absoluteFillObject, backgroundColor: '#DDD9D0' },
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 20, backgroundColor: '#DDD9D0' },
  overlayText: { color: '#687078', fontSize: 13, textAlign: 'center' },
  retry: { minWidth: 76, minHeight: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#FFFCF7' },
  retryText: { color: '#CD533B', fontWeight: '800' },
  locate: { position: 'absolute', right: 12, bottom: 12, width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', elevation: 5 },
  locateText: { color: '#CD533B', fontSize: 30, lineHeight: 34, fontWeight: '700' },
  disabled: { opacity: 0.45 },
});
