import {
  FormEvent,
  KeyboardEvent,
  ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  Activity,
  ArrowRight,
  ArrowUp,
  Building2,
  Check,
  Droplets,
  ExternalLink,
  FileText,
  Flame,
  LogOut,
  Menu,
  Thermometer,
  TriangleAlert,
  Waypoints,
  X,
} from "lucide-react";
import { CATEGORY_LABELS, RISK_LAYERS } from "../data/layers";
import {
  loginWithWorkcase,
  requestWorkcaseSignup,
  WORKCASE_FORGOT_URL,
  WORKCASE_HOME_URL,
  WORKCASE_SIGNUP_URL,
  WorkcaseUser,
} from "../lib/workcaseAuth";
import { LiveFeedsState, RiskLayerConfig } from "../types/risk";
import { LiveSnapshot } from "./LiveSnapshot";

interface LandingPageProps {
  user: WorkcaseUser | null;
  authLoading: boolean;
  liveFeeds: LiveFeedsState;
  liveLoaded: boolean;
  onAuthSuccess: (user: WorkcaseUser) => void;
  onEnterMap: () => void;
  onLogout: () => void;
}

type Category = RiskLayerConfig["category"];

const CATEGORIES: Category[] = [
  "live",
  "seismic",
  "water",
  "climate",
  "fire",
  "terrain",
];

const SOURCES = [
  "AFAD",
  "Kandilli (KOERİ)",
  "EMSC",
  "MGM",
  "ÇŞİDB",
  "DSİ",
  "MTA",
  "Copernicus",
  "NASA",
  "WRI Aqueduct",
  "EFEHR",
  "WorldClim",
];

const NAV_LINKS = [
  { href: "#canli-durum", label: "Canlı durum" },
  { href: "#ozellikler", label: "Özellikler" },
  { href: "#katmanlar", label: "Veri katmanları" },
  { href: "#nasil-calisir", label: "Nasıl çalışır" },
];

const REPORT_CONTENTS = [
  "Konum özeti ve seçili katmanların değerleri",
  "7 günlük risk skorları",
  "Yakındaki depremler ve MGM uyarıları",
  "Şirket profilinize göre 1–50 yıllık risk matrisi",
  "Yıllık beklenen kayıp (EAL) ve olası azami kayıp (PML)",
  "TSRS S2 kapsamında fırsatlar ve uyum önlemleri",
  "Her verinin resmî kaynağı ve lisansı",
];

// Rigore odak halkası: açık zeminde orta mavi, lacivert zeminde açık mavi
const FOCUS_LIGHT =
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-rg-mid";
const FOCUS_DARK =
  "focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-rg-pale";

const PILL_BASE = `inline-flex items-center justify-center gap-2.5 whitespace-nowrap rounded-full font-medium transition-[background-color,border-color,color,box-shadow] duration-200 motion-reduce:transition-none disabled:cursor-wait disabled:opacity-60`;
// Lacivert zeminde ana düğme: açık mavi dolgu, koyu yazı
const PILL_PRIMARY = `${PILL_BASE} bg-rg-pale text-rg-ink hover:bg-rg-line hover:shadow-[0_8px_24px_-12px_rgba(192,209,246,0.8)] ${FOCUS_DARK}`;
const PILL_OUTLINE_DARK = `${PILL_BASE} border border-white/28 text-white hover:border-white/50 hover:bg-white/6 ${FOCUS_DARK}`;
const PILL_GHOST_DARK = `${PILL_BASE} text-white hover:bg-white/8 ${FOCUS_DARK}`;

const INPUT =
  "mt-1.5 block w-full min-h-[46px] rounded-[14px] border border-white/22 bg-rg-night/55 px-3.5 py-2.5 text-[15px] text-white placeholder:text-rg-text-4 focus-visible:border-transparent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rg-pale";

function NewTabHint() {
  return <span className="sr-only"> (yeni sekmede açılır)</span>;
}

function prefersReducedMotion(): boolean {
  return (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

function SectionBadge({ children }: { children: ReactNode }) {
  return (
    <p className="m-0 self-start rounded-full bg-rg-tint px-4 py-1.5 text-sm font-medium text-rg-navy">
      {children}
    </p>
  );
}

interface FeatureCard {
  icon: typeof Activity;
  title: string;
  body: string;
  wide?: boolean;
  highlight?: boolean;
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [authTab, setAuthTab] = useState<"login" | "signup">("login");
  const [layerTab, setLayerTab] = useState<Category | "all">("all");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signupSentTo, setSignupSentTo] = useState<string | null>(null);

  const authSectionRef = useRef<HTMLElement | null>(null);
  const loginEmailRef = useRef<HTMLInputElement | null>(null);
  const signupEmailRef = useRef<HTMLInputElement | null>(null);
  const loginTabRef = useRef<HTMLButtonElement | null>(null);
  const signupTabRef = useRef<HTMLButtonElement | null>(null);
  const layerTabRefs = useRef<
    Partial<Record<Category | "all", HTMLButtonElement | null>>
  >({});
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);

  const activeLayerCount = RISK_LAYERS.filter(
    (l) => l.status !== "pipeline-ready",
  ).length;
  const airCount = liveFeeds.airStations.features.length;
  const damCount = liveFeeds.dams.features.length;
  const year = new Date().getFullYear();

  // Menü açıkken Escape ile kapanır, odak menü düğmesine döner
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const switchTab = (tab: "login" | "signup") => {
    setAuthTab(tab);
    setError(null);
  };

  const scrollToAuth = (tab: "login" | "signup") => {
    setMenuOpen(false);
    switchTab(tab);
    authSectionRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
    window.setTimeout(() => {
      const target =
        tab === "login" ? loginEmailRef.current : signupEmailRef.current;
      target?.focus({ preventScroll: true });
    }, 450);
  };

  const openMapOrLogin = () => {
    if (user) onEnterMap();
    else scrollToAuth("login");
  };

  const handleAuthTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const next = authTab === "login" ? "signup" : "login";
    switchTab(next);
    (next === "login" ? loginTabRef : signupTabRef).current?.focus();
  };

  const layerTabs: Array<Category | "all"> = [
    "all",
    ...CATEGORIES.filter((c) => RISK_LAYERS.some((l) => l.category === c)),
  ];

  const handleLayerTabKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = layerTabs.indexOf(layerTab);
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % layerTabs.length;
    else if (e.key === "ArrowLeft")
      next = (index - 1 + layerTabs.length) % layerTabs.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = layerTabs.length - 1;
    else return;
    e.preventDefault();
    const tab = layerTabs[next];
    setLayerTab(tab);
    layerTabRefs.current[tab]?.focus();
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("E-posta adresinizi ve parolanızı yazın.");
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
      setError("Geçerli bir e-posta adresi yazın.");
      return;
    }
    setSubmitting(true);
    const res = await requestWorkcaseSignup(signupEmail);
    setSubmitting(false);
    if (!res.ok) {
      setError(
        res.error ??
          "Doğrulama bağlantısı gönderilemedi. Biraz sonra tekrar deneyin.",
      );
      return;
    }
    setSignupSentTo(signupEmail.trim());
  };

  const features: FeatureCard[] = [
    {
      icon: Activity,
      title: "Canlı depremler",
      body: "AFAD, Kandilli ve EMSC’nin son depremleri büyüklüğüyle haritada; son 24 saat ayrı işaretlenir.",
    },
    {
      icon: TriangleAlert,
      title: "MGM hava uyarıları",
      body: "81 ilin sarı, turuncu ve kırmızı uyarıları il sınırlarıyla ve geçerlilik süresiyle.",
    },
    {
      icon: Waypoints,
      title: "Diri faylar ve deprem tehlikesi",
      body: "908 diri fay parçası ve ESHM20 yer ivmesi (PGA) haritası aynı katmanda.",
    },
    {
      icon: FileText,
      title: "TSRS S2 risk ve fırsat raporu",
      body: "Seçtiğiniz konum ve şirket profili için 1–50 yıllık risk matrisi, EAL/PML analizi, iklim fırsatları ve uyum önlemleri tek Türkçe PDF’te.",
      wide: true,
      highlight: true,
    },
    {
      icon: Droplets,
      title: "Su stresi, taşkın ve barajlar",
      body: `WRI Aqueduct 4.0 su stresi, 100 yıllık taşkın derinliği ve ${
        damCount > 0 ? `${damCount} barajın` : "büyükşehir barajlarının"
      } doluluk oranı.`,
    },
    {
      icon: Building2,
      title: "Tesisinize göre 1–50 yıllık risk",
      body: "Sektörünüzü, binanın yapım dönemini, su ve soğutma bağımlılığınızı girin; kıyıdaki tesisler için deniz seviyesi yükselmesi de hesaba katılır.",
      wide: true,
    },
    {
      icon: Thermometer,
      title: "2050 sıcaklık projeksiyonu",
      body: "CMIP6 SSP5-8.5 senaryosuyla Türkiye genelinde beklenen ısınma.",
    },
    {
      icon: Flame,
      title: "Yangın ve hava kalitesi",
      body: `Copernicus EFFIS yangın tehlikesi, VIIRS ısı noktaları ve ${
        airCount > 0
          ? `${airCount} ÇŞİDB istasyonunun`
          : "ÇŞİDB istasyonlarının"
      } ölçümleri.`,
    },
  ];

  const shownLayers =
    layerTab === "all"
      ? RISK_LAYERS
      : RISK_LAYERS.filter((l) => l.category === layerTab);

  return (
    <div className="relative min-h-screen bg-rg-page font-sans text-base leading-[1.55] text-rg-ink antialiased">
      <a
        href="#icerik"
        className="absolute -top-20 left-4 z-50 rounded-full bg-white px-4 py-2.5 font-medium text-rg-navy focus:top-4"
      >
        İçeriğe geç
      </a>

      {/* ───────────── Üst menü (kahraman alanının üstünde) ───────────── */}
      <div className="absolute inset-x-0 top-6 z-40">
        <div className="mx-auto w-[min(1200px,calc(100%-2rem))]">
          <header
            className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-0 border border-white/14 py-2.5 pr-3 pl-5 backdrop-blur-[14px] lg:pl-[22px] ${
              menuOpen
                ? "rounded-3xl bg-rg-night/92"
                : "rounded-[33px] bg-white/6"
            }`}
          >
            <a
              href="#icerik"
              className={`inline-flex min-h-11 items-center gap-2 rounded-full text-white ${FOCUS_DARK}`}
              aria-label="Türkiye İklim ve Afet Riski, sayfanın başı"
            >
              <span className="text-xl font-semibold tracking-[-0.02em]">
                İklim Riski
              </span>
              <span className="font-mono text-xs text-rg-pale">TR</span>
            </a>

            <nav aria-label="Sayfa bölümleri" className="hidden lg:block">
              <ul className="m-0 flex list-none gap-0.5 p-0">
                {NAV_LINKS.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      className={`inline-flex min-h-11 items-center rounded-full px-3.5 text-[15px] font-medium text-rg-line transition-colors hover:bg-white/8 hover:text-white ${FOCUS_DARK}`}
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="ml-auto flex items-center gap-2 lg:ml-0">
              {user ? (
                <>
                  <span className="hidden max-w-[220px] truncate px-2 text-sm text-rg-muted xl:inline">
                    {user.email}
                  </span>
                  <button
                    type="button"
                    onClick={onEnterMap}
                    className={`${PILL_PRIMARY} min-h-11 px-5 text-[15px]`}
                  >
                    Haritayı aç
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    aria-label="Oturumu kapat"
                    title="Oturumu kapat"
                    className={`${PILL_GHOST_DARK} h-11 w-11 max-lg:hidden`}
                  >
                    <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => scrollToAuth("signup")}
                    className={`${PILL_GHOST_DARK} min-h-11 px-[18px] text-[15px] max-lg:hidden`}
                  >
                    Hesap oluştur
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToAuth("login")}
                    className={`${PILL_PRIMARY} min-h-11 px-5 text-[15px]`}
                  >
                    Giriş yap
                  </button>
                </>
              )}
              <button
                ref={menuButtonRef}
                type="button"
                aria-expanded={menuOpen}
                aria-controls="site-menu"
                onClick={() => setMenuOpen((o) => !o)}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/18 bg-white/6 text-white transition-colors hover:bg-white/12 lg:hidden ${FOCUS_DARK}`}
              >
                <span className="sr-only">Menü</span>
                {menuOpen ? (
                  <X className="h-[22px] w-[22px]" aria-hidden="true" />
                ) : (
                  <Menu className="h-[22px] w-[22px]" aria-hidden="true" />
                )}
              </button>
            </div>

            {menuOpen && (
              <nav
                id="site-menu"
                aria-label="Sayfa bölümleri"
                className="basis-full border-t border-white/12 pt-2.5 pb-2 lg:hidden"
              >
                <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
                  {NAV_LINKS.map((l) => (
                    <li key={l.href}>
                      <a
                        href={l.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex min-h-11 items-center rounded-xl px-3 text-[17px] font-medium text-rg-line hover:bg-white/8 hover:text-white ${FOCUS_DARK}`}
                      >
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
                <div className="mt-2.5 grid gap-1.5 border-t border-white/12 pt-3">
                  {user ? (
                    <button
                      type="button"
                      onClick={onLogout}
                      className={`${PILL_GHOST_DARK} min-h-11 justify-start rounded-xl px-3 text-[15px]`}
                    >
                      <LogOut
                        className="h-[18px] w-[18px]"
                        aria-hidden="true"
                      />
                      Oturumu kapat
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => scrollToAuth("signup")}
                      className={`${PILL_GHOST_DARK} min-h-11 justify-start rounded-xl px-3 text-[15px]`}
                    >
                      Hesap oluştur
                    </button>
                  )}
                </div>
              </nav>
            )}
          </header>
        </div>
      </div>

      <main id="icerik" tabIndex={-1} className="outline-none">
        {/* ───────────── Kahraman alanı ───────────── */}
        <section
          className="rg-hero relative overflow-hidden text-white"
          aria-labelledby="sayfa-basligi"
        >
          <div className="mx-auto flex w-[min(1200px,calc(100%-2rem))] flex-col gap-14 pt-[146px] pb-14 lg:gap-20 lg:pt-[170px] lg:pb-[72px]">
            <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14">
              <div className="flex min-w-0 flex-col gap-7 lg:pt-6">
                <p className="m-0 self-start rounded-full border border-rg-pale/35 bg-rg-pale/10 px-4 py-1.5 text-sm font-medium text-rg-pale">
                  Açık veriyle afet ve iklim risk haritası
                </p>
                <h1
                  id="sayfa-basligi"
                  className="m-0 text-[clamp(2.6rem,5vw,4.5rem)] leading-[1.04] font-medium tracking-[-0.035em]"
                >
                  <span className="block">Bugünün tehlikesi,</span>
                  <span className="block">yarının riski,</span>
                  <span className="block">tek haritada.</span>
                </h1>
                <p className="m-0 max-w-[54ch] text-lg leading-relaxed text-rg-muted">
                  81 ilde ya da seçtiğiniz bir noktada canlı depremleri, MGM
                  uyarılarını, diri fayları, baraj doluluğunu ve hava kalitesini
                  görün. Aynı nokta için 1 ile 50 yıl arası iklim, taşkın, su
                  stresi ve deprem riskini inceleyin; sonucu Türkçe PDF raporu
                  olarak indirin.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={openMapOrLogin}
                    className={`${PILL_PRIMARY} min-h-[52px] px-[26px] text-base`}
                  >
                    Haritayı açın
                    <ArrowRight
                      className="h-[18px] w-[18px]"
                      aria-hidden="true"
                    />
                  </button>
                  <a
                    href="#katmanlar"
                    className={`${PILL_OUTLINE_DARK} min-h-[52px] px-[26px] text-base`}
                  >
                    Veri katmanlarını inceleyin
                  </a>
                </div>
              </div>

              <section
                id="canli-durum"
                aria-labelledby="canli-baslik"
                className="min-w-0"
              >
                <LiveSnapshot liveFeeds={liveFeeds} liveLoaded={liveLoaded} />
              </section>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/12 pt-7">
              <p
                id="kaynak-baslik"
                className="m-0 shrink-0 text-sm text-rg-muted"
              >
                Verinin geldiği kurumlar
              </p>
              <ul
                aria-labelledby="kaynak-baslik"
                className="m-0 flex list-none flex-wrap gap-2 p-0"
              >
                {SOURCES.map((s) => (
                  <li
                    key={s}
                    className="rounded-full border border-white/18 px-3.5 py-1.5 text-sm whitespace-nowrap text-rg-line"
                  >
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ───────────── Özellikler ───────────── */}
        <section
          id="ozellikler"
          aria-labelledby="ozellik-baslik"
          className="pt-[72px] pb-6 lg:pt-24 lg:pb-8"
        >
          <div className="mx-auto w-[min(1200px,calc(100%-2rem))]">
            <div className="mx-auto mb-12 flex max-w-[680px] flex-col items-center gap-4 text-center lg:mb-16">
              <span className="inline-flex items-center rounded-lg border border-rg-line bg-white px-3 py-1 text-sm text-rg-blue">
                Ne işe yarar
              </span>
              <h2
                id="ozellik-baslik"
                className="m-0 text-[clamp(1.875rem,3.6vw,3rem)] leading-[1.1] font-medium tracking-[-0.025em] text-balance"
              >
                Türkiye’deki riski{" "}
                <span className="text-rg-mid">tek yerden okuyun.</span>
              </h2>
              <p className="m-0 text-[clamp(1rem,1.4vw,1.125rem)] text-rg-text-2">
                Kurumlar, belediyeler, araştırmacılar ve bireyler için canlı
                tehlikeyi, su ve hava göstergelerini ve uzun vadeli iklim
                riskini aynı haritada toplar.
              </p>
            </div>

            <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-5">
              {features.map(({ icon: Icon, title, body, wide, highlight }) => (
                <li
                  key={title}
                  className={`relative flex flex-col justify-between gap-7 overflow-hidden rounded-[20px] border p-6 transition-[border-color,box-shadow] duration-200 sm:min-h-64 ${
                    wide ? "lg:col-span-2" : ""
                  } ${
                    highlight
                      ? "rg-wave border-rg-ink text-white"
                      : "border-rg-line bg-white hover:border-rg-pale hover:shadow-[0_10px_30px_-18px_rgba(24,48,121,0.35)]"
                  }`}
                >
                  {highlight && (
                    <span
                      className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(14,21,33,0.88),rgba(14,21,33,0.2)_55%,rgba(14,21,33,0))]"
                      aria-hidden="true"
                    />
                  )}
                  <span
                    className={`relative flex h-11 w-11 items-center justify-center rounded-xl ${
                      highlight
                        ? "bg-white/15 text-white backdrop-blur-sm"
                        : "bg-rg-tint-2 text-rg-blue"
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div className="relative flex flex-col gap-1.5">
                    <h3 className="m-0 text-lg leading-[1.3] font-medium tracking-[-0.015em]">
                      {title}
                    </h3>
                    <p
                      className={`m-0 text-sm leading-[1.55] ${highlight ? "text-white/80" : "text-rg-text-2"}`}
                    >
                      {body}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ───────────── Veri katmanları ───────────── */}
        <section
          id="katmanlar"
          aria-labelledby="katman-baslik"
          className="pt-16 lg:pt-24"
        >
          <div className="mx-auto flex w-[min(1200px,calc(100%-2rem))] flex-col gap-7">
            <div className="flex max-w-[760px] flex-col gap-4">
              <SectionBadge>Veri katmanları</SectionBadge>
              <h2
                id="katman-baslik"
                className="m-0 text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-medium tracking-[-0.03em]"
              >
                {activeLayerCount} katman,{" "}
                <span className="text-rg-mid">
                  her birinin kaynağı ve lisansıyla.
                </span>
              </h2>
              <p className="m-0 text-lg leading-relaxed text-rg-text-2">
                Ulusal kurumların verileri Copernicus, WRI, EFEHR ve WorldClim
                gibi küresel modellerle bir araya gelir. Haritada açtığınız her
                katmanın kaynağını buradan doğrulayın.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Katman grupları"
              className="-mx-0.5 flex gap-2.5 overflow-x-auto p-0.5 [scrollbar-width:none] md:flex-wrap md:overflow-visible"
            >
              {layerTabs.map((tab) => {
                const count =
                  tab === "all"
                    ? RISK_LAYERS.length
                    : RISK_LAYERS.filter((l) => l.category === tab).length;
                const selected = layerTab === tab;
                return (
                  <button
                    key={tab}
                    ref={(el) => {
                      layerTabRefs.current[tab] = el;
                    }}
                    type="button"
                    role="tab"
                    id={`katman-sekme-${tab}`}
                    aria-selected={selected}
                    aria-controls="katman-paneli"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setLayerTab(tab)}
                    onKeyDown={handleLayerTabKeyDown}
                    className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-full border px-[18px] text-base font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-rg-blue ${
                      selected
                        ? "border-rg-light bg-rg-line text-rg-ink"
                        : "border-rg-line bg-white text-rg-text-2 hover:border-rg-light hover:text-rg-ink"
                    }`}
                  >
                    {tab === "all" ? "Tümü" : CATEGORY_LABELS[tab]}
                    <span
                      className={`font-mono text-[13px] font-normal ${selected ? "text-rg-text-2" : "text-[#7a869f]"}`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              id="katman-paneli"
              role="tabpanel"
              aria-labelledby={`katman-sekme-${layerTab}`}
              className="overflow-hidden rounded-[20px] border border-rg-line bg-white shadow-[0_40px_80px_-56px_rgba(14,21,33,0.4)]"
            >
              <div className="hidden grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.75fr)] gap-6 border-b border-rg-line bg-rg-page px-[22px] py-3 text-[13px] font-medium text-rg-text-3 md:grid">
                <span>Katman</span>
                <span>Kaynak</span>
                <span>Lisans</span>
              </div>
              <ul className="m-0 list-none p-0">
                {shownLayers.map((layer, i) => (
                  <li
                    key={layer.id}
                    className={`grid gap-2 px-[22px] py-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,0.75fr)] md:gap-6 ${
                      i > 0 ? "border-t border-rg-line-2" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="m-0 font-medium">{layer.name}</p>
                      <p className="m-0 mt-1 line-clamp-2 text-[13.5px] leading-normal text-rg-text-2">
                        {layer.description}
                      </p>
                    </div>
                    <p className="m-0 min-w-0 text-sm text-rg-text-2">
                      <span className="sr-only">Kaynak: </span>
                      <a
                        href={layer.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className={`rounded text-rg-blue underline decoration-rg-pale underline-offset-[3px] [overflow-wrap:anywhere] hover:text-rg-navy hover:decoration-rg-blue ${FOCUS_LIGHT}`}
                      >
                        {layer.sourceName}
                        <NewTabHint />
                      </a>
                    </p>
                    <p className="m-0">
                      <span className="sr-only">Lisans: </span>
                      <span className="inline-block rounded-lg border border-rg-line px-2.5 py-0.5 text-[13px] text-rg-text-2">
                        {layer.license}
                      </span>
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* ───────────── Nasıl çalışır ───────────── */}
        <section
          id="nasil-calisir"
          aria-labelledby="adim-baslik"
          className="pt-16 pb-[72px] lg:pt-24 lg:pb-28"
        >
          <div className="mx-auto grid w-[min(1200px,calc(100%-2rem))] items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-16">
            <div className="flex flex-col gap-4">
              <SectionBadge>Nasıl çalışır</SectionBadge>
              <h2
                id="adim-baslik"
                className="m-0 text-[clamp(2rem,3.6vw,3rem)] leading-[1.08] font-medium tracking-[-0.03em]"
              >
                Üç adımda <span className="text-rg-mid">risk raporu.</span>
              </h2>

              <ol className="relative m-0 mt-6 flex list-none flex-col gap-1 p-0">
                <span
                  className="absolute top-6 bottom-6 left-[19px] w-0.5 bg-rg-line"
                  aria-hidden="true"
                />
                {[
                  {
                    title: "WorkCase Lab hesabınızla girin",
                    body: "workcaselab.com.tr e-posta ve parolanızla oturum açın. Hesabınız yoksa doğrulama bağlantısı isteyin.",
                  },
                  {
                    title: "Bir il ya da nokta seçin",
                    body: "81 il arasında arayın, koordinat yazın ya da haritada bir yere tıklayın. Katman değerleri, MGM uyarıları ve baraj doluluğu hemen görünür.",
                  },
                  {
                    title: "PDF raporunu indirin",
                    body: "Sağ paneldeki rapor düğmesiyle konumun risk özetini, skorları ve kaynakları Türkçe PDF olarak kaydedin.",
                  },
                ].map((step, i) => (
                  <li key={step.title} className="relative flex gap-5 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-rg-navy bg-rg-navy font-mono text-[13px] text-white">
                      {i + 1}
                    </span>
                    <div className="min-w-0 pt-1.5">
                      <h3 className="m-0 text-2xl leading-[1.2] font-medium tracking-[-0.02em]">
                        {step.title}
                      </h3>
                      <p className="m-0 mt-2 text-rg-text-2">{step.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="flex flex-col gap-5 rounded-3xl border border-rg-line bg-white p-[clamp(24px,3vw,36px)] shadow-[0_40px_80px_-56px_rgba(14,21,33,0.45)]">
              <div className="flex items-center justify-between gap-3">
                <h3 className="m-0 text-[22px] font-medium tracking-[-0.02em]">
                  PDF raporunda neler var?
                </h3>
                <span className="rounded-full bg-rg-tint px-3 py-1 font-mono text-xs text-rg-navy">
                  Türkçe
                </span>
              </div>
              <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
                {REPORT_CONTENTS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-3.5 rounded-2xl bg-rg-page px-4 py-3.5 text-[15px] text-rg-ink"
                  >
                    <Check
                      className="mt-0.5 h-[18px] w-[18px] shrink-0 text-rg-blue"
                      aria-hidden="true"
                    />
                    {item}
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={openMapOrLogin}
                className={`inline-flex min-h-12 items-center justify-center gap-2.5 self-start rounded-full bg-rg-navy px-[22px] text-[15px] font-medium text-white transition-colors hover:bg-rg-night ${FOCUS_LIGHT}`}
              >
                {user ? "Haritayı açın" : "Giriş yapın, rapor oluşturun"}
                <ArrowRight className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>

        {/* ───────────── Hesap ve alt bilgi (lacivert) ───────────── */}
        <section
          id="hesap"
          ref={authSectionRef}
          aria-labelledby="hesap-baslik"
          className="rg-closing text-white"
        >
          <div className="mx-auto flex w-[min(1200px,calc(100%-2rem))] flex-col gap-16 pt-[72px] pb-4 lg:pt-24">
            <div className="grid items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
              <div className="flex flex-col gap-6 lg:pt-4">
                <p className="m-0 self-start rounded-full border border-rg-pale/35 bg-rg-pale/10 px-3.5 py-1 text-sm font-medium text-rg-pale">
                  WorkCase Lab üyelerine açık
                </p>
                <h2
                  id="hesap-baslik"
                  className="m-0 text-[clamp(2.4rem,4.4vw,3.75rem)] leading-[1.04] font-medium tracking-[-0.035em]"
                >
                  <span className="text-rg-pale">
                    Riski kendi tesislerinizle
                  </span>{" "}
                  görün.
                </h2>
                <p className="m-0 max-w-[52ch] text-lg leading-relaxed text-rg-muted">
                  Harita workcaselab.com.tr üyelerine açıktır. Oradaki e-posta
                  ve parolanızla girin; hesabınız yoksa doğrulama bağlantısı
                  isteyin.
                </p>
                <ul className="m-0 flex list-none flex-col gap-3 p-0 text-[15px] text-rg-line">
                  {[
                    `${activeLayerCount} afet, iklim, su ve çevre katmanının tamamı`,
                    "81 il ve her koordinat için risk analizi",
                    "Seçtiğiniz her konum için Türkçe PDF raporu",
                  ].map((item) => (
                    <li key={item} className="flex items-start gap-3">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-rg-pale text-rg-navy">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              {/* Hesap kartı */}
              <div className="rg-glass flex flex-col gap-4 rounded-3xl p-5 sm:p-7">
                {authLoading ? (
                  <div
                    className="space-y-4 py-2"
                    aria-busy="true"
                    aria-label="Oturum bilgisi yükleniyor"
                  >
                    <div className="h-11 animate-pulse rounded-full bg-white/8 motion-reduce:animate-none" />
                    <div className="h-12 animate-pulse rounded-[14px] bg-white/8 motion-reduce:animate-none" />
                    <div className="h-12 animate-pulse rounded-[14px] bg-white/8 motion-reduce:animate-none" />
                    <div className="h-12 w-48 animate-pulse rounded-full bg-white/8 motion-reduce:animate-none" />
                  </div>
                ) : user ? (
                  <div className="flex flex-col gap-5">
                    <div>
                      <p className="m-0 text-[13px] font-medium text-rg-pale">
                        Oturumunuz açık
                      </p>
                      <p className="m-0 mt-1 text-2xl font-medium tracking-[-0.02em]">
                        Hoş geldiniz
                      </p>
                      <p className="m-0 mt-1 text-[15px] break-all text-rg-muted">
                        {user.email}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={onEnterMap}
                        className={`${PILL_PRIMARY} min-h-12 px-[22px] text-[15px]`}
                      >
                        Haritayı aç
                        <ArrowRight
                          className="h-[18px] w-[18px]"
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        onClick={onLogout}
                        className={`${PILL_OUTLINE_DARK} min-h-12 px-[22px] text-[15px]`}
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        Oturumu kapat
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      role="tablist"
                      aria-label="Hesap işlemi"
                      className="inline-flex gap-1 self-start rounded-full bg-white/8 p-1"
                    >
                      {(["login", "signup"] as const).map((tab) => (
                        <button
                          key={tab}
                          ref={tab === "login" ? loginTabRef : signupTabRef}
                          type="button"
                          role="tab"
                          id={tab === "login" ? "sekme-giris" : "sekme-kayit"}
                          aria-selected={authTab === tab}
                          aria-controls={
                            tab === "login" ? "panel-giris" : "panel-kayit"
                          }
                          tabIndex={authTab === tab ? 0 : -1}
                          onClick={() => switchTab(tab)}
                          onKeyDown={handleAuthTabKeyDown}
                          className={`min-h-10 rounded-full px-4 text-sm font-medium transition-colors ${FOCUS_DARK} ${
                            authTab === tab
                              ? "bg-white text-rg-navy shadow-[0_1px_3px_rgba(14,21,33,0.14)]"
                              : "text-rg-line hover:text-white"
                          }`}
                        >
                          {tab === "login" ? "Giriş yap" : "Kayıt ol"}
                        </button>
                      ))}
                    </div>

                    {error && (
                      <p
                        role="alert"
                        className="m-0 rounded-[14px] border border-[#eb5757]/35 bg-[#eb5757]/12 px-3.5 py-2.5 text-sm text-[#f6c8c8]"
                      >
                        {error}
                      </p>
                    )}

                    {authTab === "login" ? (
                      <div
                        id="panel-giris"
                        role="tabpanel"
                        aria-labelledby="sekme-giris"
                      >
                        <form
                          onSubmit={handleLoginSubmit}
                          className="flex flex-col gap-3.5"
                          noValidate
                        >
                          <div>
                            <label
                              htmlFor="giris-eposta"
                              className="text-[13px] font-medium text-rg-pale"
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
                                className="text-[13px] font-medium text-rg-pale"
                              >
                                Parola
                              </label>
                              <a
                                href={WORKCASE_FORGOT_URL}
                                target="_blank"
                                rel="noreferrer"
                                className={`rounded text-[13px] text-rg-line underline-offset-4 hover:text-white hover:underline ${FOCUS_DARK}`}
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
                          <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-3">
                            <button
                              type="submit"
                              disabled={submitting}
                              className={`${PILL_PRIMARY} min-h-12 px-[22px] text-[15px]`}
                            >
                              {submitting
                                ? "Giriş yapılıyor…"
                                : "Giriş yap ve haritayı aç"}
                              {!submitting && (
                                <ArrowRight
                                  className="h-[18px] w-[18px]"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => switchTab("signup")}
                              className={`rounded text-[15px] text-rg-muted underline-offset-4 hover:text-white hover:underline ${FOCUS_DARK}`}
                            >
                              Hesabınız yok mu?{" "}
                              <span className="text-white">Kayıt olun</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    ) : (
                      <div
                        id="panel-kayit"
                        role="tabpanel"
                        aria-labelledby="sekme-kayit"
                      >
                        <form
                          onSubmit={handleSignupSubmit}
                          className="flex flex-col gap-3.5"
                          noValidate
                        >
                          <p className="m-0 text-[15px] leading-relaxed text-rg-muted">
                            E-posta adresinizi yazın; workcaselab.com.tr
                            doğrulama bağlantısı bu adrese gelsin. Parolanızı
                            belirledikten sonra aynı bilgilerle buradan
                            girersiniz.
                          </p>
                          {signupSentTo && (
                            <p
                              role="status"
                              className="m-0 rounded-[14px] border border-rg-pale/30 bg-rg-pale/10 p-3.5 text-sm leading-relaxed text-rg-pale"
                            >
                              Doğrulama bağlantısı {signupSentTo} adresine
                              gönderildi. E-postadaki bağlantıdan parolanızı
                              belirleyin, ardından Giriş yap sekmesinden
                              haritayı açın.
                            </p>
                          )}
                          <div>
                            <label
                              htmlFor="kayit-eposta"
                              className="text-[13px] font-medium text-rg-pale"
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
                          <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-3">
                            <button
                              type="submit"
                              disabled={submitting}
                              className={`${PILL_PRIMARY} min-h-12 px-[22px] text-[15px]`}
                            >
                              {submitting
                                ? "Gönderiliyor…"
                                : "Doğrulama bağlantısı gönder"}
                            </button>
                            <a
                              href={WORKCASE_SIGNUP_URL}
                              target="_blank"
                              rel="noreferrer"
                              className={`inline-flex items-center gap-1.5 rounded text-[15px] text-rg-line underline-offset-4 hover:text-white hover:underline ${FOCUS_DARK}`}
                            >
                              Kayıt sayfasını açın
                              <ExternalLink
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                              <NewTabHint />
                            </a>
                          </div>
                        </form>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ───────────── Alt bilgi ───────────── */}
      <footer className="bg-rg-night pt-16 text-sm text-rg-muted">
        <div className="mx-auto flex w-[min(1200px,calc(100%-2rem))] flex-col gap-8 border-t border-white/12 pt-8 pb-10">
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[minmax(0,1.3fr)_repeat(3,minmax(0,0.55fr))] md:gap-12">
            <div className="col-span-2 max-w-[52ch] md:col-span-1">
              <p className="m-0 flex items-baseline gap-2 text-white">
                <span className="text-lg font-semibold tracking-[-0.02em]">
                  İklim Riski
                </span>
                <span className="font-mono text-xs text-rg-pale">TR</span>
              </p>
              <p className="m-0 mt-2 leading-relaxed">
                Türkiye İklim ve Afet Risk Haritası, WorkCase Lab’in hazırladığı
                bilgilendirme amaçlı açık veri platformudur. Resmî erken uyarı
                sistemi değildir; afet ve tahliye kararlarında AFAD ve MGM
                duyurularını esas alın.
              </p>
            </div>
            <nav aria-label="Sayfa">
              <p className="m-0 mb-2 text-[13px] text-rg-text-4">Sayfa</p>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {NAV_LINKS.map((l) => (
                  <li key={l.href}>
                    <a
                      href={l.href}
                      className={`inline-flex min-h-8 items-center rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
                    >
                      {l.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Hesap">
              <p className="m-0 mb-2 text-[13px] text-rg-text-4">Hesap</p>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                <li>
                  <button
                    type="button"
                    onClick={openMapOrLogin}
                    className={`inline-flex min-h-8 items-center rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
                  >
                    {user ? "Haritayı aç" : "Giriş yap"}
                  </button>
                </li>
                <li>
                  <a
                    href={WORKCASE_SIGNUP_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
                  >
                    Hesap oluştur
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <NewTabHint />
                  </a>
                </li>
                <li>
                  <a
                    href={WORKCASE_FORGOT_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
                  >
                    Parolamı unuttum
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <NewTabHint />
                  </a>
                </li>
              </ul>
            </nav>
            <nav aria-label="WorkCase Lab">
              <p className="m-0 mb-2 text-[13px] text-rg-text-4">
                WorkCase Lab
              </p>
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                <li>
                  <a
                    href={WORKCASE_HOME_URL}
                    target="_blank"
                    rel="noreferrer"
                    className={`inline-flex min-h-8 items-center gap-1.5 rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
                  >
                    workcaselab.com.tr
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <NewTabHint />
                  </a>
                </li>
                <li>
                  <a
                    href="#katmanlar"
                    className={`inline-flex min-h-8 items-center rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
                  >
                    Veri kaynakları
                  </a>
                </li>
              </ul>
            </nav>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-6 text-[13px]">
            <p className="m-0">© {year} WorkCase Lab · Tüm hakları saklıdır.</p>
            <a
              href="#icerik"
              className={`inline-flex min-h-8 items-center gap-1.5 rounded text-rg-line hover:text-white ${FOCUS_DARK}`}
            >
              Başa dön
              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
