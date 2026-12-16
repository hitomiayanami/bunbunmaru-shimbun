let allIssues = [];
let issueDateSet = new Set();
let currentDateStr = null;
let currentIssue = null;
let activePageIdx = 0;
let calViewYear = 2026;
let calViewMonth = 11; // 0-indexed

const paperContent = document.getElementById('paper-content');
const desktopTabs = document.getElementById('desktop-tabs');
const mobileTabs = document.getElementById('mobile-tabs');
const notifyBtn = document.getElementById('notify-btn');

const prevIssueBtn = document.getElementById('prev-issue-btn');
const nextIssueBtn = document.getElementById('next-issue-btn');
const calendarOpenBtn = document.getElementById('calendar-open-btn');
const currentIssueLabel = document.getElementById('current-issue-label');
const archiveOpenBtn = document.getElementById('archive-open-btn');

const calendarModal = document.getElementById('calendar-modal');
const calPrevMonthBtn = document.getElementById('cal-prev-month');
const calNextMonthBtn = document.getElementById('cal-next-month');
const calMonthLabel = document.getElementById('cal-month-label');
const calGrid = document.getElementById('cal-grid');

const archiveModal = document.getElementById('archive-modal');
const archiveSearchInput = document.getElementById('archive-search-input');
const archiveList = document.getElementById('archive-list');

async function init() {
  registerSW();
  setupNotifyButton();
  setupModals();

  try {
    let idxData;
    try {
      const idxRes = await fetch('./issues/index.json');
      idxData = await idxRes.json();
    } catch (_) {
      if (window.__FALLBACK_INDEX__) {
        idxData = window.__FALLBACK_INDEX__;
      } else {
        throw new Error('无法读取期数索引');
      }
    }

    // Sort descending by date (newest first)
    allIssues = [...(idxData.issues || [])].sort((a, b) => b.date.localeCompare(a.date));
    issueDateSet = new Set(allIssues.map((i) => i.date));

    prevIssueBtn.addEventListener('click', () => stepIssue(1));  // older
    nextIssueBtn.addEventListener('click', () => stepIssue(-1)); // newer

    const latestDate = idxData.latest || (allIssues[0] && allIssues[0].date);
    if (!latestDate) throw new Error('期数索引为空');
    await loadIssue(latestDate);
  } catch (err) {
    paperContent.innerHTML = `<p>加载期数索引失败：${err.message}</p>`;
  }
}

function stepIssue(delta) {
  const idx = allIssues.findIndex((i) => i.date === currentDateStr);
  if (idx === -1) return;
  const target = allIssues[idx + delta];
  if (target) loadIssue(target.date);
}

function updateIssueSwitcherUI() {
  const idx = allIssues.findIndex((i) => i.date === currentDateStr);
  const meta = allIssues[idx];
  currentIssueLabel.textContent = meta ? meta.label : (currentIssue?.editionTitle || currentDateStr || '');
  // allIssues is sorted newest -> oldest
  nextIssueBtn.disabled = idx <= 0;
  prevIssueBtn.disabled = idx === -1 || idx >= allIssues.length - 1;
}

async function loadIssue(dateStr) {
  try {
    let issueData;
    try {
      const res = await fetch(`./issues/${dateStr}.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      issueData = await res.json();
    } catch (_) {
      if (window.__FALLBACK_ISSUES__ && window.__FALLBACK_ISSUES__[dateStr]) {
        issueData = window.__FALLBACK_ISSUES__[dateStr];
      } else {
        throw new Error(`无法读取 ${dateStr}`);
      }
    }
    currentDateStr = dateStr;
    currentIssue = issueData;
    activePageIdx = 0;

    const [y, m] = dateStr.split('-').map(Number);
    if (y && m) {
      calViewYear = y;
      calViewMonth = m - 1;
    }

    updateIssueSwitcherUI();
    renderTabs();
    renderActivePage();
  } catch (err) {
    paperContent.innerHTML = `<p>加载 ${dateStr} 报纸失败：${err.message}</p>`;
  }
}

function renderTabs() {
  if (!currentIssue) return;
  const makeButtons = (useFull) =>
    currentIssue.pages
      .map(
        (p, idx) =>
          `<button class="tab-btn ${idx === activePageIdx ? 'active' : ''}" data-idx="${idx}">${
            useFull ? p.fullLabel : p.tabLabel
          }</button>`
      )
      .join('');

  desktopTabs.innerHTML = makeButtons(true);
  mobileTabs.innerHTML = makeButtons(false);

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activePageIdx = Number(btn.dataset.idx);
      renderTabs();
      renderActivePage();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
}

function renderMediaFigure(imageURL, imageCaption, wrapperClass) {
  if (!imageURL) return '';
  const safeCaption = imageCaption || '';
  return `
    <figure class="${wrapperClass}">
      <img src="${imageURL}" alt="${safeCaption}" loading="lazy" referrerpolicy="no-referrer" onerror="this.closest('figure').remove()" />
      ${safeCaption ? `<figcaption class="media-caption">${safeCaption}</figcaption>` : ''}
    </figure>
  `;
}

function renderSection(sec) {
  const itemsHtml = sec.items
    .map((item) => {
      const srcLink =
        item.sourceName && item.sourceURL
          ? `<a class="source-link" href="${item.sourceURL}" target="_blank" rel="noopener">[${item.sourceName}]</a>`
          : item.sourceName
          ? `<span class="source-link">[${item.sourceName}]</span>`
          : '';
      const mediaHtml = renderMediaFigure(item.imageURL, item.imageCaption, 'news-media');
      return `
        <div class="news-item">
          ${mediaHtml}
          <h3 class="news-item-title">▪ ${item.title}</h3>
          <p class="news-item-body">${item.body}${srcLink}</p>
        </div>
      `;
    })
    .join('');

  return `
    <section>
      <div class="section-bar ${sec.theme}">${sec.title}</div>
      <div class="news-grid ${sec.layout}">${itemsHtml}</div>
    </section>
  `;
}

function renderActivePage() {
  if (!currentIssue) return;
  const page = currentIssue.pages[activePageIdx];
  let html = '';

  if (activePageIdx === 0) {
    const summaryHtml = currentIssue.summaryRows
      .map(
        (r) =>
          `<div class="summary-label">${r.label}</div><div class="summary-value">${r.value}</div>`
      )
      .join('');

    const weatherHtml = currentIssue.weatherCities
      .map(
        (c) => `
        <a class="weather-card" href="${c.url}" target="_blank" rel="noopener">
          <div class="weather-top">
            <span class="weather-city">${c.name}</span>
            <span class="weather-temp">${c.iconTemp}</span>
          </div>
          <div class="weather-meta">${c.meta}</div>
          <div class="weather-advice">${c.advice}</div>
        </a>
      `
      )
      .join('');

    const sp = currentIssue.specialReport;
    const spSources = sp.sources
      .map(
        (s) =>
          `<a class="source-link" href="${s.url}" target="_blank" rel="noopener">[${s.name}]</a>`
      )
      .join(' ');
    const spMediaHtml = renderMediaFigure(sp.imageURL, sp.imageCaption, 'special-media');

    html += `
      <div class="masthead-wrap">
        <div class="masthead-left">
          <h1 class="edition-date">${currentIssue.editionTitle} 第一面</h1>
          <div class="summary-grid">${summaryHtml}</div>
        </div>
        <div class="masthead-box" aria-hidden="true">
          <div class="masthead-inner">
            <div class="masthead-chars">文々。新聞</div>
            <div class="masthead-seal">文々</div>
          </div>
        </div>
      </div>

      <section>
        <div class="section-bar navy">${currentIssue.weatherSectionTitle}</div>
        <div class="weather-grid">${weatherHtml}</div>
      </section>

      <section>
        <div class="section-bar crimson">${sp.title}</div>
        <div class="special-wrap ${sp.imageURL ? 'has-media' : ''}">
          ${spMediaHtml}
          <p class="special-body">${sp.body} ${spSources}</p>
        </div>
      </section>
    `;
  } else {
    html += `<h1 class="edition-date">${currentIssue.editionTitle} ${page.tabLabel}</h1>`;
  }

  html += page.sections.map(renderSection).join('');

  if (page.xiaoyan) {
    html += `
      <aside class="xiaoyan-box">
        <h2 class="xiaoyan-title">${page.xiaoyan.title}</h2>
        <p class="xiaoyan-body">${page.xiaoyan.body}</p>
      </aside>
    `;
  }

  html += `
    <footer class="paper-footer">
      <span>文々。新聞｜${currentIssue.editionTitle}｜US EPA AQI 标准</span>
      <span>第 ${activePageIdx + 1} / ${currentIssue.pages.length} 版</span>
    </footer>
  `;

  paperContent.innerHTML = html;
}

/* Modals: Calendar & Archive */
function setupModals() {
  calendarOpenBtn.addEventListener('click', () => {
    renderCalendar();
    calendarModal.hidden = false;
  });

  archiveOpenBtn.addEventListener('click', () => {
    archiveSearchInput.value = '';
    renderArchive('');
    archiveModal.hidden = false;
    setTimeout(() => archiveSearchInput.focus(), 50);
  });

  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.getElementById(btn.dataset.closeModal).hidden = true;
    });
  });

  [calendarModal, archiveModal].forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.hidden = true;
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      calendarModal.hidden = true;
      archiveModal.hidden = true;
    }
  });

  calPrevMonthBtn.addEventListener('click', () => {
    calViewMonth -= 1;
    if (calViewMonth < 0) {
      calViewMonth = 11;
      calViewYear -= 1;
    }
    renderCalendar();
  });

  calNextMonthBtn.addEventListener('click', () => {
    calViewMonth += 1;
    if (calViewMonth > 11) {
      calViewMonth = 0;
      calViewYear += 1;
    }
    renderCalendar();
  });

  archiveSearchInput.addEventListener('input', (e) => {
    renderArchive(e.target.value.trim());
  });
}

function renderCalendar() {
  calMonthLabel.textContent = `${calViewYear}年${calViewMonth + 1}月`;
  const firstDay = new Date(calViewYear, calViewMonth, 1);
  // Convert Sun=0..Sat=6 to Mon=0..Sun=6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();

  let cellsHtml = '';
  for (let i = 0; i < startOffset; i++) {
    cellsHtml += `<div class="cal-cell empty"></div>`;
  }

  const mm = String(calViewMonth + 1).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, '0');
    const dateStr = `${calViewYear}-${mm}-${dd}`;
    const hasIssue = issueDateSet.has(dateStr);
    const isActive = dateStr === currentDateStr;
    if (hasIssue) {
      cellsHtml += `<button class="cal-cell available ${isActive ? 'active' : ''}" data-date="${dateStr}">${d}</button>`;
    } else {
      cellsHtml += `<div class="cal-cell disabled">${d}</div>`;
    }
  }

  calGrid.innerHTML = cellsHtml;
  calGrid.querySelectorAll('.cal-cell.available').forEach((btn) => {
    btn.addEventListener('click', () => {
      calendarModal.hidden = true;
      loadIssue(btn.dataset.date);
    });
  });
}

function renderArchive(query) {
  const q = query.toLowerCase();
  const filtered = allIssues.filter(
    (iss) => !q || iss.date.includes(q) || iss.label.toLowerCase().includes(q)
  );

  if (filtered.length === 0) {
    archiveList.innerHTML = `<div class="archive-empty">未找到匹配的期数</div>`;
    return;
  }

  // Group by YYYY-MM
  const groups = new Map();
  filtered.forEach((iss) => {
    const ym = iss.date.slice(0, 7);
    if (!groups.has(ym)) groups.set(ym, []);
    groups.get(ym).push(iss);
  });

  let html = '';
  let groupIdx = 0;
  groups.forEach((items, ym) => {
    const [y, m] = ym.split('-');
    const collapsed = !q && groupIdx > 0 ? 'collapsed' : '';
    const rowsHtml = items
      .map(
        (iss) => `
        <button class="archive-item-btn ${iss.date === currentDateStr ? 'active' : ''}" data-date="${iss.date}">
          <span>${iss.label}</span>
          <span>${iss.date === currentDateStr ? '当前阅读' : '查看 ›'}</span>
        </button>
      `
      )
      .join('');

    html += `
      <div class="archive-group ${collapsed}">
        <button class="archive-group-header" type="button">
          <span>${y}年${Number(m)}月</span>
          <span class="archive-group-count">${items.length} 期</span>
        </button>
        <div class="archive-group-items">${rowsHtml}</div>
      </div>
    `;
    groupIdx++;
  });

  archiveList.innerHTML = html;

  archiveList.querySelectorAll('.archive-group-header').forEach((hdr) => {
    hdr.addEventListener('click', () => {
      hdr.parentElement.classList.toggle('collapsed');
    });
  });

  archiveList.querySelectorAll('.archive-item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      archiveModal.hidden = true;
      loadIssue(btn.dataset.date);
    });
  });
}

function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

function setupNotifyButton() {
  if (!('Notification' in window)) {
    notifyBtn.textContent = '🔕 不支持通知';
    notifyBtn.disabled = true;
    return;
  }
  const updateState = () => {
    if (Notification.permission === 'granted') {
      notifyBtn.textContent = '🔔 通知已开启';
      notifyBtn.classList.add('enabled');
    } else if (Notification.permission === 'denied') {
      notifyBtn.textContent = '🔕 通知被禁用';
    } else {
      notifyBtn.textContent = '🔔 开启出报通知';
    }
  };
  updateState();

  notifyBtn.addEventListener('click', async () => {
    const perm = await Notification.requestPermission();
    updateState();
    if (perm === 'granted') {
      new Notification('文々。新聞｜通知测试成功', {
        body: '后续接入云端 Push 服务后，每日出报将自动推送到此设备。',
        icon: './icons/icon.svg'
      });
    }
  });
}

init();
