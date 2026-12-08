// World Cup 32 — the eight stadiums of the tournament. Each one has its
// own grass tint, crowd colour and weather, so a group game in the rain in
// Manchester feels different from a final under the lights in Rio. Weather
// is not decoration: rain grips the ball, wind bends it, snow slows
// everyone down.
export const WEATHERS = {
  clear: { label: 'Clear', icon: '☀', ballDrag: 1.0, wind: 0, speedMul: 1.0, rain: false, snow: false },
  rain: { label: 'Rain', icon: '🌧', ballDrag: 1.35, wind: 0, speedMul: 0.95, rain: true, snow: false },
  wind: { label: 'Windy', icon: '💨', ballDrag: 1.0, wind: 26, speedMul: 1.0, rain: false, snow: false },
  snow: { label: 'Snow', icon: '❄', ballDrag: 1.2, wind: 0, speedMul: 0.9, rain: false, snow: true },
};

export const STADIUMS = [
  { name: 'Maracana', city: 'Rio de Janeiro', capacity: 78838, grassA: '#2f8a3c', grassB: '#2a7a34', crowd: '#ffd21f', weather: 'clear' },
  { name: 'Wembley', city: 'London', capacity: 90000, grassA: '#2e7d38', grassB: '#2a7032', crowd: '#e8eef6', weather: 'rain' },
  { name: 'Bernabeu', city: 'Madrid', capacity: 81044, grassA: '#31853c', grassB: '#2b7735', crowd: '#f5f5f5', weather: 'clear' },
  { name: 'Azteca', city: 'Mexico City', capacity: 87523, grassA: '#2f8a3c', grassB: '#297a33', crowd: '#0a7a3d', weather: 'wind' },
  { name: 'Lusail', city: 'Doha', capacity: 88966, grassA: '#338a3e', grassB: '#2d7c36', crowd: '#c8102e', weather: 'clear' },
  { name: 'Allianz', city: 'Munich', capacity: 75024, grassA: '#2b7a35', grassB: '#276e30', crowd: '#e01e2b', weather: 'snow' },
  { name: 'MetLife', city: 'New York', capacity: 82500, grassA: '#2f8a3c', grassB: '#2a7a34', crowd: '#1c4fd6', weather: 'wind' },
  { name: 'Saitama', city: 'Tokyo', capacity: 63700, grassA: '#2e8439', grassB: '#297533', crowd: '#1c4fd6', weather: 'rain' },
];

/** The stadium for a campaign fixture: groups rotate through all eight, the final is always the Maracana. */
export function stadiumFor(roundIndex, isFinal) {
  if (isFinal) return STADIUMS[0];
  return STADIUMS[roundIndex % STADIUMS.length];
}

/** Weather details for a stadium key. */
export function weatherFor(stadium) {
  return WEATHERS[stadium.weather] || WEATHERS.clear;
}
