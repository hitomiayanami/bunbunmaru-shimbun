/**
 * Bunbunmaru Shimbun PWA Enhancement Module (drop-in, non-destructive)
 * 部署方式：上传至 GitHub 仓库根目录，在 index.html 的 </body> 前加入：
 * <script src="pwa-enhance.js" defer></script>
 */
(function () {
  'use strict';

  const CITY_FLAGS = {
    '上海': '🇨🇳',
    '天津': '🇨🇳',
    '东京': '🇯🇵',
    '大阪': '🇯🇵',
    '名古屋': '🇯🇵',
    '福冈': '🇯🇵'
  };

  const SECTION_ICONS = {
    '今日中国新闻': '🇨🇳',
    '今日日本新闻': '🇯🇵',
    '今日全球政治新闻': '🌍',
    '今日全球经济新闻': '💹',
    '今日全球科技与影像器材': '💡',
    '精准医疗・分子生物学 IVD / CDx 速报': '🩺',
    '顶刊论文与前沿临床速览': '📄',
    '光影与器材手账': '📷',
    '中日社会风向标': '🧭',
    '明天值得关注的事件': '📅',
    '中日航线与出入境动态': '✈️',
    '近期书影与文化速递': '🎭',
    '周末生活・美食/特展推荐': '🗺️',
    '每日季语小百科': '🍃',
    '文々。小言': '✒️'
  };

  const SUMMARY_LABEL_ICONS = {
    '周末与假期': '📅',
    '汇率参考': '💱',
    '亚洲股市': '🌏',
    '欧美股市': '🇺🇸',
    '头版要点': '📰'
  };

  // 自有常驻图库路径映射（按需向仓库 assets/ 目录放入同名 WebP 即可生效）
  const LOCAL_ASSET_MAP = [
    { match: /丸之内|Marunouchi/i, src: './assets/city-tokyo-marunouchi.webp' },
    { match: /豫园|Yuyuan/i, src: './assets/city-shanghai-yuyuan.webp' },
    { match: /海河|古文化街/i, src: './assets/city-tianjin-haihe.webp' },
    { match: /御堂筋|大阪・光の饗宴/i, src: './assets/city-osaka-midosuji.webp' },
    { match: /名古屋站|名駅/i, src: './assets/city-nagoya-station.webp' },
    { match: /博多站|天神/i, src: './assets/city-fukuoka-hakata.webp' },
    { match: /东京国立博物馆|東博|初もうで/i, src: './assets/museum-tnm.webp' },
    { match: /京都国立博物馆|京博/i, src: './assets/museum-kyohaku.webp' },
    { match: /奈良国立博物馆|奈良博/i, src: './assets/museum-narahaku.webp' },
    { match: /九州国立博物馆|九博/i, src: './assets/museum-kyuhaku.webp' },
    { match: /上海博物馆|上博/i, src: './assets/museum-shanghaimuseum.webp' },
    { match: /中国国家博物馆|国博/i, src: './assets/museum-chnmuseum.webp' }
  ];

  function getAqiDot(value) {
    const n = Number(value);
    if (!Number.isFinite(n)) return '';
    if (n <= 50) return '🟢';
    if (n <= 100) return '🟡';
    if (n <= 150) return '🟠';
    if (n <= 200) return '🔴';
    if (n <= 300) return '🟣';
    return '🟤';
  }

  function getWeatherIcon(text) {
    if (/雪|暴雪|雨夹雪/.test(text)) return '❄️';
    if (/雷|强降雨|暴雨/.test(text)) return '⛈️';
    if (/转雨|小雨|阵雨|降水/.test(text) && !/无明显降水/.test(text)) return '🌦️';
    if (/雨/.test(text) && !/无明显降水/.test(text)) return '🌧️';
    if (/雾|霾/.test(text)) return '🌫️';
    if (/多云|阴/.test(text)) return '⛅';
    if (/晴/.test(text)) return '☀️';
    return '';
  }

  function prependOnce(el, icon) {
    if (!el || !icon || el.dataset.bunbunIconApplied === '1') return;
    const raw = (el.textContent || '').trim();
    if (raw.startsWith(icon)) {
      el.dataset.bunbunIconApplied = '1';
      return;
    }
    el.textContent = icon + ' ' + raw;
    el.dataset.bunbunIconApplied = '1';
  }

  function enhanceImages(root) {
    root.querySelectorAll('img').forEach((img) => {
      if (img.dataset.bunbunGuard === '1') return;
      img.dataset.bunbunGuard = '1';
      img.loading = 'lazy';
      img.referrerPolicy = 'no-referrer';

      const handleFail = () => {
        const wrapper = img.closest('figure, .media-box, .news-media, .special-media, .card-media') || img;
        wrapper.style.display = 'none';
      };

      img.addEventListener('error', handleFail, { once: true });

      if (img.complete && img.naturalWidth === 0) {
        handleFail();
      }
    });
  }

  function enhanceTextNodes(root) {
    root.querySelectorAll('h1, h2, h3, h4, .section-title, .summary-label, th, dt').forEach((el) => {
      const txt = (el.textContent || '').trim();
      if (SECTION_ICONS[txt]) {
        prependOnce(el, SECTION_ICONS[txt]);
      } else if (SUMMARY_LABEL_ICONS[txt]) {
        prependOnce(el, SUMMARY_LABEL_ICONS[txt]);
      } else if (CITY_FLAGS[txt]) {
        prependOnce(el, CITY_FLAGS[txt]);
      }
    });

    root.querySelectorAll('.weather-temp, .weather-status, .weather-icon-temp').forEach((el) => {
      if (el.dataset.bunbunWeatherApplied === '1') return;
      const icon = getWeatherIcon(el.textContent || '');
      if (icon) prependOnce(el, icon);
      el.dataset.bunbunWeatherApplied = '1';
    });

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const p = node.parentElement;
        if (!p || ['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE'].includes(p.tagName)) {
          return NodeFilter.FILTER_REJECT;
        }
        if (/AQI\s*(\d{1,3})/.test(node.nodeValue || '') && !/[🟢🟡🟠🔴🟣🟤]\s*AQI/.test(node.nodeValue || '')) {
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_SKIP;
      }
    });

    const targets = [];
    while (walker.nextNode()) targets.push(walker.currentNode);
    targets.forEach((node) => {
      node.nodeValue = node.nodeValue.replace(/((?:US\s*(?:EPA\s*)?)?AQI\s*(\d{1,3}))/g, (full, _whole, num) => {
        const dot = getAqiDot(num);
        return dot ? `${dot} ${full}` : full;
      });
    });
  }

  function enhanceBunbunDOM() {
    const root = document.body;
    if (!root) return;
    enhanceTextNodes(root);
    enhanceImages(root);
  }

  window.BunbunEnhance = {
    refresh: enhanceBunbunDOM,
    resolveLocalAsset(text) {
      const s = String(text || '');
      const hit = LOCAL_ASSET_MAP.find((entry) => entry.match.test(s));
      return hit ? hit.src : '';
    }
  };

  let timer = null;
  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(enhanceBunbunDOM, 60);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', schedule);
  } else {
    schedule();
  }

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
