import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import { RISK_LAYERS } from '../data/layers';

interface SourcesModalProps {
  open: boolean;
  onClose: () => void;
}

const LIVE_SOURCES = [
  {
    name: 'AFAD Deprem API (deprem.afad.gov.tr)',
    scope: 'Türkiye ve yakın çevresi son depremler (birincil kaynak)',
    license: 'Kamu Açık Verisi (Kaynak Atfı)',
    url: 'https://deprem.afad.gov.tr/',
  },
  {
    name: 'Boğaziçi Üni. Kandilli Rasathanesi (KOERİ)',
    scope: 'Türkiye ve çevresi yerel deprem çözümleri (ikincil kaynak)',
    license: 'Kamu / Akademik Açık Veri (Kaynak Atfı)',
    url: 'http://www.koeri.boun.edu.tr/scripts/lst0.asp',
  },
  {
    name: 'EMSC-CSEM SeismicPortal',
    scope: 'Ege-Akdeniz sismik olay akışı ve tarayıcıdan canlı yenileme',
    license: 'CC BY 4.0',
    url: 'https://www.seismicportal.eu/',
  },
  {
    name: 'Open-Meteo (ECMWF, CAMS, GloFAS)',
    scope: 'Tıklanan noktalar için 7 günlük hava tahmini, hava kalitesi ve nehir taşkın debisi',
    license: 'CC BY 4.0 (Ticari Olmayan Kullanımda Ücretsiz)',
    url: 'https://open-meteo.com/',
  },
  {
    name: 'OpenStreetMap / OpenFreeMap / Protomaps',
    scope: 'Vektör harita altlığı',
    license: 'ODbL (© OpenStreetMap contributors)',
    url: 'https://www.openstreetmap.org/copyright',
  },
];

export function SourcesModal({ open, onClose }: SourcesModalProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#190a2d]/30 p-4 backdrop-blur-sm">
      <div className="map-panel flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#261242]/10 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[#12826b]" />
            <h2 className="text-base font-bold text-[#190a2d]">
              Açık Veri Kaynakları, Lisanslar ve Yasal Uyarı
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5c6b8a] hover:bg-[#f4f2f8] hover:text-[#190a2d]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs text-[#5c6b8a]">
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 leading-relaxed text-amber-950">
            <strong>Yasal Uyarı (Disclaimer):</strong> Bu uygulama tamamen ticari olmayan,
            bilgilendirme ve açık veri görselleştirme amaçlıdır. Haritadaki risk skorları, hava
            tahminleri veya canlı olay akışları resmi acil durum uyarısı yerine geçmez. Resmi
            acil durum, tahliye ve meteoroloji uyarıları için daima{' '}
            <strong>AFAD</strong> ve <strong>Meteoroloji Genel Müdürlüğü (MGM)</strong> duyurularını
            esas alınız.
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#190a2d]">
              Canlı API ve Harita Altlığı Kaynakları
            </h3>
            <div className="space-y-2">
              {LIVE_SOURCES.map((s) => (
                <div
                  key={s.name}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#261242]/10 bg-[#f8f7fc] p-3"
                >
                  <div>
                    <div className="font-semibold text-[#190a2d]">{s.name}</div>
                    <div className="mt-0.5 text-[#5c6b8a]">{s.scope}</div>
                    <div className="mt-1 inline-block rounded-md border border-[#18b495]/25 bg-[#18b495]/10 px-2 py-0.5 text-[10px] font-medium text-[#12826b]">
                      {s.license}
                    </div>
                  </div>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="map-control shrink-0 p-1.5 text-[#5c6b8a] hover:text-[#190a2d]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-[#190a2d]">
              İklim, Tehlike ve Topoğrafya Katmanları
            </h3>
            <div className="space-y-2">
              {RISK_LAYERS.map((layer) => (
                <div
                  key={layer.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#261242]/10 bg-[#f8f7fc] p-3"
                >
                  <div>
                    <div className="font-semibold text-[#190a2d]">
                      {layer.name} — <span className="text-[#5c6b8a]">{layer.sourceName}</span>
                    </div>
                    <div className="mt-0.5 text-[#5c6b8a]">{layer.description}</div>
                    <div className="mt-1 inline-block rounded-md border border-[#261242]/10 bg-white px-2 py-0.5 text-[10px] font-medium text-[#190a2d]">
                      Lisans: {layer.license}
                    </div>
                  </div>
                  <a
                    href={layer.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="map-control shrink-0 p-1.5 text-[#5c6b8a] hover:text-[#190a2d]"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
