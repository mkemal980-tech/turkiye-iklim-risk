import { FormEvent, KeyboardEvent, useRef, useState } from 'react';
import '@fontsource-variable/ibm-plex-sans/wght.css';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe2,
  Layers,
  LogOut,
  MapPin,
  UserCheck,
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
import { LiveSnapshot } from './LiveSnapshot';

interface LandingPageProps {
  user: WorkcaseUser | null;
  authLoading: boolean;
  liveFeeds: LiveFeedsState;
  liveLoaded: boolean;
  onAuthSuccess: (user: WorkcaseUser) => void;
  onEnterMap: () => void;
  onLogout: () => void;
}

const CATEGORIES: RiskLayerConfig['category'][] = [
  'live',
  'seismic',
  'water',
  'climate',
  'fire',
  'terrain',
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950';

const BTN_SOLID = `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-semibold text-slate-950 transition-colors disabled:cursor-wait disabled:opacity-60 ${FOCUS_RING}`;

const BTN_PRIMARY = `${BTN_SOLID} bg-sky-400 hover:bg-sky-300`;

const BTN_CONFIRM = `${BTN_SOLID} bg-emerald-400 hover:bg-emerald-300`;

const BTN_SECONDARY = `inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 font-medium text-slate-100 transition-colors hover:border-slate-500 ${FOCUS_RING}`;

const INPUT =
  'mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-[15px] text-white placeholder-slate-500 outline-none transition focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30';

function NewTabHint() {
  return <span className="sr-only"> (yeni sekmede açılır)</span>;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}

export function LandingPage({
  user,
  authLoading,
  liveFeeds,
  liveLoaded,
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
  const [signupSentTo, setSignupSentTo] = useState<string | null>(null);

  const authCardRef = useRef<HTMLDivElement | null>(null);
  const loginEmailRef = useRef<HTMLInputElement | null>(null);
  const signupEmailRef = useRef<HTMLInputElement | null>(null);
  const loginTabRef = useRef<HTMLButtonElement | null>(null);
  const signupTabRef = useRef<HTMLButtonElement | null>(null);

  const activeLayerCount = RISK_LAYERS.filter((l) => l.status !== 'pipeline-ready').length;
  const airCount = liveFeeds.airStations.features.length;
  const damCount = liveFeeds.dams.features.length;

  const switchTab = (tab: 'login' | 'signup') => {
    setAuthTab(tab);
    setError(null);
  };

  const scrollToAuth = (tab: 'login' | 'signup') => {
    switchTab(tab);
    authCardRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'center',
    });
    window.setTimeout(() => {
      const target = tab === 'login' ? loginEmailRef.current : signupEmailRef.current;
      target?.focus({ preventScroll: true });
    }, 300);
  };

  const handleTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = authTab === 'login' ? 'signup' : 'login';
    switchTab(next);
    (next === 'login' ? loginTabRef : signupTabRef).current?.focus();
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('E-posta adresinizi ve parolanızı yazın.');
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
    setSignupSentTo(null);
    if (!signupEmail.trim()) {
      setError('Geçerli bir e-posta adresi yazın.');
      return;
    }
    setSubmitting(true);
    const res = await requestWorkcaseSignup(signupEmail);
    setSubmitting(false);
    if (!res.ok) {
      setError(res.error ?? 'Doğrulama bağlantısı gönderilemedi. Biraz sonra tekrar deneyin.');
      return;
    }
    setSignupSentTo(signupEmail.trim());
  };

  const features = [
    {
      icon: Activity,
      tint: 'text-sky-300',
      title: 'Canlı afet ve meteoroloji takibi',
      body: `AFAD, Kandilli (KOERİ) ve EMSC'nin son depremleri, MGM'nin il bazında sarı, turuncu ve kırmızı hava uyarıları, ${
        airCount > 0 ? airCount : '300’den fazla'
      } ÇŞİDB hava kalitesi istasyonu ve ${damCount > 0 ? damCount : '60’tan fazla'} ilin baraj doluluğu aynı haritada.`,
    },
    {
      icon: Layers,
      tint: 'text-emerald-300',
      title: `${activeLayerCount} bilimsel risk ve iklim katmanı`,
      body: 'ESHM20 deprem tehlikesi (PGA), 908 diri fay parçası, WRI Aqueduct 4.0 su stresi, 100 yıllık taşkın derinliği, CMIP6 ile 2050 ısınma projeksiyonu, Copernicus EFFIS yangın tehlikesi ve zemin çökmesi.',
    },
    {
      icon: MapPin,
      tint: 'text-amber-300',
      title: 'Şirketinize göre risk ve fırsat (1–50 yıl)',
      body: 'Sektörünüzü, binanın yapım dönemini ve su ya da soğutma bağımlılığınızı girin. Tesisinize özel risk, kıyıdaki tesisler için deniz seviyesi yükselmesi, yıllık beklenen kayıp (EAL) ve olası azami kayıp (PML) aralığı ile TSRS S2 kapsamındaki fırsatlar hesaplanır.',
    },
    {
      icon: FileText,
      tint: 'text-rose-300',
      title: 'TSRS S2 risk ve fırsat raporu (PDF)',
      body: 'Seçtiğiniz konum ve şirket profili için 1–50 yıllık risk matrisi, EAL/PML analizi, iklim fırsatları ve mühendislik uyum önlemlerini içeren Türkçe PDF raporu.',
    },
  ];

  return (
    <div className="relative min-h-screen bg-slate-950 font-landing text-slate-100 antialiased">
      <a
        href="#icerik"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-slate-950"
      >
        İçeriğe geç
      </a>

      {/* Hafif arka plan ışığı */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[36rem] overflow-hidden"
        aria-hidden="true"
      >
        <div className="absolute -top-48 left-1/4 h-[28rem] w-[28rem] rounded-full bg-sky-500/10 blur-3xl" />
      </div>

      {/* Üst menü */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#icerik" className={`flex min-w-0 items-center gap-3 rounded-lg ${FOCUS_RING}`}>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-500/40 bg-sky-500/15 text-sky-300">
              <Globe2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-[15px] font-semibold leading-tight tracking-tight text-white">
                Türkiye İklim ve Afet Riski
              </span>
              <span className="block text-xs leading-tight text-slate-400">WorkCase Lab</span>
            </span>
          </a>

          <nav
            aria-label="Sayfa bölümleri"
            className="hidden items-center gap-6 text-sm text-slate-300 lg:flex"
          >
            <a href="#canli-durum" className={`rounded hover:text-white ${FOCUS_RING}`}>
              Canlı durum
            </a>
            <a href="#ozellikler" className={`rounded hover:text-white ${FOCUS_RING}`}>
              Ne işe yarar?
            </a>
            <a href="#katmanlar" className={`rounded hover:text-white ${FOCUS_RING}`}>
              Veri katmanları
            </a>
            <a href="#nasil-calisir" className={`rounded hover:text-white ${FOCUS_RING}`}>
              Nasıl çalışır?
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            {user ? (
              <>
                <span className="hidden max-w-[200px] truncate text-sm text-slate-400 xl:inline">
                  {user.email}
                </span>
                <button
                  type="button"
                  onClick={onEnterMap}
                  className={`${BTN_PRIMARY} px-3.5 py-2 text-sm`}
                >
                  Haritayı aç
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  aria-label="Oturumu kapat"
                  title="Oturumu kapat"
                  className={`${BTN_SECONDARY} px-2.5 py-2`}
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => scrollToAuth('signup')}
                  className={`${BTN_SECONDARY} px-3.5 py-2 text-sm max-sm:hidden`}
                >
                  Kayıt ol
                </button>
                <button
                  type="button"
                  onClick={() => scrollToAuth('login')}
                  className={`${BTN_PRIMARY} px-3.5 py-2 text-sm`}
                >
                  Giriş yap
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      <main
        id="icerik"
        tabIndex={-1}
        className="relative mx-auto max-w-6xl px-4 pb-16 pt-10 outline-none sm:px-6 lg:pt-16"
      >
        {/* Giriş bölümü */}
        <section
          aria-labelledby="sayfa-basligi"
          className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:gap-14"
        >
          <div className="lg:pt-4">
            <h1
              id="sayfa-basligi"
              className="max-w-[18ch] text-[2.1rem] font-semibold leading-[1.08] tracking-tight text-white sm:text-5xl lg:text-[3.4rem]"
            >
              Türkiye’nin canlı afet, iklim ve çevre risk haritası
            </h1>

            <p className="mt-6 max-w-[60ch] text-base leading-relaxed text-slate-300 sm:text-lg">
              81 ilde ya da haritada seçtiğiniz herhangi bir noktada canlı depremleri, diri fayları,
              MGM uyarılarını, baraj doluluğunu ve hava kalitesini görün. Aynı nokta için 1, 5, 10,
              20 ve 50 yıllık iklim, taşkın, su stresi ve deprem risklerini inceleyin, sonucu Türkçe
              PDF raporu olarak indirin.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={onEnterMap}
                  className={`${BTN_PRIMARY} px-5 py-3 text-[15px]`}
                >
                  Haritayı aç
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToAuth('login')}
                    className={`${BTN_PRIMARY} px-5 py-3 text-[15px] lg:hidden`}
                  >
                    Giriş yap ve haritayı aç
                  </button>
                  <a href="#canli-durum" className={`${BTN_SECONDARY} px-5 py-3 text-[15px]`}>
                    Canlı durumu gör
                  </a>
                </>
              )}
            </div>

            <p className="mt-8 max-w-[60ch] text-sm leading-relaxed text-slate-400">
              AFAD, Kandilli (KOERİ), EMSC, MGM, ÇŞİDB, Copernicus, WRI, EFEHR ve NASA’nın herkese
              açık verileriyle çalışır. Her katmanın kaynağı ve lisansı{' '}
              <a
                href="#katmanlar"
                className={`rounded text-sky-300 underline decoration-sky-300/50 underline-offset-2 hover:decoration-sky-300 ${FOCUS_RING}`}
              >
                aşağıda listelenir
              </a>
              .
            </p>
          </div>

          {/* Hesap kartı */}
          <div
            id="hesap"
            ref={authCardRef}
            className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 shadow-2xl shadow-black/40 backdrop-blur-xl sm:p-7"
          >
            {authLoading ? (
              <div
                className="space-y-4 py-4"
                aria-busy="true"
                aria-label="Oturum bilgisi yükleniyor"
              >
                <div className="h-6 w-48 animate-pulse rounded-lg bg-slate-800 motion-reduce:animate-none" />
                <div className="h-10 animate-pulse rounded-lg bg-slate-800 motion-reduce:animate-none" />
                <div className="h-10 animate-pulse rounded-lg bg-slate-800 motion-reduce:animate-none" />
                <div className="h-11 animate-pulse rounded-lg bg-slate-800 motion-reduce:animate-none" />
              </div>
            ) : user ? (
              <div className="space-y-5">
                <div>
                  <p className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-200">
                    <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Oturumunuz açık
                  </p>
                  <h2 className="mt-3 text-xl font-semibold text-white">Hoş geldiniz</h2>
                  <p className="mt-0.5 break-all text-sm text-slate-400">{user.email}</p>
                </div>

                <ul className="space-y-2.5 text-sm text-slate-300">
                  <li className="flex gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>{activeLayerCount} afet, iklim, su ve çevre katmanının tamamı</span>
                  </li>
                  <li className="flex gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>81 il ve her koordinat için 7 günlük risk analizi</span>
                  </li>
                  <li className="flex gap-2.5">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400"
                      aria-hidden="true"
                    />
                    <span>Seçtiğiniz her konum için Türkçe PDF raporu</span>
                  </li>
                </ul>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={onEnterMap}
                    className={`${BTN_PRIMARY} w-full px-4 py-3 text-[15px]`}
                  >
                    Haritayı aç
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className={`${BTN_SECONDARY} w-full px-4 py-2.5 text-sm`}
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Oturumu kapat
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <h2 className="text-xl font-semibold text-white">WorkCase Lab hesabınızla girin</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                  Harita workcaselab.com.tr üyelerine açıktır; oradaki e-posta ve parolanızı
                  kullanın.
                </p>

                <div
                  role="tablist"
                  aria-label="Hesap işlemi"
                  className="mt-5 grid grid-cols-2 rounded-lg border border-slate-800 bg-slate-950 p-1 text-sm"
                >
                  <button
                    ref={loginTabRef}
                    type="button"
                    role="tab"
                    id="sekme-giris"
                    aria-selected={authTab === 'login'}
                    aria-controls="panel-giris"
                    tabIndex={authTab === 'login' ? 0 : -1}
                    onClick={() => switchTab('login')}
                    onKeyDown={handleTabKeyDown}
                    className={`rounded-md py-2 font-medium transition-colors ${FOCUS_RING} ${
                      authTab === 'login'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Giriş yap
                  </button>
                  <button
                    ref={signupTabRef}
                    type="button"
                    role="tab"
                    id="sekme-kayit"
                    aria-selected={authTab === 'signup'}
                    aria-controls="panel-kayit"
                    tabIndex={authTab === 'signup' ? 0 : -1}
                    onClick={() => switchTab('signup')}
                    onKeyDown={handleTabKeyDown}
                    className={`rounded-md py-2 font-medium transition-colors ${FOCUS_RING} ${
                      authTab === 'signup'
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Kayıt ol
                  </button>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-100"
                  >
                    {error}
                  </div>
                )}

                {authTab === 'login' ? (
                  <div id="panel-giris" role="tabpanel" aria-labelledby="sekme-giris">
                    <form onSubmit={handleLoginSubmit} className="mt-5 space-y-4" noValidate>
                      <div>
                        <label
                          htmlFor="giris-eposta"
                          className="block text-sm font-medium text-slate-200"
                        >
                          E-posta adresi
                        </label>
                        <input
                          ref={loginEmailRef}
                          id="giris-eposta"
                          type="email"
                          inputMode="email"
                          autoComplete="username"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="ornek@kurum.com"
                          className={INPUT}
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-3">
                          <label
                            htmlFor="giris-parola"
                            className="block text-sm font-medium text-slate-200"
                          >
                            Parola
                          </label>
                          <a
                            href={WORKCASE_FORGOT_URL}
                            target="_blank"
                            rel="noreferrer"
                            className={`rounded text-sm text-sky-300 underline-offset-2 hover:underline ${FOCUS_RING}`}
                          >
                            Parolamı unuttum
                            <NewTabHint />
                          </a>
                        </div>
                        <input
                          id="giris-parola"
                          type="password"
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className={INPUT}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className={`${BTN_PRIMARY} w-full px-4 py-3 text-[15px]`}
                      >
                        {submitting ? 'Giriş yapılıyor…' : 'Giriş yap ve haritayı aç'}
                      </button>

                      <p className="text-center text-sm text-slate-400">
                        Hesabınız yok mu?{' '}
                        <button
                          type="button"
                          onClick={() => switchTab('signup')}
                          className={`rounded font-medium text-sky-300 underline-offset-2 hover:underline ${FOCUS_RING}`}
                        >
                          Kayıt olun
                        </button>
                      </p>
                    </form>
                  </div>
                ) : (
                  <div id="panel-kayit" role="tabpanel" aria-labelledby="sekme-kayit">
                    <form onSubmit={handleSignupSubmit} className="mt-5 space-y-4" noValidate>
                      <p className="text-sm leading-relaxed text-slate-300">
                        E-posta adresinizi yazın; workcaselab.com.tr hesap doğrulama bağlantısı bu
                        adrese gönderilsin. Kaydı tamamladıktan sonra aynı bilgilerle buradan giriş
                        yaparsınız.
                      </p>

                      {signupSentTo && (
                        <div
                          role="status"
                          className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm leading-relaxed text-emerald-100"
                        >
                          Doğrulama bağlantısı {signupSentTo} adresine gönderildi. E-postadaki
                          bağlantıdan parolanızı belirleyin, ardından Giriş yap sekmesinden haritayı
                          açın.
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="kayit-eposta"
                          className="block text-sm font-medium text-slate-200"
                        >
                          E-posta adresi
                        </label>
                        <input
                          ref={signupEmailRef}
                          id="kayit-eposta"
                          type="email"
                          inputMode="email"
                          autoComplete="email"
                          required
                          value={signupEmail}
                          onChange={(e) => setSignupEmail(e.target.value)}
                          placeholder="ornek@kurum.com"
                          className={INPUT}
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={submitting}
                        className={`${BTN_CONFIRM} w-full px-4 py-3 text-[15px]`}
                      >
                        {submitting ? 'Gönderiliyor…' : 'Doğrulama bağlantısı gönder'}
                      </button>

                      <p className="text-center text-sm">
                        <a
                          href={WORKCASE_SIGNUP_URL}
                          target="_blank"
                          rel="noreferrer"
                          className={`inline-flex items-center gap-1.5 rounded font-medium text-sky-300 underline-offset-2 hover:underline ${FOCUS_RING}`}
                        >
                          Kayıt sayfasını workcaselab.com.tr’de açın
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <NewTabHint />
                        </a>
                      </p>
                    </form>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Canlı durum */}
        <section
          id="canli-durum"
          aria-labelledby="canli-baslik"
          className="mt-20 scroll-mt-24 sm:mt-24"
        >
          <h2
            id="canli-baslik"
            className="text-2xl font-semibold tracking-tight text-white sm:text-[1.85rem]"
          >
            Şu an Türkiye’de
          </h2>
          <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-slate-400">
            Son yedi günün depremleri ve yürürlükteki MGM hava uyarıları. Giriş yaptığınızda aynı
            veriler {activeLayerCount} risk katmanıyla birlikte etkileşimli haritada açılır.
          </p>
          <LiveSnapshot liveFeeds={liveFeeds} liveLoaded={liveLoaded} />
        </section>

        {/* Ne işe yarar */}
        <section id="ozellikler" aria-labelledby="ozellik-baslik" className="mt-20 sm:mt-24">
          <h2
            id="ozellik-baslik"
            className="text-2xl font-semibold tracking-tight text-white sm:text-[1.85rem]"
          >
            Platform ne işe yarar?
          </h2>
          <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-slate-400">
            Kurumlar, belediyeler, araştırmacılar ve bireysel kullanıcılar için Türkiye’deki afet
            tehlikelerini, canlı hava ve su göstergelerini ve uzun vadeli iklim risklerini tek yerde
            toplar.
          </p>

          <div className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {features.map(({ icon: Icon, tint, title, body }) => (
              <div key={title} className="flex gap-4 border-t border-slate-800 pt-6">
                <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${tint}`} aria-hidden="true" />
                <div>
                  <h3 className="text-[17px] font-semibold text-white">{title}</h3>
                  <p className="mt-2 max-w-[58ch] text-[15px] leading-relaxed text-slate-400">
                    {body}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Veri katmanları */}
        <section id="katmanlar" aria-labelledby="katman-baslik" className="mt-20 sm:mt-24">
          <h2
            id="katman-baslik"
            className="text-2xl font-semibold tracking-tight text-white sm:text-[1.85rem]"
          >
            Veri katmanları ve kaynakları
          </h2>
          <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-slate-400">
            {activeLayerCount} katman, ulusal kurumların verilerini Copernicus, WRI, EFEHR ve
            WorldClim gibi küresel modellerle bir araya getirir. Her katmanın kaynağı ve lisansı:
          </p>

          <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-2">
            {CATEGORIES.map((cat) => {
              const items = RISK_LAYERS.filter((l) => l.category === cat);
              if (items.length === 0) return null;
              return (
                <div key={cat}>
                  <h3 className="text-[15px] font-semibold text-sky-200">{CATEGORY_LABELS[cat]}</h3>
                  <ul className="mt-3 divide-y divide-slate-800 border-y border-slate-800">
                    {items.map((layer) => (
                      <li key={layer.id} className="py-3">
                        <p className="text-[15px] font-medium text-slate-100">{layer.name}</p>
                        <p className="mt-1 text-sm leading-relaxed text-slate-400">
                          Kaynak: {layer.sourceName}. Lisans: {layer.license}.
                        </p>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </section>

        {/* Nasıl çalışır */}
        <section id="nasil-calisir" aria-labelledby="adim-baslik" className="mt-20 sm:mt-24">
          <h2
            id="adim-baslik"
            className="text-2xl font-semibold tracking-tight text-white sm:text-[1.85rem]"
          >
            Üç adımda risk raporu
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
            <li className="flex gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-400/50 text-sm font-semibold text-sky-200">
                1
              </span>
              <div>
                <h3 className="text-[17px] font-semibold text-white">
                  WorkCase Lab hesabınızla girin
                </h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-400">
                  workcaselab.com.tr e-posta ve parolanızla oturum açın. Hesabınız yoksa Kayıt ol
                  sekmesinden doğrulama bağlantısı isteyin.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-400/50 text-sm font-semibold text-sky-200">
                2
              </span>
              <div>
                <h3 className="text-[17px] font-semibold text-white">Bir il ya da nokta seçin</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-400">
                  81 il arasında arayın, koordinat yazın ya da haritada bir yere tıklayın.
                  Seçtiğiniz katmanın değeri, MGM uyarıları ve baraj doluluğu hemen görünür.
                </p>
              </div>
            </li>
            <li className="flex gap-4">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-sky-400/50 text-sm font-semibold text-sky-200">
                3
              </span>
              <div>
                <h3 className="text-[17px] font-semibold text-white">PDF raporunu indirin</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-slate-400">
                  Sağ paneldeki “PDF Risk Raporu İndir” düğmesiyle konum özetini, 7 günlük skorları,
                  yakındaki depremleri ve resmî kaynakları kaydedin.
                </p>
              </div>
            </li>
          </ol>
        </section>
      </main>

      {/* Alt bilgi */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-10 text-sm text-slate-400">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:px-6 md:flex-row md:items-start">
          <div className="max-w-[64ch]">
            <p className="font-medium text-slate-200">Türkiye İklim ve Afet Risk Haritası</p>
            <p className="mt-1.5 leading-relaxed">
              WorkCase Lab’in hazırladığı, bilgilendirme amaçlı açık veri platformu. Resmî erken
              uyarı sistemi değildir; afet ve tahliye kararlarında AFAD ve MGM duyurularını esas
              alın.
            </p>
          </div>
          <nav aria-label="Alt bağlantılar" className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <a
              href="#katmanlar"
              className={`rounded text-slate-300 hover:text-white ${FOCUS_RING}`}
            >
              Veri kaynakları
            </a>
            <a
              href={WORKCASE_SIGNUP_URL}
              target="_blank"
              rel="noreferrer"
              className={`rounded text-slate-300 hover:text-white ${FOCUS_RING}`}
            >
              Hesap oluştur
              <NewTabHint />
            </a>
            <a
              href={WORKCASE_HOME_URL}
              target="_blank"
              rel="noreferrer"
              className={`inline-flex items-center gap-1.5 rounded text-sky-300 hover:underline ${FOCUS_RING}`}
            >
              workcaselab.com.tr
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              <NewTabHint />
            </a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
