import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { DEFAULT_CENTER, FOLLOW_ZOOM, MAP_STYLE_URL, lngLat, routeFeature } from '../services/mapStyle';
import { COLORS } from '../theme/colors';

// The walk map on iPhone and Android: MapLibre with the free OpenFreeMap style.
// The blue dot is MapLibre's own; the camera follows `position` smoothly until
// the user drags the map, and the button brings it back. `path` is the walk's
// route, drawn as a copper line.
//
// MapLibre is native code that Expo Go doesn't include, so in Expo Go the map
// area shows a note instead; the map appears in a development or store build.
const inExpoGo = Constants.executionEnvironment === 'storeClient';
function loadMapLibre() {
  try {
    return require('@maplibre/maplibre-react-native');
  } catch {
    return null;
  }
}
const MapLibre = inExpoGo ? null : loadMapLibre();
const EMPTY_ROUTE = { type: 'FeatureCollection', features: [] };

function MapLibreWalkMap({ position, path = [], active = false, height = 300 }) {
  const camera = useRef(null);
  const [following, setFollowing] = useState(true);
  const zoomedIn = useRef(false);

  // Re-run on new coordinates, not on every new position object.
  const latitude = position?.latitude;
  const longitude = position?.longitude;

  // Follow the user until they drag the map.
  useEffect(() => {
    if (latitude == null || !camera.current || !following) return;
    camera.current.easeTo({
      center: lngLat({ latitude, longitude }),
      ...(zoomedIn.current ? {} : { zoom: FOLLOW_ZOOM }),
      duration: zoomedIn.current ? 600 : 0,
    });
    zoomedIn.current = true;
  }, [latitude, longitude, following]);

  // Each new walk starts following again.
  useEffect(() => {
    if (active) setFollowing(true);
  }, [active]);

  const route = useMemo(
    () => routeFeature(path, active && latitude != null ? { latitude, longitude } : null),
    [path, active, latitude, longitude],
  );

  function recenter() {
    setFollowing(true);
    if (position && camera.current)
      camera.current.easeTo({ center: lngLat(position), zoom: FOLLOW_ZOOM, duration: 500 });
  }

  return (
    <View style={[styles.container, { height }]}>
      <MapLibre.Map
        style={StyleSheet.absoluteFill}
        mapStyle={MAP_STYLE_URL}
        logo={false}
        compass={false}
        onRegionWillChange={(event) => {
          if (event.nativeEvent?.userInteraction && following) setFollowing(false);
        }}
      >
        <MapLibre.Camera
          ref={camera}
          initialViewState={{ center: lngLat(position || DEFAULT_CENTER), zoom: position ? FOLLOW_ZOOM : 12 }}
        />
        {/* The route layer always exists (empty until there are 2 points) and is
            added before the blue dot, so the dot is always drawn on top of it.
            Adding it only once the walk starts would put it above the dot. */}
        <MapLibre.GeoJSONSource id="walk-route" data={route.geometry.coordinates.length > 1 ? route : EMPTY_ROUTE}>
          <MapLibre.Layer
            id="walk-route-line"
            type="line"
            paint={{ 'line-color': COLORS.primary, 'line-width': 5 }}
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
          />
        </MapLibre.GeoJSONSource>
        {/* Not animated: the route jumps straight to each new reading, so a gliding
            dot would briefly leave the end of the line showing ahead of it. */}
        <MapLibre.UserLocation animated={false} />
      </MapLibre.Map>
      <RecenterButton following={following} disabled={!position} onPress={recenter} />
    </View>
  );
}

// Expo Go can't run MapLibre: explain instead of crashing.
function ExpoGoMapNote({ position, height = 300 }) {
  return (
    <View style={[styles.container, styles.note, { height }]} accessibilityLabel="Map available in the full app build">
      <Ionicons name="map-outline" size={40} color={COLORS.primary} />
      <Text style={styles.noteTitle}>The map shows in the full app build</Text>
      <Text style={styles.noteText}>
        Expo Go can't show this map. Walk tracking, distance and points still work here.
      </Text>
      {position ? (
        <Text style={styles.coords}>
          You're at {position.latitude.toFixed(5)}, {position.longitude.toFixed(5)}
        </Text>
      ) : null}
    </View>
  );
}

export function RecenterButton({ following, disabled, onPress }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.recenter,
        following && styles.recenterOn,
        disabled && styles.disabled,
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
  );
}

export default MapLibre ? MapLibreWalkMap : ExpoGoMapNote;

const styles = StyleSheet.create({
  container: { overflow: 'hidden', borderRadius: 22, backgroundColor: COLORS.track },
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
    shadowColor: COLORS.ink,
    shadowOpacity: 0.18,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 5,
  },
  recenterOn: { backgroundColor: COLORS.primary },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.8 },
  note: { backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, gap: 8 },
  noteTitle: { color: COLORS.ink, fontSize: 17, fontWeight: '800', textAlign: 'center' },
  noteText: { color: COLORS.muted, fontSize: 14, lineHeight: 20, textAlign: 'center' },
  coords: { color: COLORS.secondary, fontSize: 13, fontWeight: '700', marginTop: 4 },
});
