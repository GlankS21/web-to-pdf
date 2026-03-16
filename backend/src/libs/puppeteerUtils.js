import fs from 'fs';
import puppeteer from 'puppeteer-core';

const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

const getExecPath = () => {
  if (process.env.PUPPETEER_EXECUTABLE_PATH) return process.env.PUPPETEER_EXECUTABLE_PATH;
  if (process.platform === 'win32') {
    return [
      'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
      (process.env.LOCALAPPDATA || '') + '\\Google\\Chrome\\Application\\chrome.exe',
    ].find(p => fs.existsSync(p));
  }
  return '/usr/bin/chromium-found';
};

const BLOCKED_HOSTS = [
  // Google
  'accounts.google.com', 'apis.google.com',
  'www.google-analytics.com', 'analytics.google.com',
  'googletagmanager.com', 'www.googletagservices.com',
  'ssl.google-analytics.com', 'www.recaptcha.net', 'recaptcha.google.com',
  'www.gstatic.com', 'fonts.googleapis.com', 'fonts.gstatic.com',
  'maps.googleapis.com', 'translate.googleapis.com',
  // Social (blocked/slow in RU)
  'connect.facebook.net', 'www.facebook.com', 'graph.facebook.com',
  'platform.twitter.com', 'syndication.twitter.com', 'abs.twimg.com',
  'platform.instagram.com', 'www.instagram.com',
  // RU analytics/widgets
  'mc.yandex.ru', 'counter.yadro.ru',
  'top-fwz1.mail.ru', 'top.mail.ru',
  'code.jivosite.com', 'widget.jivosite.com',
  // Ads & trackers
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

export const withBrowser = async (fn, { extraArgs = [], viewport } = {}) => {
  const proxyUrl = process.env.PROXY_URL;
  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox', '--disable-setuid-sandbox',
      '--disable-dev-shm-usage', '--disable-gpu',
      '--font-render-hinting=none',
      ...(proxyUrl ? [`--proxy-server=${proxyUrl}`] : []),
      ...extraArgs,
    ],
    executablePath: getExecPath(),
  });
  try {
    const page = await browser.newPage();
    page.setDefaultTimeout(120_000);
    page.setDefaultNavigationTimeout(120_000);
    await page.setUserAgent(DEFAULT_UA);
    await page.setViewport({ width: viewport?.width ?? 1600, height: viewport?.height ?? 1200 });
    return await fn(browser, page);
  } finally {
    try { await browser.close(); } catch {}
  }
};

export const loadPage = async (page, url, { timeout = 60_000, fast = false, log } = {}) => {
  const _log = (msg) => { console.log(msg); log?.(msg); };

  await page.setRequestInterception(true);
  const pendingTimers = new Map();
  const handled = new WeakSet();
  page.on('request', req => {
    if (shouldBlock(req.url())) { req.abort(); return; }
    req.continue();
    const timer = setTimeout(() => {
      if (!handled.has(req)) {
        handled.add(req);
        req.abort().catch(() => {});
      }
    }, 8_000);
    pendingTimers.set(req, timer);
  });
  const onDone = req => {
    handled.add(req);
    const t = pendingTimers.get(req);
    if (t) { clearTimeout(t); pendingTimers.delete(req); }
  };
  page.on('requestfinished', onDone);
  page.on('requestfailed', onDone);

  // Step 1: Navigate
  try {
    await page.goto(url, { waitUntil: 'networkidle2', timeout: fast ? 15_000 : timeout });
    _log('[load] networkidle2');
  } catch {
    _log('[load] networkidle2 timeout, fallback to domcontentloaded');
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: fast ? 10_000 : timeout });
      _log('[load] domcontentloaded');
    } catch (e) {
      _log('[load] navigation failed: ' + e.message);
      throw e;
    }
  }

  // Step 2: Idle callback (skip in fast mode)
  if (!fast) {
    try {
      await page.evaluate(ms => new Promise(r => {
        const id = setTimeout(r, ms);
        if (typeof requestIdleCallback !== 'undefined')
          requestIdleCallback(() => { clearTimeout(id); r(); }, { timeout: ms });
      }), 4_000);
    } catch {}
  }

  // Step 3: Scroll page for lazy-loaded content (skip in fast mode)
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

  // Step 4: Wait for images & fonts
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

  // Step 5: RAF settle
  try {
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  } catch {}

  if (!fast) await new Promise(r => setTimeout(r, 600));
  _log('[load] done');
};

export const gotoPage = (page, url, opts) => loadPage(page, url, opts);
