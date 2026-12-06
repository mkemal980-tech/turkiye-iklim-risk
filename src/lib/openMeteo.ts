import { DailyForecastPoint, PlaceOpenMeteoReport, RiskBadgeSummary } from '../types/risk';

function levelFromScore(score: number): RiskBadgeSummary['level'] {
  if (score >= 75) return 'Çok Yüksek';
  if (score >= 50) return 'Yüksek';
  if (score >= 25) return 'Orta';
  return 'Düşük';
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

export function describeWeatherCode(code: number): string {
  if (code === 0) return 'Açık';
  if (code <= 3) return 'Parçalı Bulutlu';
  if (code === 45 || code === 48) return 'Sisli';
  if (code >= 51 && code <= 57) return 'Çisenti';
  if (code >= 61 && code <= 67) return 'Yağmurlu';
  if (code >= 71 && code <= 77) return 'Karlı';
  if (code >= 80 && code <= 82) return 'Sağanak';
  if (code >= 85 && code <= 86) return 'Kar Sağanağı';
  if (code >= 95) return 'Gök Gürültülü Fırtına';
  return 'Değişken';
}

function buildRiskBadges(
  daily: DailyForecastPoint[],
  aqi: number | null,
  floodRatio: number | null,
  maxDischarge: number | null
): RiskBadgeSummary[] {
  const maxTemp = daily.length ? Math.max(...daily.map((d) => d.tempMax)) : 20;
  const minTemp = daily.length ? Math.min(...daily.map((d) => d.tempMin)) : 5;
  const maxDailyRain = daily.length ? Math.max(...daily.map((d) => d.precipSum)) : 0;
  const totalRain7d = daily.reduce((acc, d) => acc + d.precipSum, 0);
  const maxGust = daily.length ? Math.max(...daily.map((d) => d.windGustMax)) : 0;

  // Heat / cold thermal stress
  let heatScore = 10;
  let heatDetail = `7g maks ${maxTemp.toFixed(1)} °C / min ${minTemp.toFixed(1)} °C`;
  if (maxTemp >= 38) heatScore = 90;
  else if (maxTemp >= 34) heatScore = 65;
  else if (maxTemp >= 30) heatScore = 40;
  else if (minTemp <= -10) {
    heatScore = 75;
    heatDetail = `Şiddetli soğuk (${minTemp.toFixed(1)} °C)`;
  } else if (minTemp <= -3) {
    heatScore = 45;
    heatDetail = `Don riski (${minTemp.toFixed(1)} °C)`;
  }

  // Heavy rain
  const rainScore = clampScore(Math.max((maxDailyRain / 50) * 100, (totalRain7d / 110) * 100));
  const rainDetail = `7g toplam ${totalRain7d.toFixed(1)} mm (günlük pik ${maxDailyRain.toFixed(1)} mm)`;

  // Wind gust
  const windScore = clampScore(((maxGust - 25) / 65) * 100);
  const windDetail = `Maks hamle ${maxGust.toFixed(0)} km/sa`;

  // Air quality (CAMS European AQI)
  const airScore = aqi === null ? 0 : clampScore((aqi / 100) * 100);
  const airDetail = aqi === null ? 'CAMS verisi alınamadı' : `Avrupa AQI: ${Math.round(aqi)}`;

  // River flood (GloFAS ratio to historical median)
  let floodScore = 10;
  let floodDetail = 'GloFAS nehir debisi normal';
  if (floodRatio !== null && maxDischarge !== null) {
    if (maxDischarge < 1) {
      floodScore = 5;
      floodDetail = `Düşük akarsu debisi (${maxDischarge.toFixed(1)} m³/s)`;
    } else {
      floodScore = clampScore(((floodRatio - 1) / 3) * 100);
      floodDetail = `Pik ${maxDischarge.toFixed(1)} m³/s (medyanın ${floodRatio.toFixed(1)}x)`;
    }
  }

  return [
    {
      key: 'heat',
      label: 'Sıcaklık / Don',
      score: heatScore,
      level: levelFromScore(heatScore),
      detail: heatDetail,
    },
    {
      key: 'rain',
      label: 'Şiddetli Yağış',
      score: rainScore,
      level: levelFromScore(rainScore),
      detail: rainDetail,
    },
    {
      key: 'wind',
      label: 'Rüzgâr / Fırtına',
      score: windScore,
      level: levelFromScore(windScore),
      detail: windDetail,
    },
    {
      key: 'air',
      label: 'Hava Kalitesi (CAMS)',
      score: airScore,
      level: levelFromScore(airScore),
      detail: airDetail,
    },
    {
      key: 'flood',
      label: 'Nehir Taşkını (GloFAS)',
      score: floodScore,
      level: levelFromScore(floodScore),
      detail: floodDetail,
    },
  ];
}

export async function fetchOpenMeteoPlaceReport(
  lat: number,
  lon: number,
  signal?: AbortSignal
): Promise<PlaceOpenMeteoReport> {
  const forecastUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=temperature_2m,relative_humidity_2m,wind_speed_10m,weather_code` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max,uv_index_max` +
    `&timezone=Europe%2FIstanbul&forecast_days=7`;

  const airUrl =
    `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&current=european_aqi,pm2_5,pm10,nitrogen_dioxide,ozone`;

  const floodUrl =
    `https://flood-api.open-meteo.com/v1/flood?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}` +
    `&daily=river_discharge,river_discharge_mean,river_discharge_median&forecast_days=7`;

  const [forecastRes, airRes, floodRes] = await Promise.allSettled([
    fetch(forecastUrl, { signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Forecast HTTP ${r.status}`)))),
    fetch(airUrl, { signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Air HTTP ${r.status}`)))),
    fetch(floodUrl, { signal }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`Flood HTTP ${r.status}`)))),
  ]);

  let elevation: number | null = null;
  let current: PlaceOpenMeteoReport['current'] = null;
  const daily: DailyForecastPoint[] = [];

  if (forecastRes.status === 'fulfilled') {
    const f = forecastRes.value;
    elevation = typeof f.elevation === 'number' ? f.elevation : null;
    if (f.current) {
      current = {
        temperature: f.current.temperature_2m,
        humidity: f.current.relative_humidity_2m,
        windSpeed: f.current.wind_speed_10m,
        weatherCode: f.current.weather_code,
      };
    }
    if (f.daily?.time) {
      for (let i = 0; i < f.daily.time.length; i++) {
        daily.push({
          date: f.daily.time[i],
          weatherCode: f.daily.weather_code?.[i] ?? 0,
          tempMax: f.daily.temperature_2m_max?.[i] ?? 0,
          tempMin: f.daily.temperature_2m_min?.[i] ?? 0,
          precipSum: f.daily.precipitation_sum?.[i] ?? 0,
          windGustMax: f.daily.wind_gusts_10m_max?.[i] ?? 0,
          uvMax: f.daily.uv_index_max?.[i] ?? 0,
        });
      }
    }
  }

  let airQuality: PlaceOpenMeteoReport['airQuality'] = null;
  if (airRes.status === 'fulfilled' && airRes.value?.current) {
    const a = airRes.value.current;
    airQuality = {
      europeanAqi: a.european_aqi ?? null,
      pm25: a.pm2_5 ?? null,
      pm10: a.pm10 ?? null,
      no2: a.nitrogen_dioxide ?? null,
      ozone: a.ozone ?? null,
    };
  }

  let flood: PlaceOpenMeteoReport['flood'] = null;
  if (floodRes.status === 'fulfilled' && floodRes.value?.daily) {
    const d = floodRes.value.daily;
    const discharges = (d.river_discharge || []).filter((x: unknown): x is number => typeof x === 'number');
    const means = (d.river_discharge_mean || []).filter((x: unknown): x is number => typeof x === 'number');
    const medians = (d.river_discharge_median || []).filter((x: unknown): x is number => typeof x === 'number');
    const maxDischarge = discharges.length ? Math.max(...discharges) : null;
    const meanDischarge = means.length ? means[0] : null;
    const medianDischarge = medians.length ? medians[0] : null;
    const ratioToMedian =
      maxDischarge !== null && medianDischarge !== null && medianDischarge > 0
        ? maxDischarge / medianDischarge
        : null;
    flood = { maxDischarge7d: maxDischarge, meanDischarge, medianDischarge, ratioToMedian };
  }

  return {
    lat,
    lon,
    elevation,
    fetchedAt: new Date().toISOString(),
    current,
    daily,
    airQuality,
    flood,
    riskBadges: buildRiskBadges(
      daily,
      airQuality?.europeanAqi ?? null,
      flood?.ratioToMedian ?? null,
      flood?.maxDischarge7d ?? null
    ),
  };
}
