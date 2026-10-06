import { useCallback, useEffect, useState, type RefObject } from 'react';
import { AppState, Platform } from 'react-native';
import * as Location from 'expo-location';
import { supabase } from './supabase';
import { hasBackgroundPermission, NO_ALWAYS_MESSAGE, startTracking } from './tracking';
import type { LatLng } from './types';
import { useLatest } from './useLatest';

/**
 * Posição da van durante a viagem. No celular, o envio ao servidor roda em segundo plano (tarefa do sistema);
 * na web, só com a página aberta. "Simular GPS" percorre a rota calculada (teste/demonstração).
 */
export function useTripGps(vanId: string | undefined, active: boolean, geometry: [number, number][], positionRef: RefObject<LatLng | null>) {
  const [me, setMe] = useState<LatLng | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);
  const geoRef = useLatest(geometry);

  const publish = useCallback(async (p: LatLng, heading?: number | null) => {
    if (!vanId) return;
    positionRef.current = p;
    setMe(p);
    await supabase.from('van_locations').upsert({ van_id: vanId, lat: p.lat, lng: p.lng, heading: heading ?? null, updated_at: new Date().toISOString() });
  }, [vanId, positionRef]);

  useEffect(() => {
    if (!vanId || simulating || !active) return;
    let sub: Location.LocationSubscription | undefined;
    const native = Platform.OS !== 'web';
    (async () => {
      try {
        if (native) {
          const r = await startTracking(vanId);
          if (!r.ok) { setGpsError(`${r.message}. Use "Simular GPS" para testar.`); return; }
          setGpsError(r.message ?? null);
        } else {
          const perm = await Location.requestForegroundPermissionsAsync();
          if (perm.status !== 'granted') { setGpsError('Permissão de localização negada. Use "Simular GPS" para testar.'); return; }
          setGpsError(null);
        }
        sub = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.High, timeInterval: 4000, distanceInterval: 10 },
          (l) => {
            const p = { lat: l.coords.latitude, lng: l.coords.longitude };
            if (native) { positionRef.current = p; setMe(p); } // o envio é feito pela tarefa em segundo plano
            else publish(p, l.coords.heading);
          },
        );
      } catch (e) { setGpsError(`GPS indisponível (${(e as Error).message}). Use "Simular GPS" para testar.`); }
    })();
    return () => { sub?.remove(); };
  }, [vanId, simulating, active, publish, positionRef]);

  // o aviso "sem permissão sempre" some assim que o usuário concede (2º aviso do iOS ou Ajustes)
  const noAlways = gpsError === NO_ALWAYS_MESSAGE;
  useEffect(() => {
    if (!noAlways) return;
    let stopped = false;
    const recheck = async () => { if (!stopped && (await hasBackgroundPermission())) setGpsError(null); };
    const timer = setInterval(recheck, 2000);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') recheck(); });
    return () => { stopped = true; clearInterval(timer); sub.remove(); };
  }, [noAlways]);

  useEffect(() => {
    if (!simulating) return;
    let i = 0;
    const t = setInterval(() => {
      const g = geoRef.current;
      if (g.length === 0) return;
      i = Math.min(i + Math.max(1, Math.floor(g.length / 60)), g.length - 1);
      publish({ lat: g[i][0], lng: g[i][1] });
    }, 1500);
    return () => clearInterval(t);
  }, [simulating, publish, geoRef]);

  return { me, gpsError, simulating, toggleSimulating: () => setSimulating((v) => !v) };
}
