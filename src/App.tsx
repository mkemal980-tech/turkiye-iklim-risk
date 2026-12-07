import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { loadStaticLiveFeeds } from './lib/liveEvents';
import { fetchCurrentUser, logoutWorkcase, WorkcaseUser } from './lib/workcaseAuth';
import { LiveFeedsState } from './types/risk';

// Harita çalışma alanı (MapLibre, GeoTIFF, PDF) ayrı parça olarak yüklenir;
// tanıtım sayfasını açan ziyaretçi bu kütüphaneleri indirmez.
const loadMapWorkspace = () => import('./components/MapWorkspace');
const MapWorkspace = lazy(loadMapWorkspace);

const INITIAL_FEEDS: LiveFeedsState = {
  earthquakes: { type: 'FeatureCollection', features: [] },
  mgmWarnings: {
    generatedAt: new Date().toISOString(),
    source: 'MGM MeteoUYARI',
    count: 0,
    warnings: [],
  },
  dams: { type: 'FeatureCollection', features: [] },
  airStations: { type: 'FeatureCollection', features: [] },
  meta: {
    generatedAt: new Date().toISOString(),
    isSeedData: true,
    counts: { earthquakes: 0, mgmWarnings: 0, dams: 0, airStations: 0 },
    sources: [],
  },
};

function MapLoading() {
  return (
    <div
      role="status"
      className="flex h-screen w-screen items-center justify-center bg-[#fcfbff] text-sm font-medium text-[#190a2d]"
    >
      <span className="mr-3 h-4 w-4 animate-spin rounded-full border-2 border-[#18b495] border-t-transparent motion-reduce:animate-none" />
      Harita yükleniyor…
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<WorkcaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [view, setView] = useState<'landing' | 'map'>('landing');

  const [liveFeeds, setLiveFeeds] = useState<LiveFeedsState>(INITIAL_FEEDS);
  const [liveLoaded, setLiveLoaded] = useState(false);

  useEffect(() => {
    fetchCurrentUser().then((current) => {
      setUser(current);
      setAuthLoading(false);
    });
    loadStaticLiveFeeds().then((feeds) => {
      setLiveFeeds(feeds);
      setLiveLoaded(true);
    });
  }, []);

  // Oturum açık kullanıcı büyük olasılıkla haritaya geçecek: parçayı önceden indir.
  useEffect(() => {
    if (user) void loadMapWorkspace();
  }, [user]);

  const showMap = Boolean(user) && view === 'map';

  // Harita görünümünde sayfa kaydırması kapalı, tanıtım sayfasında açık.
  useEffect(() => {
    document.documentElement.classList.toggle('map-mode', showMap);
    if (!showMap) window.scrollTo(0, 0);
  }, [showMap]);

  const handleAuthSuccess = useCallback((loggedInUser: WorkcaseUser) => {
    setUser(loggedInUser);
    setView('map');
  }, []);

  const handleLogout = useCallback(async () => {
    await logoutWorkcase();
    setUser(null);
    setView('landing');
  }, []);

  const handleLiveFeedsChange = useCallback(
    (updater: (prev: LiveFeedsState) => LiveFeedsState) => setLiveFeeds(updater),
    []
  );

  if (!user || !showMap) {
    return (
      <LandingPage
        user={user}
        authLoading={authLoading}
        liveFeeds={liveFeeds}
        liveLoaded={liveLoaded}
        onAuthSuccess={handleAuthSuccess}
        onEnterMap={() => {
          if (user) setView('map');
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <Suspense fallback={<MapLoading />}>
      <MapWorkspace
        user={user}
        liveFeeds={liveFeeds}
        onLiveFeedsChange={handleLiveFeedsChange}
        onOpenLanding={() => setView('landing')}
        onLogout={handleLogout}
      />
    </Suspense>
  );
}
