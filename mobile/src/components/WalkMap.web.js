import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import 'maplibre-gl/dist/maplibre-gl.css';
import { DEFAULT_CENTER, FOLLOW_ZOOM, MAP_STYLE_URL, lngLat, routeFeature } from '../services/mapStyle';
import { COLORS } from '../theme/colors';

// The walk map on the web: MapLibre GL with the same free OpenFreeMap style as
// the phone app. A blue dot shows `position`; the map follows it until the user
// drags the map, and the button brings it back. `path` is drawn as a copper line.
export default function WalkMap({ position, path = [], active = false, height = 300 }) {
  const holder = useRef(null);
  const map = useRef(null);
  const dot = useRef(null);
  const loaded = useRef(false);
  const latest = useRef({ position, path, active });
  latest.current = { position, path, active };
  const [following, setFollowing] = useState(true);
  const followingRef = useRef(true);
  followingRef.current = following;

  // Create the map once.
  useEffect(() => {
    let cancelled = false;
    let instance = null;
    import('maplibre-gl').then((module) => {
      const maplibregl = module.default?.Map ? module.default : module;
      if (cancelled || !holder.current) return;
      const start = latest.current.position || DEFAULT_CENTER;
      instance = new maplibregl.Map({
        container: holder.current,
        style: MAP_STYLE_URL,
        center: lngLat(start),
        zoom: latest.current.position ? FOLLOW_ZOOM : 12,
        attributionControl: { compact: true },
      });
      map.current = instance;
      const el = document.createElement('div');
      Object.assign(el.style, {
        width: '18px',
        height: '18px',
        borderRadius: '50%',
        background: COLORS.secondary,
        border: `3px solid ${COLORS.white}`,
        boxShadow: `0 1px 6px ${COLORS.dotShadow}`,
        display: 'none',
      });
      el.setAttribute('data-testid', 'walk-map-dot');
      // The location may already be known by the time the map is ready.
      if (latest.current.position) el.style.display = 'block';
      dot.current = new maplibregl.Marker({ element: el }).setLngLat(lngLat(start)).addTo(instance);
      instance.on('dragstart', () => setFollowing(false));
      instance.on('load', () => {
        const { path: route, active: walking, position: here } = latest.current;
        instance.addSource('walk-route', { type: 'geojson', data: routeFeature(route, walking ? here : null) });
        instance.addLayer({
          id: 'walk-route-line',
          type: 'line',
          source: 'walk-route',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': COLORS.primary, 'line-width': 5 },
        });
        loaded.current = true;
        instance.resize();
      });
    });
    return () => {
      cancelled = true;
      instance?.remove();
      map.current = null;
      loaded.current = false;
    };
  }, []);

  // Re-run on new coordinates, not on every new position object.
  const latitude = position?.latitude;
  const longitude = position?.longitude;

  // Move the dot, and follow it unless the user has dragged the map away.
  const zoomedIn = useRef(false);
  useEffect(() => {
    if (latitude == null || !map.current || !dot.current) return;
    dot.current.setLngLat(lngLat({ latitude, longitude }));
    dot.current.getElement().style.display = 'block';
    if (followingRef.current) {
      map.current.easeTo({
        center: lngLat({ latitude, longitude }),
        ...(zoomedIn.current ? {} : { zoom: FOLLOW_ZOOM }),
        duration: zoomedIn.current ? 600 : 0,
      });
      zoomedIn.current = true;
    }
  }, [latitude, longitude, following]);

  // Update the route line (it ends at the dot during a walk; the dot is an
  // element above the map, so it's always drawn over the line).
  useEffect(() => {
    const end = active && latitude != null ? { latitude, longitude } : null;
    if (loaded.current) map.current?.getSource('walk-route')?.setData(routeFeature(path, end));
  }, [path, active, latitude, longitude]);

  // Each new walk starts following again.
  useEffect(() => {
    if (active) setFollowing(true);
  }, [active]);

  function recenter() {
    setFollowing(true);
    if (position && map.current) map.current.easeTo({ center: lngLat(position), zoom: FOLLOW_ZOOM, duration: 500 });
  }

  return (
    <View style={[styles.container, { height }]}>
      {/* Sized by width/height: MapLibre's CSS makes the holder position: relative. */}
      <View ref={holder} style={styles.holder} testID="walk-map" />
      <Pressable
        onPress={recenter}
        disabled={!position}
        style={({ pressed }) => [
          styles.recenter,
          following && styles.recenterOn,
          !position && styles.disabled,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={following ? 'Following your location' : 'Recenter map on your location'}
      >
        <Ionicons
          name={following ? 'navigate' : 'navigate-outline'}
          size={22}
          color={following ? COLORS.white : COLORS.primary}
        />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 22, backgroundColor: COLORS.track },
  holder: { width: '100%', height: '100%' },
  recenter: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    width: 46,
    height: 46,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
    boxShadow: `0 2px 6px ${COLORS.softShadow}`,
  },
  recenterOn: { backgroundColor: COLORS.primary },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
});
