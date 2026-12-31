const DARK = {
  land: '#1B2622', wood: '#24402F', grass: '#22352A', water: '#28566E', river: '#3C7896', building: '#26332E',
  road: '#4A5A52', roadBig: '#5C6D64', casing: '#0E1513', paved: '#EED9B0', dirt: '#D09A5B', text: '#DCE6DF', halo: '#0E1513', waterText: '#9FD0E8',
  park: '#A9C8B2',
};
const BRIGHT = {
  land: '#F4F6F0', wood: '#C5DDB8', grass: '#DDEBD2', water: '#8FC4DE', river: '#5FA5C8', building: '#E0E3DB',
  road: '#FFFFFF', roadBig: '#FFFFFF', casing: '#98A59C', paved: '#7A3E12', dirt: '#B4541A', text: '#16302B', halo: '#FFFFFF', waterText: '#174F6B',
  park: '#2C5A3C',
};
const byZoom = (...stops) => ['interpolate', ['exponential', 1.5], ['zoom'], ...stops];
const PATHS = ['match', ['get', 'class'], ['path', 'track'], true, false];
const PAVED = ['any', ['==', ['get', 'subclass'], 'cycleway'], ['==', ['get', 'surface'], 'paved']];
const NAME = ['coalesce', ['get', 'name:en'], ['get', 'name']];

export function mapStyle(bright) {
  const c = bright ? BRIGHT : DARK;
  const base = { source: 'map' };
  const line = { 'line-cap': 'round', 'line-join': 'round' };
  const label = (color) => ({ 'text-color': color, 'text-halo-color': c.halo, 'text-halo-width': 1.6 });
  return {
    version: 8,
    glyphs: 'trail://font/{fontstack}/{range}',
    sources: {
      map: { type: 'vector', tiles: ['trail://tile/{z}/{x}/{y}'], minzoom: 0, maxzoom: 14 },
    },
    layers: [
      { id: 'land', type: 'background', paint: { 'background-color': c.land } },
      { ...base, id: 'grass', type: 'fill', 'source-layer': 'landcover', filter: ['!=', ['get', 'class'], 'wood'], paint: { 'fill-color': c.grass } },
      { ...base, id: 'wood', type: 'fill', 'source-layer': 'landcover', filter: ['==', ['get', 'class'], 'wood'], paint: { 'fill-color': c.wood } },
      { ...base, id: 'river', type: 'line', 'source-layer': 'waterway', layout: line, paint: { 'line-color': c.river, 'line-width': byZoom(12, 1.5, 16, 4, 19, 14) } },
      { ...base, id: 'water', type: 'fill', 'source-layer': 'water', paint: { 'fill-color': c.water } },
      { ...base, id: 'building', type: 'fill', 'source-layer': 'building', minzoom: 14, paint: { 'fill-color': c.building } },
      { ...base, id: 'road-edge', type: 'line', 'source-layer': 'transportation', filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false], layout: line, paint: { 'line-color': c.casing, 'line-width': byZoom(12, 2, 15, 6, 19, 32) } },
      { ...base, id: 'road-small', type: 'line', 'source-layer': 'transportation', filter: ['match', ['get', 'class'], ['minor', 'service'], true, false], layout: line, paint: { 'line-color': c.road, 'line-width': byZoom(12, 0.6, 15, 2.5, 19, 20) } },
      { ...base, id: 'road-big', type: 'line', 'source-layer': 'transportation', filter: ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'], true, false], layout: line, paint: { 'line-color': c.roadBig, 'line-width': byZoom(12, 1.4, 15, 4.5, 19, 28) } },
      { ...base, id: 'rail', type: 'line', 'source-layer': 'transportation', filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': c.road, 'line-width': 1.5, 'line-dasharray': [4, 3] } },
      { ...base, id: 'path-edge', type: 'line', 'source-layer': 'transportation', filter: PATHS, layout: line, paint: { 'line-color': c.halo, 'line-width': byZoom(13, 2.5, 16, 6, 19, 17) } },
      { ...base, id: 'path-dirt', type: 'line', 'source-layer': 'transportation', filter: ['all', PATHS, ['!', PAVED]], layout: { 'line-join': 'round' }, paint: { 'line-color': c.dirt, 'line-width': byZoom(13, 1.2, 16, 3, 19, 11), 'line-dasharray': [2.4, 1.1] } },
      { ...base, id: 'path-paved', type: 'line', 'source-layer': 'transportation', filter: ['all', PATHS, PAVED], layout: line, paint: { 'line-color': c.paved, 'line-width': byZoom(13, 1.4, 16, 3.6, 19, 13) } },
      { ...base, id: 'road-name', type: 'symbol', 'source-layer': 'transportation_name', minzoom: 13, filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'symbol-spacing': 320 }, paint: label(c.text) },
      { ...base, id: 'river-name', type: 'symbol', 'source-layer': 'waterway', minzoom: 13, filter: ['has', 'name'], layout: { 'symbol-placement': 'line', 'text-field': NAME, 'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-letter-spacing': 0.05 }, paint: label(c.waterText) },
      { ...base, id: 'parking', type: 'symbol', 'source-layer': 'poi', minzoom: 14, filter: ['==', ['get', 'class'], 'parking'], layout: { 'text-field': 'P', 'text-font': ['Noto Sans Bold'], 'text-size': 15 }, paint: { 'text-color': '#FFFFFF', 'text-halo-color': '#1F6FC4', 'text-halo-width': 4 } },
      { ...base, id: 'park-name', type: 'symbol', 'source-layer': 'park', minzoom: 12, filter: ['all', ['==', ['geometry-type'], 'Point'], ['has', 'name']], layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': 14, 'text-max-width': 8 }, paint: label(c.park) },
      { ...base, id: 'town-name', type: 'symbol', 'source-layer': 'place', maxzoom: 14, layout: { 'text-field': NAME, 'text-font': ['Noto Sans Bold'], 'text-size': 14 }, paint: label(c.text) },
    ],
  };
}
