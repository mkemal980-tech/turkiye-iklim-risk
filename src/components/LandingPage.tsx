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
  onAuthSuccess: (user: WorkcaseUser) => void;
  onEnterMap: () => void;
  onLogout: () => void;
}

const FEATURE_CARDS = [
  {
    icon: Activity,
    title: 'Canlı Afet & Meteoroloji Takibi',
    accent: 'text-sky-400 border-sky-500/30 bg-sky-500/10',
    description:
      'AFAD, Kandilli (KOERİ) ve EMSC son depremleri, MGM MeteoUYARI il bazlı sarı/turuncu/kırmızı hava alarmları, 300+ ÇŞİDB SİM hava kalitesi istasyonu ve 60+ il baraj doluluğu tek ekranda toplanır.',
  },
  {
    icon: Layers,
    title: '13 Bilimsel Risk & İklim Katmanı',
    accent: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
    description:
      'ESHM20 deprem tehlikesi (PGA), 908 diri fay segmenti, WRI Aqueduct 4.0 su stresi, 100 yıllık taşkın derinliği, CMIP6 2050 ısınma projeksiyonu, Copernicus EFFIS yangın indeksi ve zemin çökmesi.',
  },
  {
    icon: MapPin,
    title: '1, 5, 10, 20 ve 50 Yıllık Konum Analizi',
    accent: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
    description:
      'Seçtiğiniz koordinat için kısa vadeli (7 günlük) tahminin yanında SSP2-4.5 ve SSP5-8.5 senaryolarıyla 1, 5, 10, 20 ve 50 yıllık deprem, taşkın, su stresi, ısınma ve zemin çökmesi projeksiyonları üretilir.',
  },
  {
    icon: FileText,
    title: 'TCFD / IFRS S2 Uyumlu PDF Raporu',
    accent: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
    description:
      'Tıkladığınız koordinat veya il için hem anlık hem de 1–50 yıllık çoklu-ufuk fiziksel risk matrisini, aktif katmanları, MGM uyarılarını ve yakın depremleri içeren Türkçe PDF raporu indirin.',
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
    <div className="min-h-screen bg-slate-950 text-slate-100">
      {/* Subtle Background Glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-sky-500/10 blur-3xl" />
        <div className="absolute top-1/3 right-1/6 h-80 w-80 rounded-full bg-emerald-500/8 blur-3xl" />
      </div>

      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/15 text-sky-300">
              <Globe2 className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-tight text-white">
                  Türkiye İklim & Afet Riski
                </span>
                <span className="hidden rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 sm:inline-block">
                  WorkCase Lab
                </span>
              </div>
              <p className="text-[11px] text-slate-400">iklim.workcaselab.com.tr • Açık Veri Platformu</p>
            </div>
          </div>

          <nav className="hidden items-center gap-6 text-xs font-medium text-slate-300 md:flex">
            <a href="#ozellikler" className="hover:text-sky-300">
              Ne İşe Yarar?
            </a>
            <a href="#katmanlar" className="hover:text-sky-300">
              Risk Katmanları
            </a>
            <a href="#nasil-calisir" className="hover:text-sky-300">
              Nasıl Çalışır?
            </a>
          </nav>

          <div className="flex items-center gap-2">
            {user ? (
              <>
                <span className="hidden max-w-[190px] truncate rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] text-slate-300 sm:inline-block">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={onEnterMap}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-sky-500/20 hover:bg-sky-400"
                >
                  <span>Haritaya Geç</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  title="Çıkış Yap"
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-xs text-slate-300 hover:border-slate-600 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white"
                >
                  Giriş Yap
                </button>
                <button
                  type="button"
                  onClick={() => scrollToAuth('signup')}
                  className="rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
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
        <section className="grid items-start gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Sparkles className="h-3.5 w-3.5" />
              <span>WorkCase Lab Üyelerine Özel Açık Veri Platformu</span>
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Türkiye’nin Canlı Afet, İklim ve Çevre Risk Haritası
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
              Türkiye’nin <strong className="text-white">81 ili</strong> ve haritada seçeceğiniz her
              koordinat için canlı deprem, diri fay hatları, MGM MeteoUYARI alarmları, il baraj
              doluluk oranları ve hava kalitesinin yanı sıra{' '}
              <strong className="text-emerald-300">1, 5, 10, 20 ve 50 yıllık</strong> uzun dönemli
              iklim, taşkın, su stresi ve sismik risk projeksiyonlarını inceleyin; tek tıkla{' '}
              <strong className="text-sky-300">Türkçe PDF Risk Raporu</strong> indirin.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={onEnterMap}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 hover:bg-sky-400"
                >
                  <span>İnteraktif Risk Haritasını Aç</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 hover:bg-sky-400"
                >
                  <Lock className="h-4 w-4" />
                  <span>Giriş Yap ve Haritayı Aç</span>
                </button>
              )}

              <a
                href={WORKCASE_SIGNUP_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-4 py-3 text-sm font-medium text-slate-200 hover:border-sky-500/60 hover:text-white"
              >
                <span>workcaselab.com.tr’ye Kayıt Ol</span>
                <ExternalLink className="h-4 w-4 text-slate-400" />
              </a>
            </div>

            {/* Live Counters Strip */}
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
                <div className="text-xl font-bold text-white">{activeLayerCount}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Aktif Veri Katmanı</div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
                <div className="text-xl font-bold text-rose-300">908</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Diri Fay Segmenti</div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
                <div className="text-xl font-bold text-emerald-300">{airCount}</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Ulusal Hava İstasyonu</div>
              </div>
              <div className="rounded-2xl border border-slate-800/90 bg-slate-900/60 p-3.5">
                <div className="text-xl font-bold text-sky-300">{damCount} İl</div>
                <div className="mt-0.5 text-[11px] text-slate-400">Baraj Doluluk Akışı</div>
              </div>
            </div>
          </div>

          {/* Auth / Access Card */}
          <div
            id="auth-panel"
            ref={authCardRef}
            className="rounded-2xl border border-slate-800 bg-slate-900/85 p-6 shadow-2xl backdrop-blur-xl"
          >
            {authLoading ? (
              <div className="space-y-4 py-6">
                <div className="h-6 w-48 animate-pulse rounded-lg bg-slate-800" />
                <div className="h-10 animate-pulse rounded-xl bg-slate-800" />
                <div className="h-10 animate-pulse rounded-xl bg-slate-800" />
                <div className="h-11 animate-pulse rounded-xl bg-slate-800" />
              </div>
            ) : user ? (
              <div className="space-y-5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Oturumunuz Açık</span>
                    </div>
                    <h2 className="mt-2.5 text-lg font-bold text-white">Hoş geldiniz</h2>
                    <p className="mt-0.5 text-xs text-slate-400">{user.email}</p>
                  </div>
                </div>

                <ul className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>13 aktif afet, iklim, su ve çevre katmanına tam erişim</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>81 il ve koordinat bazlı 7 günlük risk analizi</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>Tıklanan her konum için indirilebilir Türkçe PDF raporu</span>
                  </li>
                </ul>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={onEnterMap}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400"
                  >
                    <span>Haritayı Başlat</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-slate-600 hover:text-white"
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
                    <h2 className="text-base font-bold text-white">WorkCase Lab Hesap Erişimi</h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Haritaya girmek için workcaselab.com.tr üyeliğiniz gereklidir.
                    </p>
                  </div>
                  <Lock className="h-5 w-5 shrink-0 text-sky-400" />
                </div>

                {/* Tabs */}
                <div className="mt-4 grid grid-cols-2 rounded-xl border border-slate-800 bg-slate-950 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthTab('login');
                      setError(null);
                    }}
                    className={`rounded-lg py-2 font-semibold transition ${
                      authTab === 'login'
                        ? 'bg-slate-800 text-sky-300'
                        : 'text-slate-400 hover:text-slate-200'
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
                    className={`rounded-lg py-2 font-semibold transition ${
                      authTab === 'signup'
                        ? 'bg-slate-800 text-sky-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Kayıt Ol
                  </button>
                </div>

                {error && (
                  <div className="mt-3 rounded-xl border border-red-500/40 bg-red-500/15 px-3 py-2.5 text-xs text-red-200">
                    {error}
                  </div>
                )}

                {authTab === 'login' ? (
                  <form onSubmit={handleLoginSubmit} className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-medium text-slate-300">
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
                        className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="login-password"
                          className="block text-xs font-medium text-slate-300"
                        >
                          Parola
                        </label>
                        <a
                          href={WORKCASE_FORGOT_URL}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-sky-400 hover:underline"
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
                        className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-60"
                    >
                      <span>{submitting ? 'Giriş Yapılıyor...' : 'Giriş Yap ve Haritayı Aç'}</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <p className="text-center text-[11px] text-slate-400">
                      Henüz hesabınız yok mu?{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthTab('signup');
                          setError(null);
                        }}
                        className="font-semibold text-sky-400 hover:underline"
                      >
                        workcaselab.com.tr’ye kayıt olun
                      </button>
                    </p>
                  </form>
                ) : (
                  <form onSubmit={handleSignupSubmit} className="mt-4 space-y-3.5">
                    <p className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs leading-relaxed text-slate-300">
                      E-posta adresinizi girin; <strong>workcaselab.com.tr</strong> üzerinden resmi
                      hesap doğrulama bağlantısı adresinize gönderilsin. Kaydı tamamladıktan sonra
                      aynı bilgilerle buraya giriş yapabilirsiniz.
                    </p>

                    {signupSuccess && (
                      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-3 text-xs leading-relaxed text-emerald-200">
                        Doğrulama bağlantısı e-posta adresinize gönderildi. E-postadaki bağlantıdan
                        parolanızı belirledikten sonra <strong>Giriş Yap</strong> sekmesinden
                        haritayı açabilirsiniz.
                      </div>
                    )}

                    <div>
                      <label htmlFor="signup-email" className="block text-xs font-medium text-slate-300">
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
                        className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-sky-500"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60"
                    >
                      <UserPlus className="h-4 w-4" />
                      <span>{submitting ? 'Gönderiliyor...' : 'Doğrulama Bağlantısı Gönder'}</span>
                    </button>

                    <div className="border-t border-slate-800 pt-3 text-center">
                      <a
                        href={WORKCASE_SIGNUP_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:underline"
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
        <section id="ozellikler" className="mt-16 border-t border-slate-800/80 pt-12">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold text-white">Bu Sayfa Ne İşe Yarar?</h2>
            <p className="mt-2 text-sm text-slate-400">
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
                  className="rounded-2xl border border-slate-800/90 bg-slate-900/55 p-5 transition hover:border-slate-700"
                >
                  <div
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${card.accent}`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-sm font-bold text-white">{card.title}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">{card.description}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Active Layers Breakdown */}
        <section id="katmanlar" className="mt-16 border-t border-slate-800/80 pt-12">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white">Platformdaki Veri Katmanları</h2>
              <p className="mt-1.5 text-sm text-slate-400">
                Ulusal kurum verileri ile küresel Copernicus, WRI, EFEHR ve WorldClim modelleri
                birlikte çalışır.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1">
                <ShieldAlert className="h-3.5 w-3.5 text-rose-400" /> Deprem & Fay
              </span>
              <span className="inline-flex items-center gap-1">
                <Droplets className="h-3.5 w-3.5 text-sky-400" /> Su & Taşkın
              </span>
              <span className="inline-flex items-center gap-1">
                <Flame className="h-3.5 w-3.5 text-amber-400" /> Yangın & İklim
              </span>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CATEGORIES.map((cat) => {
              const items = RISK_LAYERS.filter((l) => l.category === cat);
              return (
                <div
                  key={cat}
                  className="rounded-2xl border border-slate-800/90 bg-slate-900/50 p-4"
                >
                  <div className="text-xs font-bold uppercase tracking-wider text-sky-300">
                    {CATEGORY_LABELS[cat]}
                  </div>
                  <ul className="mt-3 space-y-2">
                    {items.map((layer) => (
                      <li
                        key={layer.id}
                        className="rounded-xl border border-slate-800/70 bg-slate-950/60 px-3 py-2"
                      >
                        <div className="text-xs font-semibold text-slate-100">{layer.name}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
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

        {/* How it works + PDF Preview callout */}
        <section id="nasil-calisir" className="mt-16 border-t border-slate-800/80 pt-12">
          <h2 className="text-2xl font-bold text-white">3 Adımda Risk Analizi & PDF Raporu</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
              <div className="text-xs font-bold text-sky-400">ADIM 01</div>
              <h3 className="mt-1.5 text-sm font-bold text-white">WorkCase Lab Hesabıyla Girin</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Mevcut workcaselab.com.tr e-posta ve parolanızla oturum açın veya yukarıdaki kayıt
                sekmesinden ücretsiz doğrulama bağlantısı isteyin.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
              <div className="text-xs font-bold text-emerald-400">ADIM 02</div>
              <h3 className="mt-1.5 text-sm font-bold text-white">İl veya Koordinat Seçin</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Harita üzerinde istediğiniz noktaya tıklayın ya da 81 il arasından arama yapın.
                Seçtiğiniz katman piksel değeri, MGM uyarıları ve baraj doluluğu anında hesaplanır.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-900/55 p-5">
              <div className="text-xs font-bold text-amber-400">ADIM 03</div>
              <h3 className="mt-1.5 text-sm font-bold text-white">PDF Risk Raporunu İndirin</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                Sağ paneldeki <strong>“PDF Risk Raporu İndir”</strong> düğmesine tıklayarak konum
                özetini, 7 günlük skorları, yakın depremleri ve resmi kaynakları PDF olarak kaydedin.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mt-12 border-t border-slate-800/80 bg-slate-950/90 py-8 text-xs text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="font-semibold text-slate-200">
              WorkCase Lab • Türkiye İklim ve Afet Risk Haritası
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Bilgilendirme amaçlı açık veri platformudur. Resmî afet ve tahliye kararlarında AFAD ve
              MGM duyuruları esas alınmalıdır.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href={WORKCASE_HOME_URL}
              target="_blank"
              rel="noreferrer"
              className="text-sky-400 hover:underline"
            >
              workcaselab.com.tr
            </a>
            <a
              href={WORKCASE_SIGNUP_URL}
              target="_blank"
              rel="noreferrer"
              className="text-slate-300 hover:text-white"
            >
              Kayıt Ol
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
