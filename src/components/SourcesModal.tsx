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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold text-slate-100">
              Açık Veri Kaynakları, Lisanslar ve Yasal Uyarı
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 text-xs text-slate-300">
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 leading-relaxed text-amber-100">
            <strong>Yasal Uyarı (Disclaimer):</strong> Bu uygulama tamamen ticari olmayan,
            bilgilendirme ve açık veri görselleştirme amaçlıdır. Haritadaki risk skorları, hava
            tahminleri veya canlı olay akışları resmi acil durum uyarısı yerine geçmez. Resmi
            acil durum, tahliye ve meteoroloji uyarıları için daima{' '}
            <strong>AFAD</strong> ve <strong>Meteoroloji Genel Müdürlüğü (MGM)</strong> duyurularını
            esas alınız.
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
              Canlı API ve Harita Altlığı Kaynakları
            </h3>
            <div className="space-y-2">
              {LIVE_SOURCES.map((s) => (
                <div
                  key={s.name}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                >
                  <div>
                    <div className="font-semibold text-slate-100">{s.name}</div>
                    <div className="mt-0.5 text-slate-400">{s.scope}</div>
                    <div className="mt-1 inline-block rounded bg-slate-800 px-2 py-0.5 text-[10px] text-emerald-300">
                      {s.license}
                    </div>
                  </div>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-sky-500 hover:text-sky-300"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-sky-400">
              İklim, Tehlike ve Topoğrafya Katmanları
            </h3>
            <div className="space-y-2">
              {RISK_LAYERS.map((layer) => (
                <div
                  key={layer.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3"
                >
                  <div>
                    <div className="font-semibold text-slate-100">
                      {layer.name} — <span className="text-slate-400">{layer.sourceName}</span>
                    </div>
                    <div className="mt-0.5 text-slate-400">{layer.description}</div>
                    <div className="mt-1 inline-block rounded bg-slate-800 px-2 py-0.5 text-[10px] text-sky-300">
                      Lisans: {layer.license}
                    </div>
                  </div>
                  <a
                    href={layer.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:border-sky-500 hover:text-sky-300"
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
