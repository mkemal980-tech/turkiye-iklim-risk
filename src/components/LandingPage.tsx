import { FormEvent, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Droplets,
  ExternalLink,
  FileText,
  Flame,
  Globe2,
  Layers,
  Lock,
  LogOut,
  MapPin,
  ShieldAlert,
  Sparkles,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { CATEGORY_LABELS, RISK_LAYERS } from '../data/layers';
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

const FEATURE_CARDS = [
  {
    icon: Activity,
    title: 'Canlı Afet & Meteoroloji Takibi',
    accent: 'text-[#12826b] border-[#18b495]/25 bg-[#18b495]/10',
    description:
      'AFAD, Kandilli (KOERİ) ve EMSC son depremleri, MGM MeteoUYARI il bazlı sarı/turuncu/kırmızı hava alarmları, 300+ ÇŞİDB SİM hava kalitesi istasyonu ve 60+ il baraj doluluğu tek ekranda toplanır.',
  },
  {
    icon: Layers,
    title: '13 Bilimsel Risk & İklim Katmanı',
    accent: 'text-[#190a2d] border-[#261242]/15 bg-[#f4f2f8]',
    description:
      'ESHM20 deprem tehlikesi (PGA), 908 diri fay segmenti, WRI Aqueduct 4.0 su stresi, 100 yıllık taşkın derinliği, CMIP6 2050 ısınma projeksiyonu, Copernicus EFFIS yangın indeksi ve zemin çökmesi.',
  },
  {
    icon: MapPin,
    title: 'Şirket Profili & Risk-Fırsat (1–50 Yıl)',
    accent: 'text-amber-700 border-amber-500/25 bg-amber-50',
    description:
      'Sektörünüzü, yapı dönemini ve su/soğutma hassasiyetini girin; ham tehlike, kıyı SLR dahil tesise özel risk, finansal EAL/PML kayıp bandı ve TSRS S2 fırsatları hesaplansın.',
  },
  {
    icon: FileText,
    title: 'TSRS S2 Risk & Fırsat PDF Raporu',
    accent: 'text-rose-700 border-rose-500/25 bg-rose-50',
    description:
      'Seçilen konum ve şirket profiliniz için 1–50 yıllık risk matrisi, finansal EAL/PML analizi, iklim fırsatları ve mühendislik uyum aksiyonlarını içeren Türkçe PDF raporu indirin.',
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

  const scrollToAuth = (tab: 'login' | 'signup') => {
    setAuthTab(tab);
    setError(null);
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

  return (
    <div className="min-h-screen bg-[#fcfbff] text-[#190a2d]">
      {/* Subtle Criora-style Top Ambient Wash */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-48 left-1/3 h-[420px] w-[560px] rounded-full bg-[#ede9fe]/60 blur-3xl" />
        <div className="absolute top-1/4 right-1/6 h-80 w-80 rounded-full bg-[#18b495]/8 blur-3xl" />
      </div>

      {/* Criora Glass Top Navigation Bar */}
      <header className="glass-bar sticky top-0 z-30 h-[52px]">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#190a2d] text-white shadow-sm">
              <Globe2 className="h-4 w-4" />
            </div>
            <div className="flex items-baseline gap-2.5">
              <span className="text-sm font-bold tracking-tight text-[#190a2d]">
                WORKCASE LAB
              </span>
              <span className="hidden text-[11px] font-medium tracking-[0.08em] text-[#5c6b8a] sm:inline-block">
                İKLİM & AFET RİSKİ
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-[13px] font-medium text-[#5c6b8a] md:flex">
            <a href="#ozellikler" className="transition hover:text-[#190a2d]">
              Ne İşe Yarar?
            </a>
            <a href="#katmanlar" className="transition hover:text-[#190a2d]">
              Risk Katmanları
            </a>
            <a href="#nasil-calisir" className="transition hover:text-[#190a2d]">
              Nasıl Çalışır?
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <span className="hidden max-w-[190px] truncate rounded-lg border border-[#261242]/12 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-[#5c6b8a] sm:inline-block">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={onEnterMap}
                  className="criora-primary-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                >
                  <span>Haritaya Geç</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Çıkış Yap"
                  className="map-control inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#5c6b8a] hover:text-[#190a2d]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className="map-control px-3 py-1.5 text-xs font-semibold text-[#190a2d]"
                >
                  Giriş Yap
                </button>
                <button
                  type="button"
                  onClick={() => scrollToAuth('signup')}
                  className="criora-primary-btn rounded-lg px-3.5 py-1.5 text-xs font-semibold"
                >
                  Kayıt Ol
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
        {/* Hero */}
        <section className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-12">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#18b495]/30 bg-[#18b495]/10 px-3 py-1 text-xs font-semibold text-[#12826b]">
              <Sparkles className="h-3.5 w-3.5" />
              <span>WorkCase Lab Üyelerine Özel Açık Veri Platformu</span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-[-0.03em] text-[#190a2d] sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
              Türkiye’nin Canlı Afet, İklim ve Çevre Risk Haritası
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#5c6b8a] sm:text-base">
              Türkiye’nin <strong className="text-[#190a2d]">81 ili</strong> ve haritada
              seçeceğiniz her koordinat için canlı deprem, diri fay hatları, MGM MeteoUYARI
              alarmları, il baraj doluluk oranları ve hava kalitesinin yanı sıra{' '}
              <strong className="text-[#12826b]">1, 5, 10, 20 ve 50 yıllık</strong> uzun dönemli
              iklim, taşkın, su stresi ve sismik risk projeksiyonlarını inceleyin; tek tıkla{' '}
              <strong className="text-[#190a2d]">Türkçe PDF Risk & Fırsat Raporu</strong> indirin.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={onEnterMap}
                  className="criora-primary-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
                >
                  <span>İnteraktif Risk Haritasını Aç</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className="criora-primary-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold"
                >
                  <Lock className="h-4 w-4" />
                  <span>Giriş Yap ve Haritayı Aç</span>
                </button>
              )}

              <a
                href={WORKCASE_SIGNUP_URL}
                target="_blank"
                rel="noreferrer"
                className="map-control inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-[#190a2d]"
              >
                <span>workcaselab.com.tr’ye Kayıt Ol</span>
                <ExternalLink className="h-4 w-4 text-[#5c6b8a]" />
              </a>
            </div>

            {/* Criora Atlas Style Borderless Tabular KPI Strip */}
            <div className="mt-9 grid grid-cols-2 gap-6 border-t border-[#261242]/10 pt-6 sm:grid-cols-4">
              <div>
                <div className="tabular-nums text-2xl font-bold tracking-tight text-[#190a2d]">
                  {activeLayerCount}
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#5c6b8a]">Aktif Veri Katmanı</div>
              </div>
              <div>
                <div className="tabular-nums text-2xl font-bold tracking-tight text-rose-600">
                  908
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#5c6b8a]">Diri Fay Segmenti</div>
              </div>
              <div>
                <div className="tabular-nums text-2xl font-bold tracking-tight text-[#12826b]">
                  {airCount}
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#5c6b8a]">
                  Ulusal Hava İstasyonu
                </div>
              </div>
              <div>
                <div className="tabular-nums text-2xl font-bold tracking-tight text-[#190a2d]">
                  {damCount} İl
                </div>
                <div className="mt-0.5 text-xs font-medium text-[#5c6b8a]">Baraj Doluluk Akışı</div>
              </div>
            </div>
          </div>

          {/* Auth / Access Card (Criora Floating Panel Style) */}
          <div id="auth-panel" ref={authCardRef} className="map-panel p-6">
            {authLoading ? (
              <div className="space-y-4 py-6">
                <div className="h-6 w-48 animate-pulse rounded-lg bg-[#f4f2f8]" />
                <div className="h-10 animate-pulse rounded-xl bg-[#f4f2f8]" />
                <div className="h-10 animate-pulse rounded-xl bg-[#f4f2f8]" />
                <div className="h-11 animate-pulse rounded-xl bg-[#f4f2f8]" />
              </div>
            ) : user ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-[#18b495]/30 bg-[#18b495]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#12826b]">
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Oturumunuz Açık</span>
                    </div>
                    <h2 className="mt-2.5 text-lg font-bold text-[#190a2d]">Hoş geldiniz</h2>
                    <p className="mt-0.5 text-xs text-[#5c6b8a]">{user.email}</p>
                  </div>
                </div>

                <ul className="space-y-2 rounded-xl border border-[#261242]/10 bg-[#f8f7fc] p-3.5 text-xs text-[#190a2d]">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#18b495]" />
                    <span>13 aktif afet, iklim, su ve çevre katmanına tam erişim</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#18b495]" />
                    <span>Şirket profili & 1–50 yıllık finansal EAL/PML risk-fırsat motoru</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#18b495]" />
                    <span>Tıklanan her konum için indirilebilir Türkçe PDF raporu</span>
                  </li>
                </ul>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={onEnterMap}
                    className="criora-primary-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"
                  >
                    <span>Haritayı Başlat</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="map-control flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-[#5c6b8a] hover:text-[#190a2d]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Oturumu Kapat</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-bold text-[#190a2d]">WorkCase Lab Hesap Erişimi</h2>
                    <p className="mt-0.5 text-xs text-[#5c6b8a]">
                      Haritaya girmek için workcaselab.com.tr üyeliğiniz gereklidir.
                    </p>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f4f2f8] text-[#190a2d]">
                    <Lock className="h-4 w-4" />
                  </div>
                </div>

                {/* Criora Segmented Control Tabs */}
                <div className="segments mt-4 grid grid-cols-2 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setError(null);
                    }}
                    className={`py-2 font-semibold transition ${
                      authTab === 'login'
                        ? 'segment-active'
                        : 'text-[#5c6b8a] hover:text-[#190a2d]'
                    }`}
                  >
                    Giriş Yap
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('signup');
                      setError(null);
                    }}
                    className={`py-2 font-semibold transition ${
                      authTab === 'signup'
                        ? 'segment-active'
                        : 'text-[#5c6b8a] hover:text-[#190a2d]'
                    }`}
                  >
                    Kayıt Ol
                  </button>
                </div>

                {error && (
                  <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-700">
                    {error}
                  </div>
                )}

                {authTab === 'login' ? (
                  <form onSubmit={handleLoginSubmit} className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-medium text-[#190a2d]">
                        E-posta Adresi
                      </label>
                      <input
                        ref={loginEmailRef}
                        id="login-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="ornek@kurum.com"
                        className="mt-1.5 w-full rounded-xl border border-[#261242]/15 bg-[#fcfbff] px-3.5 py-2.5 text-sm text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495] focus:ring-2 focus:ring-[#18b495]/20"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="login-password"
                          className="block text-xs font-medium text-[#190a2d]"
                        >
                          Parola
                        </label>
                        <a
                          href={WORKCASE_FORGOT_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-medium text-[#12826b] hover:underline"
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
                        placeholder="••••••••••••"
                        className="mt-1.5 w-full rounded-xl border border-[#261242]/15 bg-[#fcfbff] px-3.5 py-2.5 text-sm text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495] focus:ring-2 focus:ring-[#18b495]/20"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="criora-primary-btn flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60"
                    >
                      <span>{submitting ? 'Giriş Yapılıyor...' : 'Giriş Yap ve Haritayı Aç'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <p className="text-center text-[11px] text-[#5c6b8a]">
                      Henüz hesabınız yok mu?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('signup');
                          setError(null);
                        }}
                        className="font-semibold text-[#12826b] hover:underline"
                      >
                        workcaselab.com.tr’ye kayıt olun
                      </button>
                    </p>
                  </form>
                ) : (
                  <form onSubmit={handleSignupSubmit} className="mt-4 space-y-3.5">
                    <p className="rounded-xl border border-[#261242]/10 bg-[#f8f7fc] p-3 text-xs leading-relaxed text-[#5c6b8a]">
                      E-posta adresinizi girin; <strong className="text-[#190a2d]">workcaselab.com.tr</strong>{' '}
                      üzerinden resmi hesap doğrulama bağlantısı adresinize gönderilsin. Kaydı
                      tamamladıktan sonra aynı bilgilerle buraya giriş yapabilirsiniz.
                    </p>

                    {signupSuccess && (
                      <div className="rounded-xl border border-[#18b495]/40 bg-[#18b495]/10 p-3 text-xs leading-relaxed text-[#12826b]">
                        Doğrulama bağlantısı e-posta adresinize gönderildi. E-postadaki bağlantıdan
                        parolanızı belirledikten sonra <strong>Giriş Yap</strong> sekmesinden
                        haritayı açabilirsiniz.
                      </div>
                    )}

                    <div>
                      <label htmlFor="signup-email" className="block text-xs font-medium text-[#190a2d]">
                        E-posta Adresi
                      </label>
                      <input
                        ref={signupEmailRef}
                        id="signup-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="ornek@kurum.com"
                        className="mt-1.5 w-full rounded-xl border border-[#261242]/15 bg-[#fcfbff] px-3.5 py-2.5 text-sm text-[#190a2d] placeholder-[#5c6b8a]/60 outline-none focus:border-[#18b495] focus:ring-2 focus:ring-[#18b495]/20"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#18b495] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#12826b] disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>{submitting ? 'Gönderiliyor...' : 'Doğrulama Bağlantısı Gönder'}</span>
                    </button>

                    <div className="border-t border-[#261242]/10 pt-3 text-center">
                      <a
                        href={WORKCASE_SIGNUP_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#12826b] hover:underline"
                      >
                        <span>Doğrudan workcaselab.com.tr kayıt sayfasını aç</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        {/* What This Platform Does */}
        <section id="ozellikler" className="mt-16 border-t border-[#261242]/10 pt-12">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-[#190a2d]">
              Bu Sayfa Ne İşe Yarar?
            </h2>
            <p className="mt-2 text-sm text-[#5c6b8a]">
              Kurumlar, belediyeler, araştırmacılar ve bireysel kullanıcılar için Türkiye odaklı
              afet tehlikelerini, canlı hava/su göstergelerini ve uzun vadeli iklim risklerini tek
              noktada birleştirir.
            </p>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-[#261242]/10 bg-white p-5 shadow-sm transition hover:border-[#261242]/20 hover:shadow-md"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-[#190a2d]">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#5c6b8a]">{card.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Active Layers Breakdown */}
        <section id="katmanlar" className="mt-16 border-t border-[#261242]/10 pt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#190a2d]">
                Platformdaki Veri Katmanları
              </h2>
              <p className="mt-1.5 text-sm text-[#5c6b8a]">
                Ulusal kurum verileri ile küresel Copernicus, WRI, EFEHR ve WorldClim modelleri
                birlikte çalışır.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-[#5c6b8a]">
              <span className="inline-flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-500" /> Deprem & Fay
              </span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 text-blue-600" /> Su & Taşkın
              </span>
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-amber-500" /> Yangın & İklim
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => {
              const items = RISK_LAYERS.filter((l) => l.category === cat);
              return (
                <div
                  key={cat}
                  className="rounded-2xl border border-[#261242]/10 bg-white p-4 shadow-sm"
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-[#12826b]">
                    {CATEGORY_LABELS[cat]}
                  </div>
                  <ul className="mt-3 space-y-2">
                    {items.map((layer) => (
                      <li
                        key={layer.id}
                        className="rounded-xl border border-[#261242]/8 bg-[#f8f7fc] px-3 py-2"
                      >
                        <div className="text-xs font-semibold text-[#190a2d]">{layer.name}</div>
                        <div className="mt-0.5 text-[11px] text-[#5c6b8a]">
                          {layer.sourceName} • {layer.license}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section id="nasil-calisir" className="mt-16 border-t border-[#261242]/10 pt-12">
          <h2 className="text-2xl font-bold tracking-tight text-[#190a2d]">
            3 Adımda Risk Analizi & PDF Raporu
          </h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-[#261242]/10 bg-white p-5 shadow-sm">
              <div className="font-mono-num text-xs font-bold text-[#12826b]">ADIM 01</div>
              <h3 className="mt-1.5 text-sm font-bold text-[#190a2d]">
                WorkCase Lab Hesabıyla Girin
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5c6b8a]">
                Mevcut workcaselab.com.tr e-posta ve parolanızla oturum açın veya yukarıdaki kayıt
                sekmesinden ücretsiz doğrulama bağlantısı isteyin.
              </p>
            </div>
            <div className="rounded-2xl border border-[#261242]/10 bg-white p-5 shadow-sm">
              <div className="font-mono-num text-xs font-bold text-[#190a2d]">ADIM 02</div>
              <h3 className="mt-1.5 text-sm font-bold text-[#190a2d]">
                İl, Koordinat ve Şirket Profilini Seçin
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5c6b8a]">
                Harita üzerinde istediğiniz noktaya tıklayın ya da 81 il arasından arama yapın;
                isterseniz şirketinizin sektör ve finansal verilerini ekleyerek kuruma özel hesap
                alın.
              </p>
            </div>
            <div className="rounded-2xl border border-[#261242]/10 bg-white p-5 shadow-sm">
              <div className="font-mono-num text-xs font-bold text-amber-600">ADIM 03</div>
              <h3 className="mt-1.5 text-sm font-bold text-[#190a2d]">PDF Risk Raporunu İndirin</h3>
              <p className="mt-2 text-xs leading-relaxed text-[#5c6b8a]">
                Konum panelindeki <strong>“PDF Risk Raporu İndir”</strong> düğmesine tıklayarak
                1–50 yıllık çoklu-ufuk matrisini, fırsatları ve finansal analizi PDF olarak
                kaydedin.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mt-12 border-t border-[#261242]/10 bg-white/80 py-8 text-xs text-[#5c6b8a]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-semibold text-[#190a2d]">
              WorkCase Lab • Türkiye İklim ve Afet Risk Haritası
            </p>
            <p className="mt-1 text-[11px] text-[#5c6b8a]">
              Bilgilendirme amaçlı açık veri platformudur. Resmî afet ve tahliye kararlarında AFAD ve
              MGM duyuruları esas alınmalıdır.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={WORKCASE_HOME_URL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#12826b] hover:underline"
            >
              workcaselab.com.tr
            </a>
            <a
              href={WORKCASE_SIGNUP_URL}
              target="_blank"
              rel="noreferrer"
              className="font-medium text-[#190a2d] hover:underline"
            >
              Kayıt Ol
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
