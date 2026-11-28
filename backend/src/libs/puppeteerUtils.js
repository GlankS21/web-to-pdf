import fs from 'fs';
import puppeteerExtra from 'puppeteer-extra';
import StealthPlugin from 'puppeteer-extra-plugin-stealth';

puppeteerExtra.use(StealthPlugin());
const puppeteer = puppeteerExtra;

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

export const MAX_CONCURRENT_BROWSERS = Math.max(1, Number.parseInt(process.env.MAX_CONCURRENT_BROWSERS || '4', 10));
let activeBrowsers = 0;
const browserWaitQueue = [];

const SLOT_WAIT_TIMEOUT_MS = 25_000;

const acquireBrowserSlot = async () => {
  if (activeBrowsers < MAX_CONCURRENT_BROWSERS) {
    activeBrowsers += 1;
    return;
  }

  await Promise.race([
    new Promise(resolve => browserWaitQueue.push(resolve)),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Server is busy — all browser slots occupied. Please try again shortly.')), SLOT_WAIT_TIMEOUT_MS)
    ),
  ]);
  activeBrowsers += 1;
};

const releaseBrowserSlot = () => {
  activeBrowsers = Math.max(0, activeBrowsers - 1);
  const next = browserWaitQueue.shift();
  if (next) next();
};

const getExecPath = () => {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  if (process.platform === 'win32') {
    return [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      (process.env.LOCALAPPDATA || '') + '\\Google\\Chrome\\Application\\chrome.exe',
    ].find(p => fs.existsSync(p));
  }
  return '/usr/bin/google-chrome-stable';
};

const BLOCKED_HOSTS = [
  'accounts.google.com', 'apis.google.com',
  'www.google-analytics.com', 'analytics.google.com',
  'googletagmanager.com', 'www.googletagservices.com',
  'ssl.google-analytics.com', 'www.recaptcha.net', 'recaptcha.google.com',
  'www.gstatic.com',
  'maps.googleapis.com', 'translate.googleapis.com',
  'connect.facebook.net', 'www.facebook.com', 'graph.facebook.com',
  'platform.twitter.com', 'syndication.twitter.com', 'abs.twimg.com',
  'platform.instagram.com', 'www.instagram.com',
  'mc.yandex.ru', 'counter.yadro.ru',
  'top-fwz1.mail.ru', 'top.mail.ru',
  'code.jivosite.com', 'widget.jivosite.com',
  'pagead2.googlesyndication.com', 'tpc.googlesyndication.com',
  'doubleclick.net', 'ad.doubleclick.net',
  'cdn.amplitude.com', 'cdn.segment.com',
  'sentry.io', 'browser.sentry-cdn.com',
];

const shouldBlock = (url) => {
  try {
    const host = new URL(url).hostname;
    return BLOCKED_HOSTS.some(b => host === b || host.endsWith('.' + b));
  } catch { return false; }
};

export const launchBrowser = async ({ extraArgs = [] } = {}) => {
  await acquireBrowserSlot();

  const proxyUrl = process.env.PROXY_URL;
  try {
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox', '--disable-setuid-sandbox',
        '--disable-dev-shm-usage', '--disable-gpu',
        '--font-render-hinting=none',
        '--disable-blink-features=AutomationControlled',
        '--disable-infobars',
        ...(proxyUrl ? [`--proxy-server=${proxyUrl}`] : []),
        ...extraArgs,
      ],
      executablePath: getExecPath(),
      ignoreDefaultArgs: ['--enable-automation'],
    });

    let slotReleased = false;
    const releaseOnce = () => {
      if (slotReleased) return;
      slotReleased = true;
      releaseBrowserSlot();
    };

    const originalClose = browser.close.bind(browser);
    browser.close = async (...args) => {
      try {
        return await originalClose(...args);
      } finally {
        releaseOnce();
      }
    };

    browser.__releaseSlot = releaseOnce;
    return browser;
  } catch (error) {
    releaseBrowserSlot();
    throw error;
  }
};

export const createPage = async (browser, { viewport } = {}) => {
  const page = await browser.newPage();
  page.setDefaultTimeout(120_000);
  page.setDefaultNavigationTimeout(120_000);
  await page.setUserAgent(DEFAULT_UA);
  await page.setViewport({ width: viewport?.width ?? 1600, height: viewport?.height ?? 1200 });
  return page;
};

export const withBrowser = async (fn, { extraArgs = [], viewport } = {}) => {
  const browser = await launchBrowser({ extraArgs });
  try {
    const page = await createPage(browser, { viewport });
    return await fn(browser, page);
  } finally {
    try {
      await Promise.race([
        browser.close(),
        new Promise((_, reject) => setTimeout(() => reject(new Error('browser.close timeout')), 5_000)),
      ]);
    } catch {
      try {
        const proc = browser.process?.();
        if (proc && !proc.killed) proc.kill('SIGKILL');
      } catch {}
      browser.__releaseSlot?.();
    }
  }
};

const NETWORKIDLE_TIMEOUT_MS = 22_000;

export const loadPage = async (page, url, { timeout = 60_000, fast = false, log } = {}) => {
  const _log = (msg) => { console.log(msg); log?.(msg); };

  await page.setRequestInterception(true);
  page.on('request', req => {
    if (shouldBlock(req.url())) { req.abort(); return; }
    req.continue();
  });

  try {
    await page.goto(url, { waitUntil: fast ? 'load' : 'networkidle2', timeout: fast ? 25_000 : NETWORKIDLE_TIMEOUT_MS });
    _log(fast ? '[load] load' : '[load] networkidle2');
  } catch {
    _log('[load] timeout, fallback to domcontentloaded');
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: fast ? 20_000 : Math.min(timeout, 25_000) });
      _log('[load] domcontentloaded');
    } catch (e) {
      _log('[load] navigation failed: ' + e.message);
      throw e;
    }
  }

  if (!fast) {
    try {
      await page.evaluate(ms => new Promise(r => {
        const id = setTimeout(r, ms);
        if (typeof requestIdleCallback !== 'undefined')
          requestIdleCallback(() => { clearTimeout(id); r(); }, { timeout: ms });
      }), 4_000);
    } catch {}
  }

  if (!fast) {
    _log('[load] scrolling...');
    try {
      await page.evaluate(async () => {
        await new Promise(r => {
          let last = -1;
          const step = () => {
            window.scrollBy(0, window.innerHeight);
            if (window.scrollY === last) { window.scrollTo(0, 0); r(); return; }
            last = window.scrollY;
            setTimeout(step, 300);
          };
          step();
        });
      });
    } catch {}
  }

  _log('[load] waiting for resources...');
  try {
    await Promise.race([
      page.evaluate(() => Promise.allSettled([
        ...Array.from(document.images).filter(img => !img.complete)
          .map(img => new Promise(r => { img.onload = r; img.onerror = r; })),
        document.fonts?.ready ?? Promise.resolve(),
      ])),
      new Promise(r => setTimeout(r, fast ? 3_000 : 8_000)),
    ]);
  } catch {}

  try {
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  } catch {}

  if (!fast) await new Promise(r => setTimeout(r, 600));

  // Detect anti-bot / Cloudflare block pages
  const blocked = await page.evaluate(() => {
    const title = (document.title || '').toLowerCase();
    const body = document.body?.innerText || '';
    return (
      title.includes('just a moment') ||
      title.includes('attention required') ||
      title.includes('access denied') ||
      !!document.querySelector('#cf-wrapper, #challenge-form, .cf-error-code') ||
      body.includes('This content is blocked') ||
      body.includes('Enable JavaScript and cookies to continue')
    );
  }).catch(() => false);
  if (blocked) throw new Error('SITE_BLOCKED: The target website blocked access from this server (anti-bot / Cloudflare protection). Try a different URL or use a proxy.');

  _log('[load] done');
};

export const gotoPage = (page, url, opts) => loadPage(page, url, opts);

// ========== Tiện ích thời gian ==========
export const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// ========== Scroll toàn trang để trigger lazy-loaded content ==========
export const autoScroll = async (page) => {
  await Promise.race([
    page.evaluate(async () => {
      await new Promise((resolve) => {
        let total = 0;
        const step = Math.floor((window.innerHeight || 600) * 0.8) || 300;
        const timer = setInterval(() => {
          window.scrollBy(0, step);
          total += step;
          if (total >= document.body.scrollHeight) {
            clearInterval(timer);
            window.scrollTo(0, 0);
            resolve();
          }
        }, 120);
        setTimeout(() => { clearInterval(timer); window.scrollTo(0, 0); resolve(); }, 14_000);
      });
    }),
    waitMs(15_000),
  ]).catch(() => {});
};

// ========== Đợi ảnh pending sau scroll ==========
export const waitForImages = async (page) => {
  await Promise.race([
    page.evaluate(() => {
      const pending = Array.from(document.images).filter(img => !img.complete);
      if (!pending.length) return;
      return Promise.all(pending.map(img => new Promise(r => { img.onload = img.onerror = r; })));
    }),
    waitMs(8_000),
  ]).catch(() => {});
};

// ========== Capture HTML trang để dùng trong iframe preview ==========
export const capturePageHtml = async (page, url, { log = console.log } = {}) => {
  log(`[capture] ${url}`);
  await gotoPage(page, url, { log });

  await page.evaluate((baseUrl) => {
    document.querySelectorAll('base').forEach((el) => el.remove());
    const base = document.createElement('base');
    base.href = baseUrl;
    document.head.insertBefore(base, document.head.firstChild);
  }, url).catch(() => {});

  // Inline all external stylesheets so iframe srcDoc renders correctly without CORS
  await page.evaluate(async () => {
    const linkEls = Array.from(document.querySelectorAll('link[rel="stylesheet"][href]'));
    for (const link of linkEls) {
      try {
        const href = link.href;
        if (!href || href.startsWith('data:') || href.startsWith('blob:')) continue;
        const resp = await fetch(href, { credentials: 'same-origin' });
        if (!resp.ok) continue;
        const css = await resp.text();
        const style = document.createElement('style');
        style.setAttribute('data-href', href);
        style.textContent = css;
        link.replaceWith(style);
      } catch {}
    }
  }).catch(() => {});

  await page.evaluate(async () => {
    const toDataUrl = (blob) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });

    const fontRules = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSFontFaceRule) fontRules.push(rule.cssText);
        }
      } catch {}
    }

    if (!fontRules.length) return;

    const inlined = [];
    for (const rule of fontRules) {
      let css = rule;
      const matches = [...rule.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)];
      for (const [full, rawUrl] of matches) {
        if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) continue;
        try {
          const abs = new URL(rawUrl, document.baseURI).href;
          const resp = await fetch(abs);
          if (!resp.ok) continue;
          const blob = await resp.blob();
          const dataUrl = await toDataUrl(blob);
          css = css.replace(full, `url('${dataUrl}')`);
        } catch {}
      }
      inlined.push(css);
    }

    if (!inlined.length) return;
    let style = document.getElementById('__preview_inlined_fonts__');
    if (!style) {
      style = document.createElement('style');
      style.id = '__preview_inlined_fonts__';
      document.head.appendChild(style);
    }
    style.textContent = inlined.join('\n');
  }).catch(() => {});

  await page.evaluate(() => document.fonts?.ready || Promise.resolve()).catch(() => {});

  return page.content();
};
