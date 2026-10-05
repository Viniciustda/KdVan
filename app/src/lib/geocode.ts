import { netFetch } from './network';
import type { LatLng } from './types';

export type GeoResult = LatLng & { label: string };

// Nominatim (OpenStreetMap): gratuito, sem chave. Trocar por Google/Mapbox em produção.
export async function geocode(query: string): Promise<GeoResult[]> {
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&countrycodes=br&q=${encodeURIComponent(query)}`;
  const res = await netFetch(url, { headers: { 'Accept-Language': 'pt-BR' } });
  if (!res.ok) throw new Error('Falha ao buscar o endereço');
  const rows = (await res.json()) as { lat: string; lon: string; display_name: string }[];
  return rows.map((r) => ({ lat: Number(r.lat), lng: Number(r.lon), label: r.display_name }));
}
