import { Platform } from 'react-native';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Free forecast API, no key needed: https://open-meteo.com
const FORECAST_URL = 'https://api.open-meteo.com/v1/forecast';
const CACHE_KEY = 'weather:forecast:v1';
const CACHE_MS = 3 * 60 * 60 * 1000;
// Forecasts don't change much within a suburb — reuse the cache within ~10 km.
const CACHE_DEGREES = 0.1;

export async function hasLocationPermission() {
  if (Platform.OS === 'web') return false;
  const { granted } = await Location.getForegroundPermissionsAsync();
  return granted;
}

export async function requestLocationPermission() {
  if (Platform.OS === 'web') return false;
  const { granted } = await Location.requestForegroundPermissionsAsync();
  return granted;
}

async function currentCoords() {
  // A recent last-known position is fine for weather and avoids waiting on GPS.
  const last = await Location.getLastKnownPositionAsync({ maxAge: 6 * 60 * 60 * 1000 });
  const fix = last ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
  return { latitude: fix.coords.latitude, longitude: fix.coords.longitude };
}

// Returns { hourly: { 'YYYY-MM-DDTHH:00': °C }, dailyMax: { 'YYYY-MM-DD': °C } }
// for the next 7 days, or null if location or the network isn't available.
export async function getForecast() {
  if (!(await hasLocationPermission())) return null;
  try {
    const { latitude, longitude } = await currentCoords();

    const cached = JSON.parse((await AsyncStorage.getItem(CACHE_KEY)) || 'null');
    if (
      cached &&
      Date.now() - cached.fetchedAt < CACHE_MS &&
      Math.abs(cached.latitude - latitude) < CACHE_DEGREES &&
      Math.abs(cached.longitude - longitude) < CACHE_DEGREES
    ) {
      return cached.forecast;
    }

    const url =
      `${FORECAST_URL}?latitude=${latitude.toFixed(3)}&longitude=${longitude.toFixed(3)}` +
      '&hourly=temperature_2m&daily=temperature_2m_max&timezone=auto&forecast_days=7';
    const res = await fetch(url);
    if (!res.ok) return cached?.forecast ?? null;
    const data = await res.json();

    const forecast = { hourly: {}, dailyMax: {} };
    data.hourly.time.forEach((time, i) => {
      forecast.hourly[time] = data.hourly.temperature_2m[i];
    });
    data.daily.time.forEach((date, i) => {
      forecast.dailyMax[date] = data.daily.temperature_2m_max[i];
    });

    AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ fetchedAt: Date.now(), latitude, longitude, forecast })).catch(
      () => {},
    );
    return forecast;
  } catch (err) {
    return null;
  }
}
