// Live weather and sea data for Gloria from Open-Meteo (free, no API key, can
// be called straight from the browser). Nothing here is invented: if a request
// fails, the function throws and the card shows its "unavailable" message.

// Roughly the center of Gloria, Oriental Mindoro.
const TOWN = { latitude: 12.9667, longitude: 121.4833 };
// Open-Meteo's marine grid answers with the nearest sea cell, so the town's
// own point works. Wind "at sea" is read at a point just off the coast.
const SEA = { latitude: 12.96, longitude: 121.625 };

const FORECAST = "https://api.open-meteo.com/v1/forecast";
const MARINE = "https://marine-api.open-meteo.com/v1/marine";

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

function qs(params) {
  return new URLSearchParams({ timezone: "Asia/Manila", ...params }).toString();
}

export async function fetchWeather() {
  const data = await getJson(
    `${FORECAST}?${qs({
      latitude: TOWN.latitude,
      longitude: TOWN.longitude,
      current:
        "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code",
      daily:
        "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset",
      hourly: "precipitation_probability,temperature_2m,weather_code",
      forecast_days: 6,
    })}`
  );
  const c = data.current;
  // Rain chance for the current hour. The hourly list starts at midnight and
  // its times use the same "YYYY-MM-DDTHH:00" form as current.time.
  const hourKey = c.time.slice(0, 13) + ":00";
  const hourIndex = data.hourly.time.indexOf(hourKey);
  return {
    updated: c.time,
    temp: Math.round(c.temperature_2m),
    feelsLike: Math.round(c.apparent_temperature),
    humidity: Math.round(c.relative_humidity_2m),
    wind: Math.round(c.wind_speed_10m),
    rain: hourIndex >= 0 ? data.hourly.precipitation_probability[hourIndex] : null,
    code: c.weather_code,
    sunrise: data.daily.sunrise[0].slice(11, 16),
    sunset: data.daily.sunset[0].slice(11, 16),
    // Four slots, three hours apart, starting three hours from now.
    hours:
      hourIndex < 0
        ? []
        : [3, 6, 9, 12]
            .map((n) => hourIndex + n)
            .filter((i) => i < data.hourly.time.length)
            .map((i) => ({
              time: data.hourly.time[i].slice(11, 16),
              temp: Math.round(data.hourly.temperature_2m[i]),
              rain: data.hourly.precipitation_probability[i],
              code: data.hourly.weather_code[i],
            })),
    // Tomorrow and the four days after; today is already shown above.
    days: data.daily.time.slice(1, 6).map((date, i) => ({
      date,
      code: data.daily.weather_code[i + 1],
      max: Math.round(data.daily.temperature_2m_max[i + 1]),
      min: Math.round(data.daily.temperature_2m_min[i + 1]),
      rain: data.daily.precipitation_probability_max[i + 1],
    })),
  };
}

export async function fetchSea() {
  const [marine, wind] = await Promise.all([
    getJson(
      `${MARINE}?${qs({
        latitude: TOWN.latitude,
        longitude: TOWN.longitude,
        current: "wave_height,wave_period",
      })}`
    ),
    getJson(
      `${FORECAST}?${qs({
        latitude: SEA.latitude,
        longitude: SEA.longitude,
        current: "wind_speed_10m,wind_direction_10m",
      })}`
    ),
  ]);
  const m = marine.current;
  const w = wind.current;
  if (m.wave_height == null) throw new Error("No wave data");
  return {
    updated: m.time,
    waveHeight: m.wave_height,
    wavePeriod: m.wave_period == null ? null : Math.round(m.wave_period),
    wind: Math.round(w.wind_speed_10m),
    windFrom: compass(w.wind_direction_10m),
  };
}

// 8-point compass name for the direction the wind blows FROM.
function compass(degrees) {
  const names = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return names[Math.round(degrees / 45) % 8];
}

// WMO weather codes -> an icon and a string id for the words.
// https://open-meteo.com/en/docs (see "WMO Weather interpretation codes")
export function describeCode(code) {
  if (code === 0) return { icon: "sun", id: "clear" };
  if (code === 1 || code === 2) return { icon: "cloud-sun", id: "partly" };
  if (code === 3) return { icon: "cloud", id: "cloudy" };
  if (code === 45 || code === 48) return { icon: "cloud-fog", id: "fog" };
  if (code >= 51 && code <= 57) return { icon: "cloud-drizzle", id: "drizzle" };
  if (code >= 61 && code <= 67) return { icon: "cloud-rain", id: "rain" };
  if (code >= 80 && code <= 82) return { icon: "cloud-rain", id: "showers" };
  if (code >= 95) return { icon: "cloud-lightning", id: "storm" };
  return { icon: "cloud", id: "cloudy" };
}

// Plain-words wave level for the line under the wave height, in meters.
export function waveLevel(height) {
  if (height < 0.5) return "calm";
  if (height < 1.25) return "slight";
  if (height < 2.5) return "moderate";
  return "rough";
}

// Shared, cached versions: the first call makes the request and every later
// call reuses it, so the hero chip and the Today cards share one request. A
// failed request is not kept, so a later visit can try again.
function once(load) {
  let promise = null;
  return () => {
    if (!promise) {
      promise = load().catch((err) => {
        promise = null;
        throw err;
      });
    }
    return promise;
  };
}
export const loadWeather = once(fetchWeather);
export const loadSea = once(fetchSea);
