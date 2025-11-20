import { useMemo, useState } from 'react';

interface AdBannerProps {
  position: 'left' | 'right';
  imageSrc: string;
  linkUrl?: string;
}

const AdBanner = ({ position, imageSrc, linkUrl = 'https://www.youtube.com/' }: AdBannerProps) => {
  const [visible, setVisible] = useState(true);

  const horizontalClass = useMemo(
    () => (position === 'right' ? 'right-4 lg:right-8' : 'left-4 lg:left-8'),
    [position],
  );

  if (!visible) {
    return null;
  }

  return (
    <div
      className={`pointer-events-auto fixed bottom-8 z-40 hidden w-[190px] flex-col items-center rounded-3xl border border-white/10 bg-slate-900/95 p-4 text-center text-white/60 shadow-2xl shadow-black/40 backdrop-blur lg:flex ${horizontalClass}`}
    >
      <button
        type="button"
        aria-label="광고 닫기"
        onClick={() => setVisible(false)}
        className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
      >
        ×
      </button>
      <p className="text-xs font-semibold uppercase tracking-[0.4em] text-white/70">Ad</p>
      <a href={linkUrl} target="_blank" rel="noreferrer" className="mt-4 block overflow-hidden rounded-2xl bg-black/40 p-2 transition hover:scale-[1.02]">
        <img src={imageSrc} alt="Advertisement" width={160} height={600} style={{ display: 'block' }} />
      </a>
    </div>
  );
};

export default AdBanner;
