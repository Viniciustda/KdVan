import { netFetch } from './network';
import type { LatLng } from './types';

export type GeoResult = LatLng & { label: string };

// Nominatim (OpenStreetMap): gratuito, sem chave, uso leve. Em produção, use instância própria ou compatível.
const NOMINATIM = (process.env.EXPO_PUBLIC_NOMINATIM_URL ?? 'https://nominatim.openstreetmap.org').replace(/\/$/, '');
export async function geocode(query: string): Promise<GeoResult[]> {
  const url = `${NOMINATIM}/search?format=jsonv2&limit=5&countrycodes=br&q=${encodeURIComponent(query)}`;
  const res = await netFetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
  if (!res.ok) throw new Error('Falha ao buscar o endereço');
  const rows = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  return rows.map((r) => ({ lat: Number(r.lat), lng: Number(r.lon), label: r.display_name }));
}
