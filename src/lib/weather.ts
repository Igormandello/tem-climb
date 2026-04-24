// Iperó, São Paulo, Brazil coordinates
export const IPERO_LAT = -23.35;
export const IPERO_LON = -47.69;

// Fallback mock data used when the API is unreachable (e.g., offline builds)
function getMockWeatherData(): WeatherData {
  const DAY_LABELS_FULL = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  const rainLog: DayRain[] = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const mm = [0, 12.4, 3.1, 0, 0, 1.8, 0][i] ?? 0;
    return {
      label: DAY_LABELS_FULL[d.getDay()] ?? '---',
      mm,
      date: d.toISOString().split('T')[0]!,
    };
  });

  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');

  return {
    verdict: 'NÃO',
    past48hRain: 15.5,
    next24hRain: 0,
    models: [
      { name: 'ECMWF', rain24h: 0, windSpeed: 12, temperature: 24 },
      { name: 'GFS', rain24h: 0.2, windSpeed: 10, temperature: 23 },
      { name: 'ICON', rain24h: 0, windSpeed: 14, temperature: 25 },
    ],
    rainLog,
    lastUpdated: `${hours}:${minutes} BRT (DADOS DEMO)`,
  };
}

// Precipitation threshold for wet rock (mm in 48h)
const WET_THRESHOLD_48H = 5;
// Precipitation threshold for upcoming rain (mm in 24h)
const RAIN_UPCOMING_THRESHOLD = 2;

export interface ModelData {
  name: string;
  rain24h: number | null;
  windSpeed: number | null;
  temperature: number | null;
}

export interface DayRain {
  label: string;
  mm: number;
  date: string;
}

export interface WeatherData {
  verdict: 'SIM' | 'NÃO' | 'ÚMIDO';
  past48hRain: number;
  next24hRain: number;
  models: ModelData[];
  rainLog: DayRain[];
  lastUpdated: string;
}

function getTodayStr(): string {
  return new Date().toISOString().split('T')[0]!;
}

function getDateStr(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0]!;
}

const DAY_LABELS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

export async function fetchWeatherData(): Promise<WeatherData> {
  try {
    return await _fetchFromAPI();
  } catch {
    return getMockWeatherData();
  }
}

async function _fetchFromAPI(): Promise<WeatherData> {
  const today = getTodayStr();
  const sevenDaysAgo = getDateStr(7);

  // Fetch forecast data (multiple models + hourly precipitation)
  const forecastUrl = new URL('https://api.open-meteo.com/v1/forecast');
  forecastUrl.searchParams.set('latitude', String(IPERO_LAT));
  forecastUrl.searchParams.set('longitude', String(IPERO_LON));
  forecastUrl.searchParams.set('hourly', 'precipitation,temperature_2m,wind_speed_10m');
  forecastUrl.searchParams.set('daily', 'precipitation_sum,wind_speed_10m_max,temperature_2m_max');
  forecastUrl.searchParams.set('past_days', '2');
  forecastUrl.searchParams.set('forecast_days', '3');
  forecastUrl.searchParams.set('timezone', 'America/Sao_Paulo');
  forecastUrl.searchParams.set('models', 'best_match');

  // ECMWF model
  const ecmwfUrl = new URL('https://api.open-meteo.com/v1/forecast');
  ecmwfUrl.searchParams.set('latitude', String(IPERO_LAT));
  ecmwfUrl.searchParams.set('longitude', String(IPERO_LON));
  ecmwfUrl.searchParams.set('daily', 'precipitation_sum,wind_speed_10m_max,temperature_2m_max');
  ecmwfUrl.searchParams.set('past_days', '0');
  ecmwfUrl.searchParams.set('forecast_days', '2');
  ecmwfUrl.searchParams.set('timezone', 'America/Sao_Paulo');
  ecmwfUrl.searchParams.set('models', 'ecmwf_ifs025');

  // GFS model
  const gfsUrl = new URL('https://api.open-meteo.com/v1/forecast');
  gfsUrl.searchParams.set('latitude', String(IPERO_LAT));
  gfsUrl.searchParams.set('longitude', String(IPERO_LON));
  gfsUrl.searchParams.set('daily', 'precipitation_sum,wind_speed_10m_max,temperature_2m_max');
  gfsUrl.searchParams.set('past_days', '0');
  gfsUrl.searchParams.set('forecast_days', '2');
  gfsUrl.searchParams.set('timezone', 'America/Sao_Paulo');
  gfsUrl.searchParams.set('models', 'gfs_seamless');

  // ICON model
  const iconUrl = new URL('https://api.open-meteo.com/v1/forecast');
  iconUrl.searchParams.set('latitude', String(IPERO_LAT));
  iconUrl.searchParams.set('longitude', String(IPERO_LON));
  iconUrl.searchParams.set('daily', 'precipitation_sum,wind_speed_10m_max,temperature_2m_max');
  iconUrl.searchParams.set('past_days', '0');
  iconUrl.searchParams.set('forecast_days', '2');
  iconUrl.searchParams.set('timezone', 'America/Sao_Paulo');
  iconUrl.searchParams.set('models', 'icon_seamless');

  // Historical data for rain log (last 7 days)
  const histUrl = new URL('https://api.open-meteo.com/v1/forecast');
  histUrl.searchParams.set('latitude', String(IPERO_LAT));
  histUrl.searchParams.set('longitude', String(IPERO_LON));
  histUrl.searchParams.set('daily', 'precipitation_sum');
  histUrl.searchParams.set('past_days', '7');
  histUrl.searchParams.set('forecast_days', '0');
  histUrl.searchParams.set('timezone', 'America/Sao_Paulo');

  const [forecastRes, ecmwfRes, gfsRes, iconRes, histRes] = await Promise.all([
    fetch(forecastUrl.toString()),
    fetch(ecmwfUrl.toString()),
    fetch(gfsUrl.toString()),
    fetch(iconUrl.toString()),
    fetch(histUrl.toString()),
  ]);

  const [forecast, ecmwf, gfs, icon, hist] = await Promise.all([
    forecastRes.json(),
    ecmwfRes.json(),
    gfsRes.json(),
    iconRes.json(),
    histRes.json(),
  ]);

  // Calculate past 48h rain from daily data
  const dailyDates: string[] = forecast.daily?.time ?? [];
  const dailyRain: number[] = forecast.daily?.precipitation_sum ?? [];

  const todayIdx = dailyDates.indexOf(today);
  let past48hRain = 0;
  if (todayIdx >= 0) {
    past48hRain += dailyRain[todayIdx] ?? 0;
    if (todayIdx > 0) past48hRain += dailyRain[todayIdx - 1] ?? 0;
  }

  // Calculate next 24h rain
  let next24hRain = 0;
  if (todayIdx >= 0 && todayIdx + 1 < dailyRain.length) {
    next24hRain = dailyRain[todayIdx + 1] ?? 0;
  }

  // Build models array
  interface OpenMeteoDaily {
    daily?: {
      time?: string[];
      precipitation_sum?: (number | null)[];
      wind_speed_10m_max?: (number | null)[];
      temperature_2m_max?: (number | null)[];
    };
  }
  const extractModelDay = (data: OpenMeteoDaily, dayIndex: number = 1): { rain: number | null; wind: number | null; temp: number | null } => {
    const rain = data.daily?.precipitation_sum?.[dayIndex] ?? null;
    const wind = data.daily?.wind_speed_10m_max?.[dayIndex] ?? null;
    const temp = data.daily?.temperature_2m_max?.[dayIndex] ?? null;
    return { rain, wind, temp };
  };

  const ecmwfDay = extractModelDay(ecmwf, 1);
  const gfsDay = extractModelDay(gfs, 1);
  const iconDay = extractModelDay(icon, 1);

  const models: ModelData[] = [
    { name: 'ECMWF', rain24h: ecmwfDay.rain, windSpeed: ecmwfDay.wind, temperature: ecmwfDay.temp },
    { name: 'GFS', rain24h: gfsDay.rain, windSpeed: gfsDay.wind, temperature: gfsDay.temp },
    { name: 'ICON', rain24h: iconDay.rain, windSpeed: iconDay.wind, temperature: iconDay.temp },
  ];

  // Build rain log from historical data
  const histDates: string[] = hist.daily?.time ?? [];
  const histRain: number[] = hist.daily?.precipitation_sum ?? [];

  const rainLog: DayRain[] = histDates.map((dateStr, i) => {
    const d = new Date(dateStr + 'T12:00:00');
    return {
      label: DAY_LABELS[d.getDay()] ?? dateStr,
      mm: histRain[i] ?? 0,
      date: dateStr,
    };
  });

  // Determine verdict
  let verdict: 'SIM' | 'NÃO' | 'ÚMIDO';
  if (past48hRain > WET_THRESHOLD_48H) {
    verdict = 'NÃO';
  } else if (past48hRain > 0 || next24hRain > RAIN_UPCOMING_THRESHOLD) {
    verdict = 'ÚMIDO';
  } else {
    verdict = 'SIM';
  }

  // Format last updated time
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const lastUpdated = `${hours}:${minutes} BRT`;

  return {
    verdict,
    past48hRain: Math.round(past48hRain * 10) / 10,
    next24hRain: Math.round(next24hRain * 10) / 10,
    models,
    rainLog,
    lastUpdated,
  };
}
