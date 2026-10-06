import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { supabase } from './supabase';

const TASK = 'van-location-task';
const VAN_KEY = 'tracking_van_id';

// Precisa ser definida no escopo do módulo (importado no layout raiz) para rodar em segundo plano.
if (Platform.OS !== 'web') {
  TaskManager.defineTask(TASK, async ({ data, error }: TaskManager.TaskManagerTaskBody<{ locations: Location.LocationObject[] }>) => {
    if (error || !data?.locations?.length) return;
    const vanId = await AsyncStorage.getItem(VAN_KEY);
    if (!vanId) return;
    const l = data.locations[data.locations.length - 1];
    await supabase.from('van_locations').upsert({
      van_id: vanId, lat: l.coords.latitude, lng: l.coords.longitude,
      heading: l.coords.heading, speed: l.coords.speed, updated_at: new Date().toISOString(),
    });
  });
}

/** Envia a posição da van mesmo com o app em segundo plano (exige development build / app publicado). */
export async function startTracking(vanId: string): Promise<{ ok: boolean; message?: string }> {
  if (Platform.OS === 'web') return { ok: false, message: 'GPS em segundo plano não existe na web' };
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return { ok: false, message: 'Permissão de localização negada' };
  const bg = await Location.requestBackgroundPermissionsAsync();
  await AsyncStorage.setItem(VAN_KEY, vanId);
  if (await Location.hasStartedLocationUpdatesAsync(TASK)) return { ok: true };
  await Location.startLocationUpdatesAsync(TASK, {
    accuracy: Location.Accuracy.High,
    timeInterval: 4000,
    distanceInterval: 10,
    pausesUpdatesAutomatically: false,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Transporte Escolar',
      notificationBody: 'Compartilhando a localização da van com os pais',
    },
  });
  // no iOS o pedido volta antes de o usuário responder ao 2º aviso: relê o estado real
  return bg.status === 'granted' || (await hasBackgroundPermission())
    ? { ok: true }
    : { ok: true, message: NO_ALWAYS_MESSAGE };
}

export const NO_ALWAYS_MESSAGE = 'Sem permissão "sempre": a localização só é enviada com o app aberto';

export async function hasBackgroundPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try { return (await Location.getBackgroundPermissionsAsync()).status === 'granted'; } catch { return false; }
}

export async function stopTracking(): Promise<void> {
  if (Platform.OS === 'web') return;
  await AsyncStorage.removeItem(VAN_KEY);
  try {
    if (await Location.hasStartedLocationUpdatesAsync(TASK)) await Location.stopLocationUpdatesAsync(TASK);
  } catch { /* já parado */ }
}
