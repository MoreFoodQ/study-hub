import { useEffect, useRef, useState } from 'react';

const motion = '(prefers-reduced-motion: reduce)';
const width = 960;
const height = 398;
const stream = 'M480 0C396 76 549 123 478 220S401 338 482 398';
const islands = [
  [141, 120, 25, 12], [205, 82, 37, 17], [271, 109, 19, 8], [105, 190, 30, 17],
  [182, 170, 49, 23], [259, 180, 23, 12], [308, 148, 15, 8], [131, 251, 37, 17],
  [211, 240, 42, 19], [264, 259, 16, 7], [289, 212, 28, 13], [177, 285, 18, 9],
];

function MigrationCanvas({ paused }: { paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const preference = matchMedia(motion);
    const theme = matchMedia('(prefers-color-scheme: dark)');
    const particles = Array.from({ length: 600 }, (_, i) => ({
      progress: ((i * 0.61803398875) % 1),
      band: Math.sin(i * 1.27) * (16 + (i % 93)),
      start: islands[i % islands.length],
      variance: Math.sin(i * 0.42) * 92,
      speed: (1 + (i % 11) / 18) / 8600,
      size: i % 7 === 0 ? 2.2 : 1.15,
    }));
    let frame = 0;
    let clock = 0;
    let previous: number | undefined;
    let visible = true;
    let palette: string[] = [];
    const active = () => visible && !paused && !preference.matches && !document.hidden;

    function paint() {
      if (!canvas || !context) return;
      context.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
      context.clearRect(0, 0, width, height);
      for (const p of particles) {
        const t = (p.progress + clock * p.speed) % 1;
        const x = p.start[0] + (807 - p.start[0]) * t;
        const current = 448 + Math.sin(t * 12) * 24;
        const shifted = x > current && p.variance > 15;
        const bend = shifted ? Math.sin(Math.PI * Math.min(1, (x - current) / 350)) * p.variance : 0;
        const y = p.start[1] * (1 - t) + 203 * t + p.band * Math.sin(t * Math.PI) * 0.6 + bend;
        context.fillStyle = x < current ? palette[0] : shifted ? palette[1] : palette[2];
        context.globalAlpha = (p.size > 2 ? 0.82 : 0.48) * Math.min(1, (1 - t) * 12, t * 14);
        context.beginPath();
        context.ellipse(x, y, p.size * 1.55, p.size, 0, 0, Math.PI * 2);
        context.fill();
      }
    }

    function tick(time: number) {
      frame = 0;
      if (!active()) return;
      clock += previous === undefined ? 0 : Math.min(time - previous, 48);
      previous = time;
      paint();
      frame = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(frame);
      frame = 0;
      previous = undefined;
      if (active()) frame = requestAnimationFrame(tick);
      else if (!document.hidden) paint();
    }

    function resize() {
      if (!canvas) return;
      const style = getComputedStyle(canvas);
      palette = ['--pink', '--teal', '--ink'].map((property) => style.getPropertyValue(property).trim());
      const ratio = Math.min(devicePixelRatio, 2);
      canvas.width = Math.round(canvas.clientWidth * ratio);
      canvas.height = Math.round(canvas.clientHeight * ratio);
      paint();
    }

    const size = new ResizeObserver(resize);
    size.observe(canvas);
    const sight = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    sight.observe(canvas);
    document.addEventListener('visibilitychange', sync);
    preference.addEventListener('change', sync);
    theme.addEventListener('change', resize);
    resize();
    sync();
    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      sight.disconnect();
      document.removeEventListener('visibilitychange', sync);
      preference.removeEventListener('change', sync);
      theme.removeEventListener('change', resize);
    };
  }, [paused]);

  return <canvas ref={ref} aria-hidden="true" />;
}

export function Migration() {
  const [paused, setPaused] = useState(false);

  return (
    <figure className="migration">
      <div className="migration-map">
        <svg viewBox="0 0 960 398" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <pattern id="chart-grid" width="32" height="32" patternUnits="userSpaceOnUse">
              <path d="M0 32V0H32" fill="none" stroke="currentColor" strokeOpacity=".13" />
            </pattern>
            <pattern id="pink-dots" width="6" height="6" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.35" fill="var(--pink)" />
            </pattern>
            <pattern id="teal-dots" width="6" height="6" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="2" r="1.35" fill="var(--teal)" />
            </pattern>
          </defs>
          <rect width="960" height="398" fill="url(#chart-grid)" />
          <g fill="none" stroke="var(--teal)" strokeOpacity=".45" strokeDasharray="4 8">
            <path d={stream} />
            <path d={stream} transform="translate(-32 0)" />
            <path d={stream} transform="translate(32 0)" />
          </g>
          <g className="ink-blend">
            {islands.map(([x,y,rx,ry]) => <g key={x}>
              <ellipse cx={x + 3} cy={y + 2} rx={rx} ry={ry} fill="var(--pink)" opacity=".26" />
              <ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#pink-dots)" stroke="var(--pink)" />
              <circle cx={x} cy={y} r="2.7" fill="var(--ink)" />
            </g>)}
            <path d="M735 172 769 147 807 155 827 176 867 179 890 205 871 237 839 245 813 264 761 251 741 227 713 215Z" fill="var(--teal)" opacity=".19" transform="translate(4 3)" />
            <path d="M735 172 769 147 807 155 827 176 867 179 890 205 871 237 839 245 813 264 761 251 741 227 713 215Z" fill="url(#teal-dots)" stroke="var(--teal)" strokeWidth="2" />
          </g>
          <g fill="none" stroke="currentColor" strokeWidth="1.5" strokeOpacity=".63">
            <path d="M333 190C405 139 476 247 565 201S673 191 708 204" strokeDasharray="3 6" />
            <path d="m699 195 10 9-13 5M807 196v14m-7-7h14M58 58v22m-11-11h22m829 245v22m-11-11h22" />
          </g>
        </svg>
        <MigrationCanvas paused={paused} />
        <div className="map-city source-city"><b>eICU</b><span>多院訓練</span></div>
        <div className="map-city target-city"><b>MIMIC</b><span>單院測試</span></div>
        <span className="map-current">分布偏移</span>
      </div>
      <figcaption className="figure-caption">
        <span>示意圖。換院後，病患組成與量測習慣都可能改變。</span>
        <button type="button" className="pause motion-control" onClick={() => setPaused(!paused)}>
          {paused ? '播放粒子' : '暫停粒子'}
        </button>
      </figcaption>
    </figure>
  );
}
