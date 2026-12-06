import { ProvinceRecord } from '../types/risk';

export function normalizeTurkish(input: string): string {
  return input
    .toLocaleLowerCase('tr-TR')
    .replace(/ç/g, 'c')
    .replace(/ğ/g, 'g')
    .replace(/ı/g, 'i')
    .replace(/ö/g, 'o')
    .replace(/ş/g, 's')
    .replace(/ü/g, 'u')
    .replace(/â/g, 'a')
    .replace(/î/g, 'i')
    .replace(/û/g, 'u')
    .trim();
}

export const TURKEY_PROVINCES: ProvinceRecord[] = [
  { plate: 1, name: 'Adana', region: 'Akdeniz', lat: 37.0000, lon: 35.3213 },
  { plate: 2, name: 'Adıyaman', region: 'Güneydoğu Anadolu', lat: 37.7648, lon: 38.2786 },
  { plate: 3, name: 'Afyonkarahisar', region: 'Ege', lat: 38.7507, lon: 30.5567 },
  { plate: 4, name: 'Ağrı', region: 'Doğu Anadolu', lat: 39.7191, lon: 43.0503 },
  { plate: 5, name: 'Amasya', region: 'Karadeniz', lat: 40.6499, lon: 35.8353 },
  { plate: 6, name: 'Ankara', region: 'İç Anadolu', lat: 39.9334, lon: 32.8597 },
  { plate: 7, name: 'Antalya', region: 'Akdeniz', lat: 36.8969, lon: 30.7133 },
  { plate: 8, name: 'Artvin', region: 'Karadeniz', lat: 41.1828, lon: 41.8183 },
  { plate: 9, name: 'Aydın', region: 'Ege', lat: 37.8560, lon: 27.8416 },
  { plate: 10, name: 'Balıkesir', region: 'Marmara', lat: 39.6484, lon: 27.8826 },
  { plate: 11, name: 'Bilecik', region: 'Marmara', lat: 40.1451, lon: 29.9799 },
  { plate: 12, name: 'Bingöl', region: 'Doğu Anadolu', lat: 38.8855, lon: 40.4966 },
  { plate: 13, name: 'Bitlis', region: 'Doğu Anadolu', lat: 38.4006, lon: 42.1095 },
  { plate: 14, name: 'Bolu', region: 'Karadeniz', lat: 40.7392, lon: 31.6089 },
  { plate: 15, name: 'Burdur', region: 'Akdeniz', lat: 37.7203, lon: 30.2908 },
  { plate: 16, name: 'Bursa', region: 'Marmara', lat: 40.1885, lon: 29.0610 },
  { plate: 17, name: 'Çanakkale', region: 'Marmara', lat: 40.1553, lon: 26.4142 },
  { plate: 18, name: 'Çankırı', region: 'İç Anadolu', lat: 40.6013, lon: 33.6134 },
  { plate: 19, name: 'Çorum', region: 'Karadeniz', lat: 40.5506, lon: 34.9556 },
  { plate: 20, name: 'Denizli', region: 'Ege', lat: 37.7765, lon: 29.0864 },
  { plate: 21, name: 'Diyarbakır', region: 'Güneydoğu Anadolu', lat: 37.9144, lon: 40.2306 },
  { plate: 22, name: 'Edirne', region: 'Marmara', lat: 41.6771, lon: 26.5557 },
  { plate: 23, name: 'Elazığ', region: 'Doğu Anadolu', lat: 38.6810, lon: 39.2264 },
  { plate: 24, name: 'Erzincan', region: 'Doğu Anadolu', lat: 39.7500, lon: 39.5000 },
  { plate: 25, name: 'Erzurum', region: 'Doğu Anadolu', lat: 39.9000, lon: 41.2700 },
  { plate: 26, name: 'Eskişehir', region: 'İç Anadolu', lat: 39.7767, lon: 30.5206 },
  { plate: 27, name: 'Gaziantep', region: 'Güneydoğu Anadolu', lat: 37.0662, lon: 37.3833 },
  { plate: 28, name: 'Giresun', region: 'Karadeniz', lat: 40.9128, lon: 38.3895 },
  { plate: 29, name: 'Gümüşhane', region: 'Karadeniz', lat: 40.4603, lon: 39.4814 },
  { plate: 30, name: 'Hakkâri', region: 'Doğu Anadolu', lat: 37.5744, lon: 43.7408 },
  { plate: 31, name: 'Hatay', region: 'Akdeniz', lat: 36.2023, lon: 36.1613 },
  { plate: 32, name: 'Isparta', region: 'Akdeniz', lat: 37.7648, lon: 30.5566 },
  { plate: 33, name: 'Mersin', region: 'Akdeniz', lat: 36.8000, lon: 34.6333 },
  { plate: 34, name: 'İstanbul', region: 'Marmara', lat: 41.0082, lon: 28.9784 },
  { plate: 35, name: 'İzmir', region: 'Ege', lat: 38.4237, lon: 27.1428 },
  { plate: 36, name: 'Kars', region: 'Doğu Anadolu', lat: 40.6013, lon: 43.0975 },
  { plate: 37, name: 'Kastamonu', region: 'Karadeniz', lat: 41.3887, lon: 33.7827 },
  { plate: 38, name: 'Kayseri', region: 'İç Anadolu', lat: 38.7312, lon: 35.4787 },
  { plate: 39, name: 'Kırklareli', region: 'Marmara', lat: 41.7333, lon: 27.2167 },
  { plate: 40, name: 'Kırşehir', region: 'İç Anadolu', lat: 39.1425, lon: 34.1709 },
  { plate: 41, name: 'Kocaeli', region: 'Marmara', lat: 40.8533, lon: 29.8815 },
  { plate: 42, name: 'Konya', region: 'İç Anadolu', lat: 37.8746, lon: 32.4932 },
  { plate: 43, name: 'Kütahya', region: 'Ege', lat: 39.4167, lon: 29.9833 },
  { plate: 44, name: 'Malatya', region: 'Doğu Anadolu', lat: 38.3552, lon: 38.3095 },
  { plate: 45, name: 'Manisa', region: 'Ege', lat: 38.6191, lon: 27.4289 },
  { plate: 46, name: 'Kahramanmaraş', region: 'Akdeniz', lat: 37.5858, lon: 36.9371 },
  { plate: 47, name: 'Mardin', region: 'Güneydoğu Anadolu', lat: 37.3212, lon: 40.7245 },
  { plate: 48, name: 'Muğla', region: 'Ege', lat: 37.2153, lon: 28.3636 },
  { plate: 49, name: 'Muş', region: 'Doğu Anadolu', lat: 38.7433, lon: 41.5065 },
  { plate: 50, name: 'Nevşehir', region: 'İç Anadolu', lat: 38.6244, lon: 34.7239 },
  { plate: 51, name: 'Niğde', region: 'İç Anadolu', lat: 37.9667, lon: 34.6833 },
  { plate: 52, name: 'Ordu', region: 'Karadeniz', lat: 40.9839, lon: 37.8764 },
  { plate: 53, name: 'Rize', region: 'Karadeniz', lat: 41.0201, lon: 40.5234 },
  { plate: 54, name: 'Sakarya', region: 'Marmara', lat: 40.7569, lon: 30.3783 },
  { plate: 55, name: 'Samsun', region: 'Karadeniz', lat: 41.2867, lon: 36.3300 },
  { plate: 56, name: 'Siirt', region: 'Güneydoğu Anadolu', lat: 37.9333, lon: 41.9500 },
  { plate: 57, name: 'Sinop', region: 'Karadeniz', lat: 42.0231, lon: 35.1531 },
  { plate: 58, name: 'Sivas', region: 'İç Anadolu', lat: 39.7477, lon: 37.0179 },
  { plate: 59, name: 'Tekirdağ', region: 'Marmara', lat: 40.9833, lon: 27.5167 },
  { plate: 60, name: 'Tokat', region: 'Karadeniz', lat: 40.3167, lon: 36.5500 },
  { plate: 61, name: 'Trabzon', region: 'Karadeniz', lat: 41.0015, lon: 39.7178 },
  { plate: 62, name: 'Tunceli', region: 'Doğu Anadolu', lat: 39.1079, lon: 39.5401 },
  { plate: 63, name: 'Şanlıurfa', region: 'Güneydoğu Anadolu', lat: 37.1674, lon: 38.7955 },
  { plate: 64, name: 'Uşak', region: 'Ege', lat: 38.6823, lon: 29.4082 },
  { plate: 65, name: 'Van', region: 'Doğu Anadolu', lat: 38.4942, lon: 43.3800 },
  { plate: 66, name: 'Yozgat', region: 'İç Anadolu', lat: 39.8181, lon: 34.8147 },
  { plate: 67, name: 'Zonguldak', region: 'Karadeniz', lat: 41.4564, lon: 31.7987 },
  { plate: 68, name: 'Aksaray', region: 'İç Anadolu', lat: 38.3687, lon: 34.0370 },
  { plate: 69, name: 'Bayburt', region: 'Karadeniz', lat: 40.2552, lon: 40.2249 },
  { plate: 70, name: 'Karaman', region: 'İç Anadolu', lat: 37.1759, lon: 33.2287 },
  { plate: 71, name: 'Kırıkkale', region: 'İç Anadolu', lat: 39.8468, lon: 33.5153 },
  { plate: 72, name: 'Batman', region: 'Güneydoğu Anadolu', lat: 37.8812, lon: 41.1351 },
  { plate: 73, name: 'Şırnak', region: 'Güneydoğu Anadolu', lat: 37.5164, lon: 42.4611 },
  { plate: 74, name: 'Bartın', region: 'Karadeniz', lat: 41.6344, lon: 32.3375 },
  { plate: 75, name: 'Ardahan', region: 'Doğu Anadolu', lat: 41.1105, lon: 42.7022 },
  { plate: 76, name: 'Iğdır', region: 'Doğu Anadolu', lat: 39.9201, lon: 44.0450 },
  { plate: 77, name: 'Yalova', region: 'Marmara', lat: 40.6500, lon: 29.2667 },
  { plate: 78, name: 'Karabük', region: 'Karadeniz', lat: 41.2061, lon: 32.6204 },
  { plate: 79, name: 'Kilis', region: 'Güneydoğu Anadolu', lat: 36.7184, lon: 37.1212 },
  { plate: 80, name: 'Osmaniye', region: 'Akdeniz', lat: 37.0742, lon: 36.2478 },
  { plate: 81, name: 'Düzce', region: 'Karadeniz', lat: 40.8438, lon: 31.1565 },
];

export function searchProvinces(query: string): ProvinceRecord[] {
  const q = normalizeTurkish(query);
  if (!q) return [];
  return TURKEY_PROVINCES.filter(
    (p) =>
      normalizeTurkish(p.name).includes(q) ||
      String(p.plate).padStart(2, '0') === q ||
      normalizeTurkish(p.region).includes(q)
  ).slice(0, 8);
}

export function findNearestProvince(lat: number, lon: number): ProvinceRecord {
  let best = TURKEY_PROVINCES[0];
  let bestDist = Infinity;
  for (const p of TURKEY_PROVINCES) {
    const dLat = p.lat - lat;
    const dLon = (p.lon - lon) * Math.cos((lat * Math.PI) / 180);
    const dist = dLat * dLat + dLon * dLon;
    if (dist < bestDist) {
      bestDist = dist;
      best = p;
    }
  }
  return best;
}
