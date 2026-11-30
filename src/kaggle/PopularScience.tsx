import { useEffect, useId, useRef, useState } from 'react';
import { Chronicle } from './Chronicle';
import { Migration } from './Migration';
import data from './data/chronicle.json';

const baseline = Number(data.milestones[0].public.toFixed(3));
const best = Number(data.ceiling_evidence.public_best.toFixed(3));
const signal = data.milestones.at(-1)!.delta!;
const noiseBand = Number(data.noise.seed_swing.match(/0\.\d+/)![0]);
const reduce = '(prefers-reduced-motion: reduce)';

function AucDemo() {
  const [value, setValue] = useState(baseline);
  const number = useRef<HTMLElement>(null);
  const wrong = Math.round((1 - value) * 100);

  useEffect(() => {
    const label = number.current;
    if (!label) return;
    const preference = matchMedia(reduce);
    const from = Number(label.textContent) || 0.5;
    let frame = 0;
    function finish() {
      cancelAnimationFrame(frame);
      label!.textContent = value.toFixed(3);
    }
    if (preference.matches) {
      finish();
      return;
    }
    const start = performance.now();
    function tick(now: number) {
      const t = Math.min(1, (now - start) / 460);
      label!.textContent = (from + (value - from) * (1 - (1 - t) ** 3)).toFixed(3);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    preference.addEventListener('change', finish);
    return () => {
      cancelAnimationFrame(frame);
      preference.removeEventListener('change', finish);
    };
  }, [value]);

  return <section className="folio auc-section" id="auc" aria-labelledby="auc-heading">
    <div className="section-title"><p className="caption-tag">讀懂分數</p><h2 id="auc-heading">AUC 是什麼？</h2>
      <p>抽一位死亡病人和一位存活病人。AUC 衡量模型有多常把死亡病人排在較高風險。0.50 大致相當於猜硬幣。</p>
    </div>
    <div className="auc-board">
      <div className="auc-controls">
        <label htmlFor="auc-slider">模擬 AUC</label>
        <strong className="auc-value" ref={number} aria-hidden="true">0.500</strong>
        <input id="auc-slider" type="range" min="0.50" max="0.95" step="0.001" value={value}
          aria-valuetext={`${value.toFixed(3)}，每 100 對約排錯 ${wrong} 對`}
          onChange={(event) => setValue(event.currentTarget.valueAsNumber)} />
        <div className="range-labels"><span>0.50</span><span>0.95</span></div>
        <div className="presets">
          <button type="button" aria-pressed={value === baseline} onClick={() => setValue(baseline)}>基準 {baseline.toFixed(3)}</button>
          <button type="button" aria-pressed={value === best} onClick={() => setValue(best)}>最佳 {best.toFixed(3)}</button>
        </div>
      </div>
      <div>
        <div className="pairs" aria-hidden="true">
          {Array.from({ length: 100 }, (_, i) => <span className={i >= 100 - wrong ? 'wrong' : ''} key={i}>
            <i /><i />
          </span>)}
        </div>
        <p className="pair-result" aria-live="polite">每 100 對約排錯 <strong>{wrong}</strong> 對</p>
        <p className="pair-legend"><span><i />排序正確</span><span><i />排錯配對</span></p>
      </div>
    </div>
    <p className="fine-print">格子是概念示意，配對數取整。遇到同分時，AUC 以半對計算。</p>
  </section>;
}

function NoiseDemo() {
  const [draw, setDraw] = useState(0);
  const position = (amount: number) => `${((amount + signal) / (2 * signal)) * 100}%`;
  const formatted = (draw >= 0 ? '+' : '−') + Math.abs(draw).toFixed(5);
  return <div className="noise-demo">
    <p>種子擾動約 ±{noiseBand.toFixed(4)}，最後一筆提升為 +{signal.toFixed(5)}。</p>
    <div className="noise-scale" aria-hidden="true">
      <span style={{ left: position(-noiseBand), right: position(-noiseBand) }} />
      <i style={{ left: position(draw) }} /><b style={{ left: position(signal) }} />
    </div>
    <div className="noise-actions"><button type="button" onClick={() => setDraw((Math.random() * 2 - 1) * noiseBand)}>重抽</button>
      <output aria-live="polite">{formatted}</output></div>
    <small>黃色圓點是模擬擾動，直線是帳本記錄的提升。</small>
  </div>;
}

const reasons = [
  ['難分的配對', '分數愈高，剩下的錯排配對愈難修正。新特徵要能區分風險很相近的病人。'],
  ['本地進步可能消失', 'eICU 的折外驗證反映來源資料。換到量測方式不同的 MIMIC，原本有用的訊號可能變弱。'],
  ['雜訊接近訊號', '換一個偽標籤種子就可能改變分數。小幅提升要用重複提交確認。'],
  ['提交額度有限', `每天最多 5 份。帳本的 ${data.submissions.length} 次上傳用來比較跨院改動。`],
  ['基準已經有一定水準', `LightGBM 基準約 ${baseline.toFixed(3)}。後續需要找出模型在哪些人或哪些量測上仍會排錯。`],
];

function ReasonCard({ title, body, noise }: { title: string; body: string; noise: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return <article className="reason">
    <h3><button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
      {title}<span aria-hidden="true">{open ? '−' : '+'}</span>
    </button></h3>
    <div id={id} hidden={!open} className="reason-back">
      <p>{body}</p>
      {noise && <NoiseDemo />}
    </div>
  </article>;
}

function Ceiling() {
  const scores = data.ceiling_evidence;
  const bars = [
    { label: 'eICU 院內 · 加特權欄', value: scores.eicu_ge24_with_gcs_apache_oof },
    { label: 'eICU 院內 · 共通欄', value: scores.eicu_ge24_shared_only_oof },
  ];
  const barHeight = (value: number) => `${value * 100}%`;
  return <section className="folio" aria-labelledby="ceiling-heading">
    <div className="section-title"><p className="caption-tag">比較條件</p><h2 id="ceiling-heading">上限在哪裡？</h2></div>
    <div className="ceiling-layout">
      <figure className="ceiling-figure">
        <div className="bars" aria-hidden="true">
          {bars.map(({ label, value }) => <div className="bar" key={label} style={{ height: barHeight(value) }}><b>{value.toFixed(3)}</b></div>)}
          <div className="public-line" style={{ bottom: barHeight(scores.public_best) }}><span>Public {scores.public_best.toFixed(3)}</span></div>
        </div>
        <div className="bar-labels">{bars.map(({ label, value }) => <span key={label}>{label}<span className="sr-only"> {value.toFixed(3)}</span></span>)}</div>
        <figcaption>直條從零起算。橫線為 MIMIC Public {scores.public_best.toFixed(3)}。</figcaption>
      </figure>
      <div className="ceiling-copy">
        <p className="big-estimate">≈ 0.87</p>
        <h3>有依據的估計，真正上限未知</h3>
        <p>eICU 院內加入 GCS／APACHE 欄位後達 {bars[0].value.toFixed(3)}。榜首分數相近，我們的進步曲線也漸趨平緩。</p>
        <p>兩院共通欄的 eICU 院內分數約 {bars[1].value.toFixed(3)}，低於 MIMIC Public。目標醫院的病人可能較容易排序，院內分數無法界定跨院的硬上限。</p>
      </div>
    </div>
  </section>;
}

const stations = [
  ['篩出共通欄', 'eICU 原有 30,000 列、60 欄。這條管線保留至少住滿 24 小時的資料，並選出兩庫共通的 37 欄。'],
  ['清洗與對齊', '優先用非侵入式血壓，限制呼吸率的下界，並移除跨院不穩定的乳酸欄。'],
  ['放入目標特徵', '表格基礎模型從 eICU 標籤學習，並用沒有答案的 MIMIC 特徵掌握目標資料分布。'],
  ['讓學生學偽標籤', '老師先估計 MIMIC 的風險，再由學生用 MIMIC 自有欄位學習老師的估計。'],
  ['融合與校正', '融合內外層分數，對齊機率分布，再依神經科與血壓可用性調整。'],
  ['預檢與提交', '先驗證提交檔格式，再經官方 API 送分，最後把 Public AUC 記回帳本。'],
];

function Pipeline() {
  const [station, setStation] = useState(0);
  const [paused, setPaused] = useState(false);
  return <section className="folio" aria-labelledby="pipeline-heading">
    <div className="section-title"><h2 id="pipeline-heading">一份預測怎麼上榜</h2>
      <p>選擇任一站，查看資料在這一步經歷的處理。</p>
    </div>
    <div className="pipeline">
      <svg viewBox="0 0 600 40" preserveAspectRatio="none" aria-hidden="true">
        <path id="pipeline-track" d="M50 20H550" />
        {[50,150,250,350,450,550].map((x) => <circle key={x} cx={x} cy="20" r="5" />)}
        <circle className="packet" data-paused={paused} r="7" cx="0" cy="0" />
      </svg>
      <ol>{stations.map(([name], i) => <li key={name}><button type="button" aria-pressed={station === i} onClick={() => setStation(i)}>
        <span>{String(i + 1).padStart(2, '0')}</span>{name}
      </button></li>)}</ol>
      <p className="station-note" aria-live="polite">{stations[station][1]}</p>
      <button type="button" className="pause motion-control" onClick={() => setPaused(!paused)}>{paused ? '播放封包' : '暫停封包'}</button>
    </div>
  </section>;
}

function Leaderboard() {
  const board = data.leaderboard_snapshot;
  return <section className="folio leaderboard" aria-labelledby="board-heading">
    <div className="section-title"><h2 id="board-heading">排行榜快照</h2>
      <p><time dateTime={data.generated}>2026/11/30</time>（台灣時間）</p>
      <p>我們第 {board.ours_rank} 名，與第 1 名差 <strong>{(board.rank1 - board.ours).toFixed(5)}</strong>。</p>
    </div>
    <table><caption className="sr-only">Public 排行榜前三名</caption><thead><tr><th scope="col">名次</th><th scope="col">Public AUC</th></tr></thead>
      <tbody>{[board.rank1, board.ours, board.rank3].map((score, i) => <tr key={score} className={i + 1 === board.ours_rank ? 'our-rank' : undefined}>
        <th scope="row">{i + 1}{i + 1 === board.ours_rank && <span>　我們</span>}</th><td>{score.toFixed(5)}</td>
      </tr>)}</tbody></table>
  </section>;
}

export function PopularScience() {
  const hero = useRef<HTMLElement>(null);
  return <>
    <section className="hero" ref={hero} onPointerMove={(event) => {
      if (event.pointerType !== 'mouse' || matchMedia(reduce).matches) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      hero.current?.style.setProperty('--shift-x', `${2 + (event.clientX - bounds.left) / bounds.width * 2}px`);
    }} onPointerLeave={() => hero.current?.style.removeProperty('--shift-x')}>
      <p className="caption-tag hero-tag"><span>跨院遷徙</span><span>ICU MORTALITY / KAGGLE</span></p>
      <h1 id="view-heading" tabIndex={-1} className="registered"><span data-line="用兩百家醫院學，">用兩百家醫院學，</span><br /><span data-line="去考另一家醫院">去考另一家醫院</span></h1>
      <p className="lede">我們用 eICU 訓練模型，再把它帶到 MIMIC，看看換一家醫院後，還能不能把高風險病人排在前面。</p>
      <Migration />
    </section>
    <AucDemo />
    <Chronicle />
    <section className="folio" aria-labelledby="reasons-heading">
      <div className="section-title"><h2 id="reasons-heading">為什麼很少一下跳 5～10 點？</h2>
        <p>選一張卡翻開，看看早期調參與後期微幅進步各受什麼影響。</p>
      </div>
      <div className="reasons">{reasons.map(([title, body], i) => <ReasonCard key={title} title={title} body={body} noise={i === 2} />)}</div>
    </section>
    <Ceiling />
    <Pipeline />
    <Leaderboard />
  </>;
}
