import { FormEvent, useRef, useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, LogOut } from 'lucide-react';
import { CATEGORY_LABELS, RISK_LAYERS } from '../data/layers';
import { HeroClip, HeroVideoBackground } from './HeroVideoBackground';
import {
  loginWithWorkcase,
  requestWorkcaseSignup,
  WORKCASE_FORGOT_URL,
  WORKCASE_HOME_URL,
  WORKCASE_SIGNUP_URL,
  WorkcaseUser,
} from '../lib/workcaseAuth';
import { LiveFeedsState, RiskLayerConfig } from '../types/risk';

interface LandingPageProps {
  user: WorkcaseUser | null;
  authLoading: boolean;
  liveFeeds: LiveFeedsState;
  liveLoaded?: boolean;
  onAuthSuccess: (user: WorkcaseUser) => void;
  onEnterMap: () => void;
  onLogout: () => void;
}

const SCOPE_ITEMS = [
  {
    title: 'Canlı gözlem',
    description:
      'AFAD, Kandilli ve EMSC depremleri; MGM il bazlı meteorolojik uyarılar; ÇŞİDB hava kalitesi istasyonları ve il baraj doluluk oranları.',
  },
  {
    title: 'Tehlike ve iklim katmanları',
    description:
      'ESHM20 deprem tehlikesi, diri fay segmentleri, WRI Aqueduct su stresi, 100 yıllık taşkın derinliği, CMIP6 ısınma projeksiyonu, yangın indeksi ve zemin çökmesi.',
  },
  {
    title: 'Tesise özel değerlendirme',
    description:
      'Sektör, yapı dönemi ve su/soğutma bağımlılığına göre 1–50 yıllık risk, kıyı ve deniz seviyesi etkisi, EAL/PML finansal kayıp bandı ve TSRS S2 fırsatları.',
  },
  {
    title: 'Raporlama',
    description:
      'Seçilen nokta için risk matrisi, finansal analiz ve uyum aksiyonlarını içeren, ISO 14091 ve TSRS S2 yapısına uygun Türkçe PDF rapor.',
  },
];

const STEPS = [
  {
    title: 'Oturum açın',
    description:
      'workcaselab.com.tr hesabınızla giriş yapın. Hesabınız yoksa e-posta adresinize doğrulama bağlantısı isteyin.',
  },
  {
    title: 'Konumu ve profili belirleyin',
    description:
      'Haritada bir noktaya tıklayın ya da il arayın. İsterseniz sektör ve finansal bilgilerle tesis profili ekleyin.',
  },
  {
    title: 'Raporu indirin',
    description:
      'Konum panelinden PDF raporu indirin: çok ufuklu risk matrisi, finansal etki ve öncelikli aksiyonlar.',
  },
];

const CATEGORIES: RiskLayerConfig['category'][] = [
  'live',
  'seismic',
  'water',
  'climate',
  'fire',
  'terrain',
];

// Arka plan klipleri (public/video/, 720p, sessiz). Kaynak: Pexels, ücretsiz lisans.
const HERO_CLIPS: HeroClip[] = [
  { mp4: '/video/hero-yangin.mp4', poster: '/video/hero-yangin.jpg' },
  { mp4: '/video/hero-sel.mp4', poster: '/video/hero-sel.jpg' },
  { mp4: '/video/hero-hortum.mp4', poster: '/video/hero-hortum.jpg' },
  { mp4: '/video/hero-firtina.mp4', poster: '/video/hero-firtina.jpg' },
];

const inputClass =
  'mt-1.5 w-full rounded-lg border border-white/12 bg-white/[0.04] px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-rg-sky/70 focus:bg-white/[0.06] focus:ring-2 focus:ring-rg-sky/20';

export function LandingPage({
  user,
  authLoading,
  liveFeeds,
  onAuthSuccess,
  onEnterMap,
  onLogout,
}: LandingPageProps) {
  const [authTab, setAuthTab] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signupSuccess, setSignupSuccess] = useState(false);

  const authCardRef = useRef<HTMLDivElement | null>(null);
  const loginEmailRef = useRef<HTMLInputElement | null>(null);
  const signupEmailRef = useRef<HTMLInputElement | null>(null);

  const switchTab = (tab: 'login' | 'signup') => {
    setAuthTab(tab);
    setError(null);
  };

  const scrollToAuth = (tab: 'login' | 'signup') => {
    switchTab(tab);
    authCardRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      if (tab === 'login') loginEmailRef.current?.focus();
      else signupEmailRef.current?.focus();
    }, 250);
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Lütfen e-posta adresinizi ve parolanızı girin.');
      return;
    }
    setSubmitting(true);
    const res = await loginWithWorkcase(email, password);
    setSubmitting(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (res.user) {
      onAuthSuccess(res.user);
    }
  };

  const handleSignupSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSignupSuccess(false);
    if (!signupEmail.trim()) {
      setError('Lütfen geçerli bir e-posta adresi girin.');
      return;
    }
    setSubmitting(true);
    const res = await requestWorkcaseSignup(signupEmail);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Kayıt bağlantısı gönderilemedi.');
      return;
    }
    setSignupSuccess(true);
  };

  const activeLayerCount = RISK_LAYERS.filter((l) => l.status !== 'pipeline-ready').length;
  const airCount = liveFeeds.airStations.features.length || 324;
  const damCount = liveFeeds.dams.features.length || 66;

  const kpis = [
    { value: String(activeLayerCount), label: 'Veri katmanı' },
    { value: '908', label: 'Diri fay segmenti' },
    { value: String(airCount), label: 'Hava kalitesi istasyonu' },
    { value: String(damCount), label: 'İlde baraj doluluğu' },
  ];

  return (
    <div className="rg-landing min-h-screen bg-rg-paper text-rg-navy">
      {/* ── Üst bölüm: koyu lacivert ─────────────────────────────── */}
      <div className="relative overflow-hidden bg-rg-navy text-white">
        <HeroVideoBackground clips={HERO_CLIPS} />
        {/* İnce koordinat ızgarası: haritacılık hissi */}
        <div className="rg-grid pointer-events-none absolute inset-0" aria-hidden="true" />

        <header className="relative z-10 border-b border-white/8">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-4 sm:px-6">
            <a href="#" className="flex items-baseline gap-2.5">
              <span className="text-[17px] font-semibold tracking-tight text-white">İklim Riski</span>
              <span className="rg-mono text-[10px] font-medium tracking-[0.18em] text-rg-sky/70">
                WORKCASE LAB
              </span>
            </a>

            <nav className="hidden items-center gap-8 text-[13px] text-white/60 md:flex">
              <a href="#kapsam" className="transition hover:text-white">
                Kapsam
              </a>
              <a href="#katmanlar" className="transition hover:text-white">
                Veri katmanları
              </a>
              <a href="#yontem" className="transition hover:text-white">
                Yöntem
              </a>
            </nav>

            <div className="flex items-center gap-2">
              {user ? (
                <>
                  <span className="hidden max-w-[200px] truncate text-xs text-white/50 lg:inline">
                    {user.email}
                  </span>
                  <button
                    type="button"
                    onClick={onEnterMap}
                    className="rg-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-[13px]"
                  >
                    Haritaya geç
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    title="Oturumu kapat"
                    aria-label="Oturumu kapat"
                    className="rounded-full p-2 text-white/50 transition hover:bg-white/8 hover:text-white"
                  >
                    <LogOut className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToAuth('signup')}
                    className="hidden px-3 py-2 text-[13px] text-white/70 transition hover:text-white sm:inline"
                  >
                    Hesap oluştur
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAuth('login')}
                    className="rg-btn-primary px-4 py-2 text-[13px]"
                  >
                    Giriş yap
                  </button>
                </>
              )}
            </div>
          </div>
        </header>

        <section className="relative z-10 mx-auto grid max-w-6xl items-start gap-12 px-4 pb-20 pt-14 sm:px-6 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16 lg:pb-24 lg:pt-20">
          <div>
            <p className="rg-mono text-[11px] font-medium tracking-[0.16em] text-rg-sky/80">
              AÇIK VERİ · 81 İL · 1–50 YIL UFUK
            </p>

            <h1 className="mt-5 text-[34px] font-semibold leading-[1.08] tracking-[-0.025em] text-white sm:text-[44px] lg:text-[52px]">
              Türkiye için afet ve iklim riski, tek haritada.
            </h1>

            <p className="mt-6 max-w-xl text-[15px] leading-relaxed text-white/65 sm:text-base">
              Canlı deprem ve meteorolojik uyarıları, diri fayları, baraj doluluğunu ve hava
              kalitesini izleyin. Seçtiğiniz nokta için taşkın, su stresi, ısınma ve deprem
              riskini 1 ile 50 yıl arasında inceleyin; sonucu Türkçe PDF rapor olarak alın.
            </p>

            <div className="mt-9 flex flex-wrap items-center gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={onEnterMap}
                  className="rg-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm"
                >
                  Risk haritasını aç
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className="rg-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm"
                >
                  Giriş yap ve haritayı aç
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}
              <a
                href={WORKCASE_SIGNUP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-5 py-3 text-sm text-white/85 transition hover:border-white/30 hover:text-white"
              >
                workcaselab.com.tr’de hesap aç
                <ArrowUpRight className="h-4 w-4 text-white/50" />
              </a>
            </div>

            <dl className="mt-14 grid grid-cols-2 border-t border-white/10 sm:grid-cols-4">
              {kpis.map((k, i) => (
                <div
                  key={k.label}
                  className={`pt-5 pr-4 ${i > 0 ? 'sm:border-l sm:border-white/10 sm:pl-5' : ''} ${
                    i % 2 === 1 ? 'border-l border-white/10 pl-5' : ''
                  }`}
                >
                  <dd className="rg-mono text-[26px] font-medium tabular-nums tracking-tight text-white">
                    {k.value}
                  </dd>
                  <dt className="mt-1 text-xs text-white/50">{k.label}</dt>
                </div>
              ))}
            </dl>
          </div>

          {/* Erişim kartı */}
          <div
            id="auth-panel"
            ref={authCardRef}
            className="rounded-2xl border border-white/10 bg-[#111a30]/90 p-7 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.8)] backdrop-blur"
          >
            {authLoading ? (
              <div className="space-y-4 py-4" aria-busy="true">
                <div className="h-5 w-40 animate-pulse rounded bg-white/8" />
                <div className="h-10 animate-pulse rounded-lg bg-white/6" />
                <div className="h-10 animate-pulse rounded-lg bg-white/6" />
                <div className="h-11 animate-pulse rounded-full bg-white/8" />
              </div>
            ) : user ? (
              <div>
                <p className="rg-mono text-[10px] tracking-[0.16em] text-rg-sky/70">OTURUM AÇIK</p>
                <h2 className="mt-2 text-xl font-semibold text-white">Hoş geldiniz</h2>
                <p className="mt-1 truncate text-sm text-white/50">{user.email}</p>

                <ul className="mt-6 space-y-3 border-y border-white/8 py-5 text-sm text-white/75">
                  {[
                    `${activeLayerCount} afet, iklim, su ve çevre katmanına erişim`,
                    'Tesis profili ve 1–50 yıllık EAL/PML değerlendirmesi',
                    'Her konum için Türkçe PDF rapor',
                  ].map((t) => (
                    <li key={t} className="flex gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-rg-sky" />
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={onEnterMap}
                  className="rg-btn-primary mt-6 flex w-full items-center justify-center gap-2 px-4 py-3 text-sm"
                >
                  Haritayı başlat
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="mt-3 w-full py-2 text-xs text-white/45 transition hover:text-white/80"
                >
                  Oturumu kapat
                </button>
              </div>
            ) : (
              <div>
                <h2 className="text-lg font-semibold text-white">Haritaya erişim</h2>
                <p className="mt-1 text-[13px] leading-relaxed text-white/50">
                  workcaselab.com.tr hesabınızla giriş yapın.
                </p>

                <div className="mt-6 flex gap-6 border-b border-white/10 text-sm" role="tablist">
                  {(
                    [
                      ['login', 'Giriş yap'],
                      ['signup', 'Hesap oluştur'],
                    ] as const
                  ).map(([tab, label]) => (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={authTab === tab}
                      onClick={() => switchTab(tab)}
                      className={`-mb-px border-b-2 pb-2.5 transition ${
                        authTab === tab
                          ? 'border-rg-sky font-medium text-white'
                          : 'border-transparent text-white/45 hover:text-white/75'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-5 rounded-lg border border-red-400/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
                  >
                    {error}
                  </div>
                )}

                {authTab === 'login' ? (
                  <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4">
                    <div>
                      <label htmlFor="login-email" className="block text-xs text-white/60">
                        E-posta
                      </label>
                      <input
                        ref={loginEmailRef}
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ad@kurum.com.tr"
                        className={inputClass}
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="login-password" className="block text-xs text-white/60">
                          Parola
                        </label>
                        <a
                          href={WORKCASE_FORGOT_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-rg-sky/80 transition hover:text-rg-sky"
                        >
                          Parolamı unuttum
                        </a>
                      </div>
                      <input
                        id="login-password"
                        type="password"
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className={inputClass}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="rg-btn-primary mt-2 flex w-full items-center justify-center gap-2 px-4 py-3 text-sm disabled:opacity-60"
                    >
                      {submitting ? 'Giriş yapılıyor…' : 'Giriş yap'}
                      {!submitting && <ArrowRight className="h-4 w-4" />}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleSignupSubmit} className="mt-5 space-y-4">
                    <p className="text-[13px] leading-relaxed text-white/55">
                      E-posta adresinize workcaselab.com.tr doğrulama bağlantısı gönderilir.
                      Parolanızı belirledikten sonra aynı bilgilerle giriş yapabilirsiniz.
                    </p>

                    {signupSuccess && (
                      <div
                        role="status"
                        className="rounded-lg border border-rg-sky/30 bg-rg-sky/10 px-3.5 py-2.5 text-xs leading-relaxed text-rg-sky"
                      >
                        Doğrulama bağlantısı gönderildi. E-postadaki bağlantıdan parolanızı
                        belirleyip Giriş yap sekmesine dönün.
                      </div>
                    )}

                    <div>
                      <label htmlFor="signup-email" className="block text-xs text-white/60">
                        E-posta
                      </label>
                      <input
                        ref={signupEmailRef}
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="ad@kurum.com.tr"
                        className={inputClass}
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="rg-btn-primary flex w-full items-center justify-center gap-2 px-4 py-3 text-sm disabled:opacity-60"
                    >
                      {submitting ? 'Gönderiliyor…' : 'Doğrulama bağlantısı gönder'}
                    </button>

                    <a
                      href={WORKCASE_SIGNUP_URL}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1 pt-1 text-xs text-white/45 transition hover:text-white/80"
                    >
                      Kayıt sayfasını aç
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </a>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* ── İçerik bölümleri: açık zemin ─────────────────────────── */}
      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        <section id="kapsam" className="grid gap-10 py-20 lg:grid-cols-[0.8fr_2fr] lg:gap-16">
          <div>
            <p className="rg-mono text-[11px] tracking-[0.16em] text-rg-blue">01 — KAPSAM</p>
            <h2 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
              Tek platformda dört iş
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-rg-muted">
              Kurumlar, belediyeler ve araştırmacılar için Türkiye odaklı tehlike, iklim ve
              finansal risk bilgisini bir araya getirir.
            </p>
          </div>
          <div className="grid gap-x-10 sm:grid-cols-2">
            {SCOPE_ITEMS.map((item, i) => (
              <div key={item.title} className="border-t border-rg-line py-6">
                <div className="flex items-baseline gap-3">
                  <span className="rg-mono text-xs text-rg-blue/70">0{i + 1}</span>
                  <h3 className="text-base font-semibold">{item.title}</h3>
                </div>
                <p className="mt-2.5 pl-7 text-sm leading-relaxed text-rg-muted">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section
          id="katmanlar"
          className="grid gap-10 border-t border-rg-line py-20 lg:grid-cols-[0.8fr_2fr] lg:gap-16"
        >
          <div>
            <p className="rg-mono text-[11px] tracking-[0.16em] text-rg-blue">02 — VERİ</p>
            <h2 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
              Veri katmanları ve kaynakları
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-rg-muted">
              Ulusal kurum verileri; Copernicus, WRI, EFEHR ve WorldClim modelleriyle birlikte
              kullanılır. Her katmanın kaynağı ve lisansı açıktır.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-rg-line bg-white">
            {CATEGORIES.map((cat, ci) => {
              const items = RISK_LAYERS.filter((l) => l.category === cat);
              if (!items.length) return null;
              return (
                <div
                  key={cat}
                  className={`grid gap-2 px-5 py-4 sm:grid-cols-[170px_1fr] sm:gap-6 ${
                    ci > 0 ? 'border-t border-rg-line' : ''
                  }`}
                >
                  <div className="pt-0.5 text-xs font-medium text-rg-blue">
                    {CATEGORY_LABELS[cat]}
                  </div>
                  <ul className="divide-y divide-rg-line/70">
                    {items.map((layer) => (
                      <li
                        key={layer.id}
                        className="py-2.5 first:pt-0 last:pb-0"
                      >
                        <div className="text-sm font-medium">{layer.name}</div>
                        <div className="rg-mono mt-0.5 break-words text-[11px] leading-relaxed text-rg-muted">
                          {layer.sourceName} · {layer.license}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        <section id="yontem" className="border-t border-rg-line py-20">
          <div className="grid gap-10 lg:grid-cols-[0.8fr_2fr] lg:gap-16">
            <div>
              <p className="rg-mono text-[11px] tracking-[0.16em] text-rg-blue">03 — YÖNTEM</p>
              <h2 className="mt-3 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
                Üç adımda rapor
              </h2>
            </div>
            <ol className="grid gap-8 sm:grid-cols-3">
              {STEPS.map((s, i) => (
                <li key={s.title}>
                  <div className="flex items-center gap-3">
                    <span className="rg-mono flex h-8 w-8 items-center justify-center rounded-full border border-rg-blue/25 text-xs text-rg-blue">
                      {i + 1}
                    </span>
                    <span className="h-px flex-1 bg-rg-line" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{s.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-rg-muted">{s.description}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="bg-rg-navy text-white/55">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 text-xs sm:flex-row sm:items-start sm:justify-between sm:px-6">
          <div className="max-w-xl">
            <p className="text-sm font-medium text-white">İklim Riski · WorkCase Lab</p>
            <p className="mt-2 leading-relaxed">
              Bilgilendirme amaçlı açık veri platformudur. Resmî afet, acil durum ve tahliye
              kararlarında AFAD ve MGM duyuruları esas alınmalıdır.
            </p>
          </div>
          <div className="flex gap-6">
            <a
              href={WORKCASE_HOME_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-white"
            >
              workcaselab.com.tr
            </a>
            <a
              href={WORKCASE_SIGNUP_URL}
              target="_blank"
              rel="noreferrer"
              className="transition hover:text-white"
            >
              Hesap aç
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
