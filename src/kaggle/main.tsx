/// <reference types="vite/client" />
import { useEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { PopularScience } from './PopularScience';
import { experiments, reports, type Chapter } from './assignments';
import './styles.css';

const menu = [
  { id: 'science', label: '科普' },
  { id: 'assignments', label: '作業分頁' },
  { id: 'writing', label: '怎麼寫' },
] as const;
type View = (typeof menu)[number]['id'];

function currentView() {
  return menu.find(({ id }) => location.hash === '#' + id)?.id ?? 'science';
}

function transition(update: () => void) {
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(() => flushSync(update));
  } else {
    update();
  }
}

const reportIds = ['摘要', '1', '2', '3', '4', '5', '6', '7', '文獻', 'A', 'B', 'C'];

function Tabs({ name, label, labels, selected, select, vertical = false }: {
  name: string;
  label: string;
  labels: string[];
  selected: number;
  select: (index: number) => void;
  vertical?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [desktop, setDesktop] = useState(() => matchMedia('(min-width: 50rem)').matches);

  useEffect(() => {
    if (!vertical) return;
    const layout = matchMedia('(min-width: 50rem)');
    const update = () => setDesktop(layout.matches);
    layout.addEventListener('change', update);
    return () => layout.removeEventListener('change', update);
  }, [vertical]);

  const upright = vertical && desktop;

  function handleKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = labels.length - 1; break;
      case 'ArrowUp':
      case 'ArrowLeft':
        if (upright !== (event.key === 'ArrowUp')) return;
        next = (index + labels.length - 1) % labels.length;
        break;
      case 'ArrowDown':
      case 'ArrowRight':
        if (upright !== (event.key === 'ArrowDown')) return;
        next = (index + 1) % labels.length;
        break;
      default: return;
    }
    event.preventDefault();
    select(next);
    ref.current?.querySelectorAll('button')[next]?.focus();
  }

  return <div ref={ref} className={vertical ? 'chapter-tabs' : 'work-tabs'} role="tablist"
    aria-label={label} aria-orientation={upright ? 'vertical' : 'horizontal'}>
    {labels.map((title, index) => <button type="button" key={title} role="tab"
      id={`${name}-tab-${index}`} aria-controls={`${name}-panel-${index}`}
      aria-selected={selected === index} tabIndex={selected === index ? 0 : -1}
      onKeyDown={(event) => handleKey(event, index)} onClick={() => select(index)}>{title}</button>)}
  </div>;
}

function ChapterBody({ chapter, index, name, selected }: { chapter: Chapter; index: number; name: string; selected: boolean }) {
  return <article role="tabpanel" id={`${name}-panel-${index}`} aria-labelledby={`${name}-tab-${index}`}
    tabIndex={selected ? 0 : -1} hidden={!selected} className="chapter-body">
    <h2>{chapter.label}</h2>
    <div className="writing-grid">
      <section><h3>這節要什麼</h3><ul>{chapter.requirements.map((item) => <li key={item}>{item}</li>)}</ul></section>
      <section><h3>怎麼寫</h3><ol>{chapter.steps.map((step) => <li key={step}>{step}</li>)}</ol>
        <p className="mistake"><strong>常見錯誤</strong>　{chapter.mistake}</p></section>
      <section><h3>我們目前有什麼</h3><span className="status" data-status={chapter.status}>{chapter.status}</span>
        <p>{chapter.evidence}</p><ul className="paths">{chapter.paths.map((path) => <li key={path}><code>{path}</code></li>)}</ul></section>
      <section><h3>示範寫法</h3><blockquote><strong>示範</strong><p>{chapter.example}</p></blockquote></section>
    </div>
  </article>;
}

function AssignmentBook({ chapters, name }: { chapters: Chapter[]; name: 'experiment' | 'report' }) {
  const [chapter, setChapter] = useState(0);
  const labels = chapters.map((item, i) => {
    if (name === 'experiment') return `§${i + 1}　${item.label}`;
    return /^[1-7]$/.test(reportIds[i]) ? `${reportIds[i]}　${item.label}` : item.label;
  });
  return <div className="assignment-layout">
    <Tabs name={name} label="章節" labels={labels} selected={chapter} select={(index) => transition(() => setChapter(index))} vertical />
    {chapters.map((item, index) => <ChapterBody key={item.label} chapter={item} name={name} index={index} selected={chapter === index} />)}
  </div>;
}

function Assignments() {
  const [work, setWork] = useState(0);
  return <section className="document-view">
    <div className="document-intro">
      <h1 id="view-heading" tabIndex={-1}>作業分頁</h1>
      <p>用章節找寫作步驟與手邊證據。兩份作業於 <time dateTime="2026-12-16">2026/12/16</time> 口頭報告當天繳交。</p>
    </div>
    <Tabs name="work" label="作業" labels={['作業一 · 實驗紀錄', '作業二 · 競賽報告']} selected={work} select={(index) => transition(() => setWork(index))} />
    {[{ name: 'experiment', list: experiments }, { name: 'report', list: reports }].map(({ name, list }, index) =>
      <div key={name} role="tabpanel" id={`work-panel-${index}`} aria-labelledby={`work-tab-${index}`} hidden={work !== index}>
        <AssignmentBook chapters={list} name={name === 'experiment' ? 'experiment' : 'report'} />
      </div>)}
  </section>;
}

const prompts = [
  ['§1.2 臨床背景', '在什麼決策情境下，高風險排序有幫助？跨院時有哪些量測可能改變？'],
  ['§1.3 個人目標', '你最想改善哪一項結果？用哪一組比較檢查？'],
  ['§2.4 EDA 發現', '哪個分布或缺失現象最影響你的判斷？怎麼確認？'],
  ['§3 前處理理由', '為何保留或排除該欄？在哪一批資料估計補值？'],
  ['§10 對話節錄', '哪段對話改變了你的做法？你如何查核後採用？'],
  ['§11 全章反思', '哪個結果推翻了原先的判斷？下次會怎麼設計對照？'],
];

function Writing() {
  return <article className="document-view writing-guide">
    <div className="document-intro"><h1 id="view-heading" tabIndex={-1}>兩份作業怎麼寫</h1>
      <p>先把實驗整理成可追查的紀錄，再從中選出能回答研究問題的證據。</p>
    </div>
    <div className="deliverable-pair">
      <section><h2>實驗紀錄</h2><p>按實驗保留問題、版本、變更、分數與檔案。失敗的對照也可以幫你在報告說明決策。</p></section>
      <section><h2>競賽報告</h2><p>把關鍵證據放進方法、結果與討論。用摘要交代研究問題、已確認的發現及限制。</p></section>
    </div>
    <section className="guide-section"><h2>從競賽截止到口頭報告</h2>
      <p>競賽期間為 <time dateTime="2026-10-26">2026/10/26</time> 至 <time dateTime="2026-12-06">12/06</time>。</p>
      <ol className="deadline">
        <li><time dateTime="2026-12-06">12/06</time><div><h3>競賽截止</h3><p>核對提交帳本、分數來源與最終候選。</p></div></li>
        <li><span>準備期間</span><div><h3>每天完成一個區塊</h3><p>先排作業一 §6 SHAP、§9 McNemar 等缺項，再用實驗紀錄寫方法、結果和討論，最後回填摘要。</p></div></li>
        <li><time dateTime="2026-12-16">12/16</time><div><h3>口頭報告與兩份作業繳交</h3><p>核對書面資料、簡報與提交紀錄的分數與版本。</p></div></li>
      </ol>
    </section>
    <section className="guide-section"><h2>寫作原則</h2>
      <ul><li>直接說明方法、觀察與比較條件。</li><li>將待驗證狀態集中在結果表或個別證據旁。</li><li>用 run ID、分折或分組分母讓讀者可回查。另列影響結論的限制。</li></ul>
    </section>
    <section className="guide-section"><h2>學生要親自寫的部分</h2>
      <dl className="prompts">{prompts.map(([part, question]) => <div key={part}><dt>{part}</dt><dd>{question}</dd></div>)}</dl>
    </section>
  </article>;
}

function App() {
  const [view, setView] = useState(currentView);

  function changeView(next: View) {
    transition(() => {
      setView(next);
      window.scrollTo(0, 0);
    });
  }

  useEffect(() => {
    const followHash = () => changeView(currentView());
    window.addEventListener('hashchange', followHash);
    return () => {
      window.removeEventListener('hashchange', followHash);
    };
  }, []);

  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) document.getElementById('view-heading')?.focus({ preventScroll: true });
    mounted.current = true;
  }, [view]);

  function navigate(event: MouseEvent<HTMLAnchorElement>, next: View) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (view === next) {
      window.scrollTo(0, 0);
      document.getElementById('view-heading')?.focus({ preventScroll: true });
      return;
    }
    history.pushState(null, '', '#' + next);
    changeView(next);
  }

  return <>
    <a className="skip" href="#main" onClick={(event) => {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }}>跳到內容</a>
    <header className="site-header"><div className="header-inner">
      <a className="hub-link" href={import.meta.env.BASE_URL}><span aria-hidden="true">↖</span> Study Hub</a>
      <nav aria-label="網站導覽">{menu.map((item) => <a key={item.id} href={'#' + item.id}
        aria-current={view === item.id ? 'page' : undefined} onClick={(event) => navigate(event, item.id)}>{item.label}</a>)}</nav>
    </div></header>
    <main id="main" tabIndex={-1}>
      {view === 'science' && <PopularScience />}
      {view === 'assignments' && <Assignments />}
      {view === 'writing' && <Writing />}
    </main>
    <footer><div><span>Kaggle 競賽編年史 · ICU 跨院死亡預測</span><a href={import.meta.env.BASE_URL}>返回 Study Hub <span aria-hidden="true">↗</span></a></div></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(<App />);
