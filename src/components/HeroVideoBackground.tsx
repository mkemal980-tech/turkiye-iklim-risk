import { useEffect, useRef, useState } from 'react';

export interface HeroClip {
  /** public/ altındaki yollar; tarayıcı desteklediği ilk kaynağı oynatır */
  webm?: string;
  mp4?: string;
  poster?: string;
}

interface HeroVideoBackgroundProps {
  clips: HeroClip[];
  /** Klipler arası geçiş süresi (ms) */
  fadeMs?: number;
}

/**
 * Üst bölüm için sessiz, sürekli dönen arka plan videosu.
 * Klipler sırayla oynar ve çapraz geçişle birbirine bağlanır. Üstteki mavi perde
 * videoyu tek renkli ve silik yapar; metnin okunurluğu bozulmaz.
 * Hareket azaltma tercihi, veri tasarrufu modu veya dar ekranda video yüklenmez.
 */
export function HeroVideoBackground({ clips, fadeMs = 1400 }: HeroVideoBackgroundProps) {
  const [enabled, setEnabled] = useState(false);
  const [active, setActive] = useState(0);
  const [failed, setFailed] = useState<boolean[]>(() => clips.map(() => false));
  const refs = useRef<Array<HTMLVideoElement | null>>([]);

  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wide = window.matchMedia('(min-width: 768px)').matches;
    const nav = navigator as Navigator & { connection?: { saveData?: boolean } };
    setEnabled(!reduce && wide && !nav.connection?.saveData && clips.length > 0);
  }, [clips.length]);

  // Etkin klibi baştan oynat, diğerlerini durdur
  useEffect(() => {
    if (!enabled) return;
    refs.current.forEach((v, i) => {
      if (!v) return;
      if (i === active) {
        v.currentTime = 0;
        v.play().catch(() => undefined);
      } else {
        window.setTimeout(() => v.pause(), fadeMs);
      }
    });
  }, [active, enabled, fadeMs]);

  const next = (from: number) => {
    for (let step = 1; step <= clips.length; step += 1) {
      const idx = (from + step) % clips.length;
      if (!failed[idx]) return idx;
    }
    return from;
  };

  const markFailed = (i: number) => {
    setFailed((prev) => prev.map((f, j) => (j === i ? true : f)));
    setActive((cur) => (cur === i ? (i + 1) % clips.length : cur));
  };

  if (!enabled) return null;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {clips.map((clip, i) => (
        <video
          key={clip.webm ?? clip.mp4 ?? i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          muted
          playsInline
          preload={i === 0 ? 'auto' : 'metadata'}
          poster={clip.poster}
          className="rg-hero-video absolute inset-0 h-full w-full object-cover"
          style={{
            opacity: i === active && !failed[i] ? 1 : 0,
            transition: `opacity ${fadeMs}ms ease`,
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            // Bitişten biraz önce sıradakine geç ki çapraz geçiş kesintisiz olsun
            if (i === active && v.duration && v.duration - v.currentTime < fadeMs / 1000) {
              const n = next(i);
              if (n !== i) setActive(n);
              else if (v.duration - v.currentTime < 0.1) v.currentTime = 0;
            }
          }}
          onEnded={(e) => {
            if (next(i) === i) {
              e.currentTarget.currentTime = 0;
              e.currentTarget.play().catch(() => undefined);
            }
          }}
        >
          {/* Kaynak hataları <video>'ya değil <source>'a düşer; son kaynak da
              başarısızsa bu klibi atla */}
          {clip.webm && (
            <source
              src={clip.webm}
              type="video/webm"
              onError={clip.mp4 ? undefined : () => markFailed(i)}
            />
          )}
          {clip.mp4 && <source src={clip.mp4} type="video/mp4" onError={() => markFailed(i)} />}
        </video>
      ))}

      {/* Mavi perde: videoyu marka mavisine boyar ve silikleştirir */}
      <div className="absolute inset-0 bg-rg-blue mix-blend-color" />
      <div className="absolute inset-0 bg-rg-navy/60" />
      <div className="absolute inset-0 bg-gradient-to-r from-rg-navy/95 via-rg-navy/60 to-rg-navy/10" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-rg-navy to-transparent" />
    </div>
  );
}
