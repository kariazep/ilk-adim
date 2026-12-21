// Masaüstü ekran ve düğme taramalarının ortak parçaları (Y7-7 kartı P3, G14, A4). Web dönemindeki
// `apps/web/scripts/ui-tarama.mjs` ve `buton-tarama.mjs` araçlarının ölçüm işlevleri (`OLCUM`, `ENVANTER`, `HATA_TARA`,
// `ANLIK`, `PANEL_DURUMU`) ve tıklama yasak listeleri buraya taşındı; ölçümler değişmedi. Taşınmayanlar: giriş, taban
// adres, telefon / tablet boyu ve dokunmatik emülasyonu (pencere en az 1024 × 640).
//
// Ortam: `TARAMA_TEMA` (`acik` varsayılan, `koyu`) ve `TARAMA_CIKTI` (varsayılan `.bin/tarama-cikti/<araç>`; göreli yol
// `apps/desktop`a göre çözülür, klasör git dışıdır). Pencere gerçek boyuta getirilir (`BrowserWindow.setContentSize`),
// tema kaydı sayfa betiklerinden önce okunan `anaokulu_tema` anahtarına yazılır (apps/web `src/lib/theme.ts`
// `TEMA_ANAHTARI`, `public/theme-init.js`).
import { expect, type ElectronApplication, type Page } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { KILIT_METIN, MASAUSTU_KOKU, kilitBasligi } from '../yardimci/uygulama.ts';

export const KOKEN = 'app://ilkadim';
export const TEMA_ANAHTARI = 'anaokulu_tema';

export type Tema = 'acik' | 'koyu';

/** Kart G14: yalnız iki pencere boyu. */
export const PENCERELER = [
  { w: 1024, h: 640 },
  { w: 1280, h: 800 },
] as const;

export function temaOku(): Tema {
  const deger = process.env.TARAMA_TEMA ?? 'acik';
  if (deger !== 'acik' && deger !== 'koyu') throw new Error(`Geçersiz TARAMA_TEMA: "${deger}" (geçerli: acik, koyu)`);
  return deger;
}

/** Aracın çıktı klasörü (yoksa kurulur). */
export function ciktiDizini(arac: string): string {
  const dizin = path.resolve(MASAUSTU_KOKU, process.env.TARAMA_CIKTI ?? path.join('.bin', 'tarama-cikti', arac));
  fs.mkdirSync(dizin, { recursive: true });
  return dizin;
}

export const slug = (rota: string): string =>
  (rota.replace(/^\//, '').replace(/[/?=&]/g, '_') || 'index').replace(/[0-9a-f-]{36}/, 'id');

/** Ana pencerenin içerik alanını verilen boya getirir; sayfanın gördüğü boy eşleşene dek bekler. */
export async function pencereBoyutu(uygulama: ElectronApplication, sayfa: Page, w: number, h: number): Promise<void> {
  await uygulama.evaluate(
    ({ BrowserWindow }, b) => {
      const pencere = BrowserWindow.getAllWindows().find((p) => !p.isDestroyed() && p.webContents.getURL().startsWith('app://'));
      if (pencere === undefined) throw new Error('ana pencere bulunamadı');
      if (pencere.isMaximized()) pencere.unmaximize();
      if (pencere.isFullScreen()) pencere.setFullScreen(false);
      pencere.setContentSize(b.w, b.h);
    },
    { w, h },
  );
  await expect
    .poll(() => sayfa.evaluate(() => `${window.innerWidth}x${window.innerHeight}`), { timeout: 10_000 })
    .toBe(`${w}x${h}`);
}

/** Tema kaydını yazar; sonraki her yükleme onu ilk boyamada okur. */
export async function temaKur(sayfa: Page, tema: Tema): Promise<void> {
  await sayfa.evaluate(([anahtar, t]) => window.localStorage.setItem(anahtar, t), [TEMA_ANAHTARI, tema] as const);
}

export async function temaUygulandiMi(sayfa: Page, tema: Tema): Promise<boolean> {
  const koyu = await sayfa.evaluate(() => document.documentElement.classList.contains('dark'));
  return koyu === (tema === 'koyu');
}

let imlecSira = 0;
/**
 * Boşta kilidi (Y6-6) uygulamanın kullanımını preload'un dinlediği gerçek giriş olaylarıyla ölçer; `goto` ve
 * `evaluate` olay üretmez. Her adımda imleç kıpırdatılır ki uzun tarama kilit ekranına düşmesin.
 */
export async function etkinlik(sayfa: Page): Promise<void> {
  imlecSira = (imlecSira + 1) % 2;
  await sayfa.mouse.move(2 + imlecSira, 2);
}

/**
 * Sayfa durulana dek bekler: ağ boşalır, iskelet kalmaz ve art arda iki anlık görüntü aynıdır. Sabit bekleme yoktur;
 * süre dolarsa (sayfada sürekli değişen öğe) sessizce geçilir.
 */
export async function durul(sayfa: Page, zaman = 4000): Promise<void> {
  await sayfa.waitForLoadState('networkidle', { timeout: zaman }).catch(() => undefined);
  let onceki = '';
  await expect
    .poll(
      async () => {
        const simdi = JSON.stringify(
          await sayfa.evaluate(() => {
            const ana = document.querySelector('main') ?? document.body;
            return [
              location.pathname + location.search,
              (ana.textContent ?? '').length,
              document.querySelectorAll('main .animate-pulse, main [data-slot="skeleton"]').length,
              document.querySelectorAll('[role="dialog"],[role="alertdialog"],[role="menu"],[data-radix-popper-content-wrapper]').length,
            ];
          }),
        );
        const ayni = simdi === onceki && !/,[1-9]\d*,\d+\]$/.test(simdi);
        onceki = simdi;
        return ayni;
      },
      { timeout: zaman, intervals: [150, 200, 300] },
    )
    .toBe(true)
    .catch(() => undefined);
}

/** Adrese gider; herhangi bir birinci düzey başlık görünene ve sayfa durulana dek bekler. Kilit ekranına düşerse hata. */
export async function yukle(sayfa: Page, rota: string): Promise<void> {
  await etkinlik(sayfa);
  await sayfa.goto(`${KOKEN}${rota}`, { waitUntil: 'domcontentloaded' });
  await sayfa.locator('h1').first().waitFor({ state: 'visible', timeout: 30_000 });
  await durul(sayfa);
  if (await kilitBasligi(sayfa).isVisible()) throw new Error(`uygulama kilitlendi (${rota})`);
}

/** Listedeki ilk kimlikli bağlantının adresi (web aracındaki `idBul` / `linkBul`). */
export async function baglantiBul(sayfa: Page, listeRota: string, onek: string): Promise<string | null> {
  await yukle(sayfa, listeRota);
  return sayfa.evaluate(
    (p) =>
      [...document.querySelectorAll(`a[href^="${p}"]`)]
        .map((x) => x.getAttribute('href') ?? '')
        .find((h) => /\/[0-9a-f-]{36}(\/|$)/.test(h)) ?? null,
    onek,
  );
}

// ───────────────────────────────── tıklama yasak listeleri (buton-tarama.mjs; Y7-7: "Şimdi kilitle" eklendi)

// Tıklanmayacak düğme adları (mutasyon / oturum / geri dönüşsüz). Yalnız olay bağlayıcısı yönünden yoklanır ve
// "atlandı" listesine yazılır.
const DENY =
  /çıkış|oturumu kapat|\bsil\b|silinsin|silme|kaldır|arşivle|askıya|sonlandır|kilit|töreni|başlat|iptal et|vazgeç|mfa|iki aşamalı|şifre|parola|hesab|yayınla|yayından|bakım|uygula|devri|devret|içe aktar|dışa aktar|excel|indir|gönder|onayla|reddet|tamamla|bitir|sıfırla|temizle|\bkur\b|doğrula|davet|çağır|dönüştür|aktif et|pasif|kapat|kaydet|güncelle|değiştir|paylaş|yükle|işaretle|ata\b|çıkar|taşı|geri al|ertele|erteleme|imzal|teslim|düzelt|sonuçlandır|sil ve|kabul|çöz|hatırlat|ai ile|taslak oluştur|tekrar dene/i;

// Dar mod: yalnız SON sözcüğü emir kipi mutasyon fiili olan adlar + çıkış + evrak matrisi durum hücreleri.
const DENY_DAR =
  /(?:^|\s)(sil|kaldır|arşivle|al|sonlandır|kilitle|başlat|onayla|reddet|uygula|devret|yayınla|gönder|kaydet|ata|çıkar|pasifleştir|et|değiştir|sıfırla|etkinleştir|kapat|yap|yükle|aktar|taşı|işaretle|ver|bitir|tamamla|çek|imzala|dönüştür|çağır|ertele|iptal|kur|temizle|devam)$|çıkış|(edildi|bekleniyor|onaylandı|istendi)$|\bmfa\b|iki aşamalı|şifre sıfırlama|hesabı sil|töreni|kilidi/;

// Her iki modda tıklanmayan adlar: oturumu kilitleyip taramayı kilit ekranına düşürür.
const HER_ZAMAN_YASAK = [KILIT_METIN.simdiKilitle.toLocaleLowerCase('tr')];

export function denyMi(ad: string, mod: 'genis' | 'dar'): boolean {
  const a = ad.toLocaleLowerCase('tr').trim();
  if (HER_ZAMAN_YASAK.includes(a)) return true;
  return mod === 'dar' ? DENY_DAR.test(a) : DENY.test(a);
}

// ───────────────────────────────── sayfa içi ölçümler (sayfada koşar: `sayfa.evaluate(...)`)

export interface Olcum {
  hOverflow: boolean;
  scrollWidth: number;
  scrollHeight: number;
  overflowEls: string[];
  smallCount: number;
  smallCritical: number;
  small: string[];
  fonts: Record<string, number>;
  tiny: string[];
  h1s: string[];
  headings: string[];
  noName: string[];
  imgNoAlt: number;
  pageDesc: string | null;
  uppercase: string[];
  asideGorunur: boolean;
  kirpilanEylem: number;
  kirpilanOrnek: string[];
  seviyeAtlama: number;
  seviyeAtlamaOrnek: string | null;
  mainAltKenar: number | null;
}

// ui-tarama.mjs `OLCUM`. `w` pencerenin içerik genişliğidir: yatay taşma ve sağ kenar sınırı bu sabit değere karşı
// ölçülür.
export const OLCUM = (w: number): Olcum => {
  const de = document.documentElement;
  const overflowEls: string[] = [];
  for (const el of document.querySelectorAll('main *, header *')) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.right > w + 2 && getComputedStyle(el).position !== 'fixed') {
      overflowEls.push(el.tagName.toLowerCase() + '.' + String(el.className || '').slice(0, 70));
      if (overflowEls.length > 6) break;
    }
  }
  // Ölçülebilir kontrol: Radix / yerel gizli kopyalar, görünmeyenler ve 1×1 ya da sr-only öğeler dışarıda kalır.
  const olculebilirDikdortgen = (el: HTMLElement): DOMRect | null => {
    if (el.matches('input[aria-hidden], select[aria-hidden], input[type=file]')) return null;
    if (el.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) === false) return null;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.opacity === '0') return null;
    if (el.offsetParent === null && cs.position !== 'fixed') return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || el.closest('.sr-only')) return null;
    return r;
  };
  const yatayKaydirilabilirAta = (el: Element): boolean => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const ox = getComputedStyle(p).overflowX;
      if ((ox === 'auto' || ox === 'scroll') && p.scrollWidth > p.clientWidth + 1) return true;
    }
    return false;
  };
  const kisaAd = (el: Element): string =>
    (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 36);
  const small: string[] = [];
  let smallCritical = 0;
  const kirpilanOrnek: string[] = [];
  let kirpilanEylem = 0;
  for (const el of document.querySelectorAll<HTMLElement>(
    'button, a[href], [role=button], [role=tab], [role=menuitem], input:not([type=hidden]), select, textarea, [role=checkbox], [role=radio], [role=switch]',
  )) {
    const r = olculebilirDikdortgen(el);
    if (!r) continue;
    if (
      r.right > w + 1 &&
      getComputedStyle(el).position !== 'fixed' &&
      !el.closest('[aria-hidden="true"], [inert]') &&
      !yatayKaydirilabilirAta(el)
    ) {
      kirpilanEylem++;
      if (kirpilanOrnek.length < 6) kirpilanOrnek.push(`${el.tagName.toLowerCase()} sağ=${Math.round(r.right)} "${kisaAd(el)}"`);
    }
    if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') continue;
    const hedef = Math.min(r.width, r.height);
    if (hedef < 44) {
      if (hedef < 32) smallCritical++;
      small.push(`${el.tagName.toLowerCase()} ${Math.round(r.width)}x${Math.round(r.height)} "${kisaAd(el)}"`);
    }
  }
  const fonts: Record<string, number> = {};
  const tiny: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (!(n.textContent ?? '').trim()) continue;
    const el = n.parentElement;
    if (!el) continue;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden') continue;
    const fs = Math.round(parseFloat(cs.fontSize));
    fonts[fs] = (fonts[fs] || 0) + 1;
    if (fs < 12 && tiny.length < 8) tiny.push((n.textContent ?? '').trim().slice(0, 30));
  }
  const metin = (el: Element): string => (el.textContent ?? '').trim();
  const h1s = [...document.querySelectorAll('h1')].map((h) => metin(h).slice(0, 60));
  const headings = [...document.querySelectorAll('h1,h2,h3,h4')].map(
    (h) => h.tagName + ':' + metin(h).replace(/\s+/g, ' ').slice(0, 50),
  );
  const noName = [...document.querySelectorAll('button, a[href]')]
    .filter((el) => {
      if (el.getBoundingClientRect().width === 0) return false;
      if (el.id && document.querySelector(`label[for="${el.id}"]`)) return false;
      // Y7-7: `<button>` etiketlenebilir öğedir; onu saran `<label>`ın metni erişilebilir adıdır (Radix onay kutusu ve
      // seçenek düğmesi). Web aracı yalnız `label[for]`u sayıyordu; sarmalayan etiket sahte "adsız" bulgusu veriyordu.
      const sarmalayan = el.closest('label');
      if (sarmalayan && metin(sarmalayan)) return false;
      return !(
        el.getAttribute('aria-label') ||
        el.getAttribute('aria-labelledby') ||
        el.getAttribute('title') ||
        metin(el) ||
        el.querySelector('img[alt]:not([alt=""])') ||
        el.querySelector('[aria-label]')
      );
    })
    .map((el) => el.outerHTML.slice(0, 80));
  const imgNoAlt = [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length;
  const pageDesc = document.querySelector('main h1 + p')?.textContent?.trim().slice(0, 160) || null;
  const uppercase = [...document.querySelectorAll('main *')]
    .filter((el) => getComputedStyle(el).textTransform === 'uppercase' && el.children.length === 0 && metin(el))
    .map((el) => metin(el).slice(0, 30))
    .slice(0, 10);
  const aside = document.querySelector('aside');
  const asideGorunur = !!aside && getComputedStyle(aside).display !== 'none';
  // Başlık seviyesi atlaması: görünür h1–h6 ardışık çiftlerinde seviye iki ya da daha çok artıyorsa bir atlama.
  const gorunurBasliklar = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(
    (h) => h.getClientRects().length > 0 && !h.closest('[aria-hidden="true"]'),
  );
  let seviyeAtlama = 0;
  let seviyeAtlamaOrnek: string | null = null;
  for (let i = 1; i < gorunurBasliklar.length; i++) {
    const onceki = Number(gorunurBasliklar[i - 1]!.tagName[1]);
    const simdiki = Number(gorunurBasliklar[i]!.tagName[1]);
    if (simdiki - onceki >= 2) {
      seviyeAtlama++;
      if (!seviyeAtlamaOrnek) seviyeAtlamaOrnek = `H${onceki}→H${simdiki}`;
    }
  }
  const anaKap = document.querySelector('main');
  const mainAltKenar = anaKap ? Math.round(anaKap.getBoundingClientRect().bottom + window.scrollY) : null;
  return {
    hOverflow: de.scrollWidth > w + 1,
    scrollWidth: de.scrollWidth,
    scrollHeight: de.scrollHeight,
    overflowEls,
    smallCount: small.length,
    smallCritical,
    small: small.slice(0, 14),
    fonts,
    tiny,
    h1s,
    headings: headings.slice(0, 45),
    noName: noName.slice(0, 6),
    imgNoAlt,
    pageDesc,
    uppercase,
    asideGorunur,
    kirpilanEylem,
    kirpilanOrnek,
    seviyeAtlama,
    seviyeAtlamaOrnek,
    mainAltKenar,
  };
};

export interface Kontrol {
  idx: number;
  tag: string;
  rol: string;
  ad: string;
  tip: string | null;
  disabled: boolean;
  href: string | null;
  handlers: string[];
  form: { onSubmit: boolean; id: string | null } | null;
  olu: boolean;
  overlay: boolean;
  kabuk: boolean;
  haspopup: string | null;
  expanded: string | null;
  dataState: string | null;
  controls: string | null;
  selected: string | null;
}

// buton-tarama.mjs `ENVANTER`: React olay bağlayıcısı (`__reactProps$`) yoklanır; bağlayıcısız düğme "ölü"dür.
export const ENVANTER = (): Kontrol[] => {
  const gorunur = (el: Element): boolean => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === 'hidden' || cs.display === 'none') return false;
    if (el.closest('[aria-hidden="true"]')) return false;
    return true;
  };
  const ad = (el: Element): string =>
    (el.getAttribute('aria-label') || el.textContent || el.getAttribute('title') || '').trim().replace(/\s+/g, ' ').slice(0, 60);
  const reactProps = (el: Element): Record<string, unknown> | null => {
    const kayit = el as unknown as Record<string, unknown>;
    const k = Object.keys(kayit).find((x) => x.startsWith('__reactProps$'));
    return k ? (kayit[k] as Record<string, unknown>) : null;
  };
  const bagla = (el: Element): string[] => {
    const p = reactProps(el);
    if (!p) return [];
    return Object.keys(p).filter((k) => /^on[A-Z]/.test(k) && typeof p[k] === 'function');
  };
  const overlayKapsayici = (el: Element): Element | null =>
    el.closest('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper]');
  const kontroller: Kontrol[] = [];
  let idx = 0;
  const sel =
    'button, [role="button"], a[href], [role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], [role="switch"], [role="checkbox"], [role="radio"], [role="tab"], [role="combobox"], input[type="submit"], summary';
  for (const el of document.querySelectorAll(sel)) {
    if (!gorunur(el)) continue;
    const tag = el.tagName.toLowerCase();
    const rol = el.getAttribute('role') || (tag === 'a' ? 'link' : tag === 'button' ? 'button' : tag);
    const handlers = bagla(el);
    let form: Kontrol['form'] = null;
    if (el instanceof HTMLButtonElement && (el.getAttribute('type') || 'submit') === 'submit' && el.form) {
      const fp = reactProps(el.form);
      form = { onSubmit: !!(fp && typeof fp.onSubmit === 'function'), id: el.form.id || null };
    }
    const href = tag === 'a' ? el.getAttribute('href') : null;
    // Radix Slot/asChild: dış `Button` bir `a`ya sarılır; Link'in onClick'i vardır.
    const olu = !href && handlers.length === 0 && !(form && form.onSubmit) && rol !== 'tab';
    el.setAttribute('data-tara-idx', String(idx));
    kontroller.push({
      idx: idx++,
      tag,
      rol,
      ad: ad(el),
      tip: el.getAttribute('type'),
      disabled: (el as HTMLButtonElement).disabled === true || el.getAttribute('aria-disabled') === 'true',
      href,
      handlers,
      form,
      olu,
      overlay: !!overlayKapsayici(el),
      kabuk: !el.closest('main'),
      haspopup: el.getAttribute('aria-haspopup'),
      expanded: el.getAttribute('aria-expanded'),
      dataState: el.getAttribute('data-state'),
      controls: el.getAttribute('aria-controls'),
      selected: el.getAttribute('aria-selected'),
    });
  }
  return kontroller;
};

export interface HataTarama {
  alerts: string[];
  hataMetinleri: string[];
  yakinda: string[];
  iskelet: number;
  h1s: string[];
  url: string;
  bosDurum: number;
  mainMetin: string;
}

// buton-tarama.mjs `HATA_TARA`.
export const HATA_TARA = (): HataTarama => {
  const main = document.querySelector('main') || document.body;
  const metin = (el: Element): string => (el.textContent || '').trim().replace(/\s+/g, ' ');
  const alerts = [...document.querySelectorAll('[role="alert"]')]
    .filter((e) => !e.closest('[data-sonner-toast]'))
    .map((e) => metin(e).slice(0, 160))
    .filter(Boolean);
  // Y7-7: "Bir sorun yaşandığında / yaşadığınızda" (yardım ve Profilim'deki tanılama anlatımı) hata sayılmaz.
  const RX = /yüklenemedi|ters gitti|hata oluştu|başarısız|erişilemiyor|yetkiniz yok|yetkin yok|bir sorun(?! yaşa)|gerçekleşemedi|sayfa bulunamadı/i;
  const hataMetinleri: string[] = [];
  const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const t = (walker.currentNode.textContent ?? '').trim();
    if (t && RX.test(t) && hataMetinleri.length < 8) hataMetinleri.push(t.replace(/\s+/g, ' ').slice(0, 140));
  }
  const yakinda: string[] = [];
  const w2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (w2.nextNode()) {
    const t = (w2.currentNode.textContent ?? '').trim();
    if (/yakında/i.test(t) && yakinda.length < 6) yakinda.push(t.slice(0, 80));
  }
  const iskelet = document.querySelectorAll('main .animate-pulse, main [data-slot="skeleton"]').length;
  const h1s = [...document.querySelectorAll('h1')].map((h) => metin(h).slice(0, 60));
  const bosDurum = main.querySelectorAll('[data-slot="empty-state"], [class*="EmptyState"]').length;
  return { alerts, hataMetinleri, yakinda, iskelet, h1s, url: location.pathname + location.search, bosDurum, mainMetin: metin(main).slice(0, 300) };
};

export interface Anlik {
  url: string;
  ov: number;
  toasts: number;
  hash: number;
  len: number;
  print: number;
  open: number;
  clip: number;
  dosya: number;
}

// buton-tarama.mjs `ANLIK`; sayaçları `sayaclariKur` kurar.
export const ANLIK = (): Anlik => {
  const ov = document.querySelectorAll('[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[data-radix-popper-content-wrapper]').length;
  const toasts = document.querySelectorAll('[data-sonner-toast]').length;
  const main = document.querySelector('main') || document.body;
  const txt = (main.textContent || '').replace(/\s+/g, ' ');
  let h = 0;
  for (let i = 0; i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) | 0;
  const s = window as unknown as Record<string, number | undefined>;
  return {
    url: location.pathname + location.search,
    ov,
    toasts,
    hash: h,
    len: txt.length,
    print: s.__taraPrint || 0,
    open: s.__taraOpen || 0,
    clip: s.__taraClip || 0,
    dosya: s.__taraDosya || 0,
  };
};

export interface PanelDurumu {
  var: boolean;
  gorunur?: boolean;
  metin?: number;
  cocuk?: number;
  iskelet?: number;
}

/** Tıklamanın ölçülebilir bir etkisi var mı (iki `ANLIK` görüntüsü arasında). */
export function etkiVarMi(once: Anlik, sonra: Anlik): boolean {
  return (
    sonra.url !== once.url ||
    sonra.ov > once.ov ||
    sonra.toasts > once.toasts ||
    sonra.print > once.print ||
    sonra.open > once.open ||
    sonra.clip > once.clip ||
    sonra.dosya > once.dosya ||
    sonra.hash !== once.hash
  );
}

// buton-tarama.mjs `PANEL_DURUMU`.
export const PANEL_DURUMU = (controlsId: string | null): PanelDurumu => {
  const p = controlsId ? document.getElementById(controlsId) : null;
  if (!p) return { var: false };
  const r = p.getBoundingClientRect();
  const txt = (p.textContent || '').trim();
  return { var: true, gorunur: r.height > 0, metin: txt.length, cocuk: p.children.length, iskelet: p.querySelectorAll('.animate-pulse').length };
};

/**
 * Her yüklemede sayfa betiklerinden önce: `window.print`, `window.open`, pano ve dosya seçici sayaca çevrilir (web
 * aracındaki `addInitScript`). Gerçek yazdırma ve seçim penceresi açılmaz.
 */
export async function sayaclariKur(sayfa: Page): Promise<void> {
  await sayfa.addInitScript(() => {
    const s = window as unknown as Record<string, unknown>;
    s.__taraPrint = 0;
    s.__taraOpen = 0;
    s.__taraClip = 0;
    s.__taraDosya = 0;
    const artir = (ad: string): void => {
      s[ad] = (s[ad] as number) + 1;
    };
    window.print = () => artir('__taraPrint');
    window.open = () => {
      artir('__taraOpen');
      return null;
    };
    try {
      Object.defineProperty(navigator, 'clipboard', {
        value: {
          writeText: async () => artir('__taraClip'),
          readText: async () => '',
        },
        configurable: true,
      });
    } catch {
      // pano taklidi kurulamazsa sayaç 0 kalır; tarama sürer
    }
    document.addEventListener(
      'click',
      (e) => {
        const hedef = e.target instanceof Element ? e.target.closest('input[type="file"]') : null;
        if (hedef) {
          artir('__taraDosya');
          e.preventDefault();
        }
      },
      true,
    );
  });
}
