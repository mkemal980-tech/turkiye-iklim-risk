export interface OfficialPortalLink {
  label: string;
  institution: string;
  url: string;
}

export const NATIONAL_TURKEY_PORTALS: OfficialPortalLink[] = [
  {
    label: 'İl Afet Risk Azaltma Planı (İRAP)',
    institution: 'AFAD',
    url: 'https://irap.afad.gov.tr/',
  },
  {
    label: 'Türkiye Deprem Tehlike Haritası (TDTH)',
    institution: 'AFAD',
    url: 'https://tdth.afad.gov.tr/',
  },
  {
    label: 'Yerbilimleri & Diri Fay Portalı',
    institution: 'MTA',
    url: 'https://yerbilimleri.mta.gov.tr/',
  },
  {
    label: 'İl / İlçe Hava Tahmini & MeteoUYARI',
    institution: 'MGM',
    url: 'https://www.mgm.gov.tr/tahmin/il-ve-ilceler.aspx',
  },
  {
    label: 'Ulusal Hava Kalitesi İzleme Ağı',
    institution: 'ÇŞİDB',
    url: 'https://havaizleme.gov.tr/',
  },
];

const MUNICIPAL_PORTALS: Record<number, OfficialPortalLink[]> = {
  34: [
    {
      label: 'İBB Açık Veri (Deprem & Toplanma Alanları)',
      institution: 'İBB',
      url: 'https://data.ibb.gov.tr/',
    },
    {
      label: 'İSKİ Günlük Baraj Dolulukları',
      institution: 'İSKİ',
      url: 'https://www.iski.istanbul/web/tr-TR/baraj-doluluk',
    },
  ],
  6: [
    {
      label: 'ASKİ Baraj Doluluk & Su Verileri',
      institution: 'ASKİ',
      url: 'https://www.aski.gov.tr/TR/BarajDoluluk.aspx',
    },
  ],
  35: [
    {
      label: 'İzmir Açık Veri Portalı',
      institution: 'İzmir BB',
      url: 'https://acikveri.bizizmir.com/',
    },
    {
      label: 'İZSU Baraj & Su Durumu',
      institution: 'İZSU',
      url: 'https://www.izsu.gov.tr/tr/Barajlar/1',
    },
  ],
  42: [
    {
      label: 'Konya Büyükşehir Açık Veri Portalı',
      institution: 'Konya BB',
      url: 'https://acikveri.konya.bel.tr/',
    },
  ],
  16: [
    {
      label: 'BUSKİ Baraj Doluluk Oranları',
      institution: 'BUSKİ',
      url: 'https://www.buski.gov.tr/baraj-doluluk-oranlari',
    },
  ],
};

export function getPortalsForProvince(plate?: number): {
  municipal: OfficialPortalLink[];
  national: OfficialPortalLink[];
} {
  return {
    municipal: plate ? MUNICIPAL_PORTALS[plate] ?? [] : [],
    national: NATIONAL_TURKEY_PORTALS,
  };
}
