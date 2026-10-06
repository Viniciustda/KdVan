export type MapMarker = { lat: number; lng: number; label?: string; color?: string };
export type MapState = {
  markers: MapMarker[];
  route: [number, number][];
  van: { lat: number; lng: number } | null;
  fitKey: string;
  dark?: boolean;
};

// Tiles do OpenStreetMap têm política de uso; em produção aponte para seu provedor (MapTiler, Mapbox…).
const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL ?? 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTR = process.env.EXPO_PUBLIC_TILE_ATTRIBUTION ?? '&copy; OpenStreetMap';

export const mapHtml = `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css">
<style>html,body,#map{height:100%;margin:0}.pin{border-radius:50%;color:#fff;font:700 12px system-ui;display:flex;align-items:center;justify-content:center;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)}.dark .leaflet-tile-pane{filter:invert(1) hue-rotate(180deg) brightness(.95) contrast(.9)}.dark body,.dark #map{background:#1a1d23}.van{font-size:26px;filter:drop-shadow(0 1px 2px rgba(0,0,0,.5))}</style>
</head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
var map=L.map('map',{zoomControl:true}).setView([-23.55,-46.63],12);
L.tileLayer('${TILE_URL}',{maxZoom:19,attribution:'${TILE_ATTR}'}).addTo(map);
var layer=L.layerGroup().addTo(map), vanMarker=null, lastFit=null;
window.__update=function(s){
  document.documentElement.classList.toggle('dark',!!s.dark);
  layer.clearLayers();
  if(s.route&&s.route.length){L.polyline(s.route,{color:'#2563eb',weight:5,opacity:.8}).addTo(layer);}
  (s.markers||[]).forEach(function(m){
    var icon=L.divIcon({className:'',html:'<div class="pin" style="width:26px;height:26px;background:'+(m.color||'#f5a623')+'">'+(m.label||'')+'</div>',iconSize:[26,26],iconAnchor:[13,13]});
    L.marker([m.lat,m.lng],{icon:icon}).addTo(layer);
  });
  if(vanMarker){map.removeLayer(vanMarker);vanMarker=null;}
  if(s.van){vanMarker=L.marker([s.van.lat,s.van.lng],{icon:L.divIcon({className:'',html:'<div class="van">🚐</div>',iconSize:[30,30],iconAnchor:[15,15]}),zIndexOffset:1000}).addTo(map);}
  if(s.fitKey!==lastFit){
    lastFit=s.fitKey;
    var pts=(s.markers||[]).map(function(m){return[m.lat,m.lng]});
    if(s.van)pts.push([s.van.lat,s.van.lng]);
    if(pts.length)map.fitBounds(pts,{padding:[40,40],maxZoom:16});
  }
};
window.addEventListener('message',function(e){try{var d=typeof e.data==='string'?JSON.parse(e.data):e.data;if(d&&d.__map)window.__update(d.state);}catch(_){}});
</script></body></html>`;
