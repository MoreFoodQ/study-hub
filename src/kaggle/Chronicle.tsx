import { useEffect, useRef, useState, type CSSProperties } from 'react';
import data from './data/chronicle.json';

const { submissions, chapters, milestones } = data;
const firstDay = Date.parse(submissions[0].utc_day);
const lastDay = Date.parse(submissions.at(-1)!.utc_day);
const left = 62, right = 736, top = 46, bottom = 313;
const low = 0.65, high = 0.87;
const x = (day: string) => left + (Date.parse(day) - firstDay) / (lastDay - firstDay) * (right - left);
const y = (score: number) => bottom - (score - low) / (high - low) * (bottom - top);
const dateLabel = (iso: string) => iso.slice(5).replace('-', '/');
const ticks = [0.66, 0.70, 0.75, 0.80, 0.85];
const dailyBest = [...new Map(submissions.map((run) => [run.utc_day, run.best_so_far]))];
const traces = chapters.map(({ range: [start, end] }, index) => {
  const days = dailyBest.filter(([date]) => date >= start && date <= end);
  if (index) days.unshift(dailyBest[dailyBest.findIndex(([date]) => date === start) - 1]);
  return days.map(([date, score], i) => i
    ? `H ${x(date)} V ${y(score)}`
    : `M ${x(date)} ${y(score)}`).join(' ');
});
const explanations = [
  '先比較線性、樹模型和神經網路。調葉數、正則化與樹數後，進步幅度有限。',
  '兩院對乳酸的開單習慣不同。「有沒有量」可能反映醫師原先的判斷。移除乳酸後，跨院排名改善。',
  '改用 Kumo、TabPFN、TabICL 這類能從表格範例學習的模型。LimiX 因預訓練資料可能與公開基準重疊而停用。',
  '把 MIMIC 的特徵放入上下文，讓模型看到目標醫院的分布。另調整神經科偏移，限制乳酸的使用條件。',
  '先在 MIMIC 產生偽標籤，再讓學生模型使用 MIMIC 原生欄。內層換成 Causilo，最後測試刪 first 差值移植。',
];

export function Chronicle() {
  const chart = useRef<SVGSVGElement>(null);
  const entries = useRef<HTMLOListElement>(null);
  const [draw, setDraw] = useState(false);
  const [active, setActive] = useState<number>();
  const [milestone, setMilestone] = useState(0);
  const selected = milestones[milestone];

  useEffect(() => {
    if (!chart.current || !entries.current) return;
    const line = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setDraw(true);
        line.disconnect();
      }
    }, { threshold: 0.25 });
    line.observe(chart.current);
    const chaptersInView = new IntersectionObserver((changes) => {
      for (const entry of changes) {
        if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.chapter));
      }
    }, { rootMargin: '-18% 0px -24% 0px', threshold: 0.4 });
    for (const child of entries.current.children) chaptersInView.observe(child);
    return () => { line.disconnect(); chaptersInView.disconnect(); };
  }, []);

  return (
    <section className="folio" id="chronicle" aria-labelledby="chronicle-heading">
      <div className="section-title split-title">
        <div><p className="caption-tag">實驗帳本</p><h2 id="chronicle-heading">五章競賽編年史</h2></div>
        <p><time dateTime={submissions[0].utc_day}>10/28</time>–<time dateTime={data.generated}>11/30</time> · {submissions.length} 份提交</p>
      </div>
      <figure className="plot-frame">
        <div className="plot-legend"><span><i className="dot-key" />單次提交</span><span><i className="line-key" />累計最佳</span><span><i className="pin-key" />里程碑</span></div>
        <svg ref={chart} className="history-chart" data-draw={draw} viewBox="0 0 764 360" aria-hidden="true">
          <text x={left} y="25">Public AUC</text>
          {ticks.map((tick) => <g key={tick}>
            <line x1={left} x2={right} y1={y(tick)} y2={y(tick)} className="grid-line" />
            <text x={left - 10} y={y(tick) + 5} textAnchor="end">{tick.toFixed(2)}</text>
          </g>)}
          <path className="axis" d={`M${left} ${top}V${bottom}H${right}`} />
          {chapters.map(({ range: [date] }, i) => <g key={date}>
            {i > 0 && <line x1={x(date)} x2={x(date)} y1={top} y2={bottom} className="chapter-line" />}
            {i < chapters.length - 1 && <text x={x(date)} y={bottom + 32} textAnchor="middle">{dateLabel(date)}</text>}
          </g>)}
          <text x={right} y={bottom + 32} textAnchor="end">{dateLabel(data.generated)}</text>
          {submissions.map((run) => <circle key={run.n} className="submission" cx={x(run.utc_day)} cy={y(run.public)} r="3.3" />)}
          {traces.map((trace, i) => <path key={i} className="best-line" pathLength="1" d={trace} style={{ '--segment': i } as CSSProperties} />)}
          {milestones.map((point, i) => <g className="chart-pin" key={point.n} onClick={() => setMilestone(i)}>
            <circle cx={x(point.utc_day)} cy={y(point.public)} r="16" fill="transparent" />
            <circle cx={x(point.utc_day)} cy={y(point.public)} r="8" className={i === milestone ? 'selected-pin' : undefined} />
          </g>)}
        </svg>
        <div className="milestone-strip" aria-label="選取里程碑">
          {milestones.map((point, i) => <button key={point.n} type="button" aria-pressed={milestone === i} onClick={() => setMilestone(i)}>
            <span>{dateLabel(point.utc_day)}</span>{point.label.replace('（待重複驗證）', '')}
          </button>)}
        </div>
        <div className="milestone-note" aria-live="polite" aria-atomic="true">
          <div><strong>{selected.label}</strong><code>{selected.run_id}</code></div>
          <span><data value={selected.public}>{selected.public.toFixed(5)}</data>{selected.delta !== null && <small>Δ +{selected.delta}</small>}</span>
        </div>
        <figcaption className="figure-caption">
          <span>橫軸為提交日期（UTC），縱軸為 Public AUC。折線只在累計最佳刷新時升高。LightGBM 基準 0.80206，最後的最高分為 0.86214。</span>
        </figcaption>
      </figure>
      <ol className="chapter-track" ref={entries}>
        {chapters.map((chapter, index) => <li key={chapter.id} data-chapter={index} className={active === index ? 'lit' : undefined}>
          <span className="chapter-number">0{chapter.id}</span>
          <div>
            <p className="chapter-dates">{dateLabel(chapter.range[0])}–{dateLabel(chapter.range[1])}</p>
            <h3>{chapter.title}</h3><p>{explanations[index]}</p>
          </div>
          <div className="chapter-scores"><span>{chapter.from.toFixed(3)} →</span><b>{chapter.to.toFixed(3)}</b>
            {index === chapters.length - 1 && <mark>待重複驗證</mark>}
          </div>
        </li>)}
      </ol>
    </section>
  );
}
