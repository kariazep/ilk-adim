// Sekme ve düğme taraması (Y7-7 kartı P3, G14, A4): web dönemindeki `apps/web/scripts/buton-tarama.mjs` ve
// `ozet-uret.mjs`in masaüstü penceresindeki karşılığı. Tohumlu bir kökte uygulama 1280 × 800 pencerede açılır; her
// adreste (1) hata işaretleri ve "Yakında" metinleri, (2) sekmeler (iç içe sekmeler ebeveyn tıklanarak), (3) kontrol
// envanteri — React olay bağlayıcısı olmayan "ölü" düğme — ve (4) güvenli düğmelerin tıklama etkisi ölçülür.
// Güvenli tıklama ilkesi web aracındaki gibidir: adı yasak listesine uyan düğme tıklanmaz, yalnız bağlayıcısı yoklanıp
// "atlandı" yazılır; form gönderimi, bağlantı, anahtar, onay kutusu, seçenek ve menü öğesi hiç tıklanmaz. Kayıt
// penceresi, iletişim kutuları ve dosya açma `taklitKur` ile (kayıt penceresinden vazgeçilir); `window.print`,
// `window.open`, pano ve dosya seçici sayaca çevrilir; açılan ikinci pencere (Sahne) kapatılır. Tarama kökün verisini
// değiştirebilir; kök atılabilir geçici köktür.
// Kabul (kart P3-2): ölü düğme 0, sayfa hatası 0, beklenmeyen 4xx / 5xx 0 (beklenenler `BEKLENEN_AG_HATALARI`nda adıyla).
// Çıktı: `<TARAMA_CIKTI | .bin/tarama-cikti/dugme>/` altında `dugme.json` ve `ozet.md` (web aracının `ui:dugme:ozet`i
// artık taramanın içinde). Kullanım: `npm run ui:dugme`.
import { test, expect, type ElectronApplication, type Page, type Response } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { tohumluKokKur, type TohumluKok } from '../yardimci/ekran.ts';
import {
  ANLIK,
  ENVANTER,
  HATA_TARA,
  PANEL_DURUMU,
  baglantiBul,
  ciktiDizini,
  denyMi,
  durul,
  etkinlik,
  etkiVarMi,
  pencereBoyutu,
  sayaclariKur,
  temaKur,
  temaOku,
  yukle,
  type HataTarama,
  type Kontrol,
  type PanelDurumu,
} from './ortak.ts';

// Web aracındaki yönetici adres listesi; kimlikli adresler listeden bulunur. `/olmayan-sayfa` web aracının girişsiz
// listesindendi; giriş ekranı taşınmadı.
const ROTALAR = [
  '/', '/children', '/children/new', '/children/import', '/classes', '/attendance', '/attendance/history', '/attendance/alerts',
  '/reports/new', '/reports/analytics', '/announcements', '/announcements/new', '/calendar', '/fees', '/fees/plans',
  '/finance/analytics', '/reminders/manual', '/staff', '/staff/import', '/leave', '/transport', '/health', '/documents',
  '/guardians', '/meeting-notes', '/branches', '/lottery/applications', '/lottery/applications/yeni', '/lottery/draw', '/lottery/results',
  '/help', '/settings', '/settings/okul/bilgiler', '/settings/okul/kampusler',
  '/settings/okul/egitim-yili', '/settings/okul/yedekleme', '/settings/okul/guncelleme', '/settings/kayit/kvkk', '/settings/kayit/evrak',
  '/settings/isleyis/gunluk-akis', '/settings/isleyis/devamsizlik',
  '/settings/hesabim', '/ozet/ogretmen', '/ozet/veli', '/daily-flow', '/gallery',
  '__LINK:/children:/children/', '__LINK+edit:/children:/children/', '__LINK:/classes:/classes/',
  '__LINK:/lottery/applications:/lottery/applications/', '/olmayan-sayfa',
];

// Bilinen ve beklenen ağ hataları: ad, durum kodu ve yol kalıbıyla. Burada olmayan her 4xx / 5xx taramayı düşürür.
const BEKLENEN_AG_HATALARI: ReadonlyArray<{ ad: string; durum: number; yol: RegExp }> = [];

// Yasak listesi kipi: web aracının varsayılanı (`genis`); `dar` kip ortak.ts'te korunur.
const YASAK_KIPI = 'genis' as const;
const PENCERE = { w: 1280, h: 800 } as const;
const API_YOLU = /\/(rest|functions|auth|storage)\/v1\//;

interface AgHatasi { eylem: string; status: number; method: string; url: string; kod: string }
interface KonsolKaydi { eylem: string; metin: string }
interface SekmeKaydi {
  ad: string;
  tiklandi: boolean;
  ebeveyn?: string | null;
  hata?: string;
  secili?: string | null;
  panel?: PanelDurumu;
  url?: string;
  alerts?: string[];
  hataMetinleri?: string[];
  yakinda?: string[];
  iskelet?: number;
  agHatalari?: AgHatasi[];
  konsol?: KonsolKaydi[];
}
interface Tiklama {
  ad: string;
  sekme: string;
  kabuk: boolean;
  handlers: string[];
  etki: string[];
  hata?: string;
  agHatalari?: AgHatasi[];
  konsol?: KonsolKaydi[];
  overlayKontrolleri?: Array<{ ad: string; rol: string; disabled: boolean; olu: boolean; handlers: number; form: Kontrol['form'] }>;
  overlayBaslik?: string[];
  hedef?: { h1s: string[]; hataMetinleri: string[]; alerts: string[] };
}
interface RotaKaydi {
  yukleme: (HataTarama & { acilisOverlay?: number }) | null;
  sekmeler: SekmeKaydi[];
  kontroller: Array<Kontrol & { sekme: string }>;
  tiklamalar: Tiklama[];
  atlandi: Array<{ ad: string; sekme: string; handlers: number; kabuk: boolean }>;
  agHatalari: AgHatasi[];
  konsol: KonsolKaydi[];
  hata?: string;
}
interface Durum { ad: string; tabIdx: number | null; controls?: string | null; ebeveyn: Durum | null }

let kok: TohumluKok | undefined;
let cikti = '';
const sonuc: { basladi: string; bitti?: string; bulunamayan: string[]; rotalar: Record<string, RotaKaydi> } = {
  basladi: '',
  bulunamayan: [],
  rotalar: {},
};

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  cikti = ciktiDizini('dugme');
  kok = await tohumluKokKur('ilkadim-tarama-dugme-');
});

test.afterAll(async () => {
  if (cikti !== '' && Object.keys(sonuc.rotalar).length > 0) {
    sonuc.bitti = new Date().toISOString();
    fs.writeFileSync(path.join(cikti, 'dugme.json'), JSON.stringify(sonuc, null, 1));
    const ozet = ozetMd(sonuc.rotalar);
    fs.writeFileSync(path.join(cikti, 'ozet.md'), ozet);
    console.info(ozet.split('\n').slice(0, 400).join('\n'));
    console.info(`BİTTİ → ${cikti}`);
  }
  await kok?.kapat();
});

async function overlayKapat(sayfa: Page, hedef: number): Promise<boolean> {
  const ov = async (): Promise<number> => (await sayfa.evaluate(ANLIK)).ov;
  for (let i = 0; i < 4; i++) {
    if ((await ov()) <= hedef) return true;
    await sayfa.keyboard.press('Escape');
    await expect.poll(ov, { timeout: 1000 }).toBeLessThanOrEqual(hedef).catch(() => undefined);
  }
  return (await ov()) <= hedef;
}

/** Tıklamayla açılan ikinci pencereleri (Sahne) kapatır; kapatılan sayıyı döndürür. */
async function fazlaPencereleriKapat(uygulama: ElectronApplication, sayfa: Page): Promise<number> {
  let kapanan = 0;
  for (const pencere of uygulama.windows()) {
    if (pencere === sayfa) continue;
    await pencere.close().catch(() => undefined);
    kapanan++;
  }
  return kapanan;
}

const beklenenMi = (a: AgHatasi): boolean => BEKLENEN_AG_HATALARI.some((b) => b.durum === a.status && b.yol.test(a.url));

test('DG-1 1280 × 800 pencerede sekme ve düğmeler', async () => {
  if (kok === undefined) throw new Error('kök kurulmadı');
  const { uygulama, sayfa } = await kok.ac(null);
  sonuc.basladi = new Date().toISOString();
  await sayaclariKur(sayfa);
  await pencereBoyutu(uygulama, sayfa, PENCERE.w, PENCERE.h);
  await temaKur(sayfa, temaOku());

  const agHatalari: AgHatasi[] = [];
  const konsol: KonsolKaydi[] = [];
  let eylem = 'yukleme';
  const yanitDinle = async (r: Response): Promise<void> => {
    const u = new URL(r.url());
    if (!API_YOLU.test(u.pathname) || r.status() < 400) return;
    // Gövdeden yalnız hata kodu okunur: ileti ve ayrıntı kişisel değer taşıyabilir. Sorgu dizgisi yazılmaz.
    let kod = '';
    try {
      const govde = (await r.json()) as { code?: unknown; error?: unknown };
      kod = String(govde.code ?? govde.error ?? '');
    } catch {
      // gövde JSON değil ya da okunamadı
    }
    agHatalari.push({ eylem, status: r.status(), method: r.request().method(), url: u.pathname, kod });
  };
  const konsolDinle = (m: { type(): string; text(): string }): void => {
    if (m.type() === 'error') konsol.push({ eylem, metin: m.text().slice(0, 240) });
  };
  const hataDinle = (e: Error): void => {
    konsol.push({ eylem, metin: `PAGEERROR ${e.name}: ${e.message.slice(0, 200)}` });
  };
  const diyalogDinle = async (d: { type(): string; message(): string; accept(): Promise<void>; dismiss(): Promise<void> }): Promise<void> => {
    konsol.push({ eylem, metin: `DIALOG ${d.type()} ${d.message().slice(0, 100)}` });
    // beforeunload = "kaydedilmemiş değişiklik" bekçisi — kabul edilir ki sonraki gezintiler iptal olmasın.
    if (d.type() === 'beforeunload') await d.accept().catch(() => undefined);
    else await d.dismiss().catch(() => undefined);
  };
  sayfa.on('response', yanitDinle);
  sayfa.on('console', konsolDinle);
  sayfa.on('pageerror', hataDinle);
  sayfa.on('dialog', diyalogDinle);

  try {
    const rotalar: string[] = [];
    for (const r of ROTALAR) {
      const eslesme = /^__LINK(\+edit)?:([^:]+):(.+)$/.exec(r);
      if (eslesme === null) {
        rotalar.push(r);
        continue;
      }
      const [, mod, liste, onek] = eslesme;
      const h = await baglantiBul(sayfa, liste!, onek!);
      // Web aracındaki gibi: listede kimlikli bağlantı yoksa adres atlanır ve özete yazılır.
      if (h === null) {
        sonuc.bulunamayan.push(r);
        console.info(`BAĞLANTI BULUNAMADI ${r}`);
        continue;
      }
      rotalar.push(mod ? `${h}/edit` : h);
    }

    let kabukTiklandi = false;
    for (const rota of rotalar) {
      const kayit: RotaKaydi = { yukleme: null, sekmeler: [], kontroller: [], tiklamalar: [], atlandi: [], agHatalari: [], konsol: [] };
      sonuc.rotalar[rota] = kayit;
      const agBas = agHatalari.length;
      const konBas = konsol.length;
      eylem = 'yukleme';
      try {
        await yukle(sayfa, rota);
        kayit.yukleme = await sayfa.evaluate(HATA_TARA);
        // Açılışta kendiliğinden açılan overlay kaydedilir ve kapatılır: Radix `aria-hidden` sayfanın geri kalanını
        // envanterden düşürür.
        const acilis = await sayfa.evaluate(ANLIK);
        if (acilis.ov > 0) {
          kayit.yukleme.acilisOverlay = acilis.ov;
          await overlayKapat(sayfa, 0);
          await durul(sayfa, 1500);
        }
        const durumlar: Durum[] = [{ ad: '(varsayılan)', tabIdx: null, ebeveyn: null }];
        const tabAnahtar = (t: Kontrol): string => t.controls || t.ad;
        const bilinenTab = new Set<string>();
        for (const t of (await sayfa.evaluate(ENVANTER)).filter((k) => k.rol === 'tab' && !k.overlay)) {
          bilinenTab.add(tabAnahtar(t));
          durumlar.push({ ad: t.ad, tabIdx: t.idx, controls: t.controls, ebeveyn: null });
        }
        // Radix Tabs yeniden bağlanınca `aria-controls` kimliği değişir — sekme adla bulunur (adlar sayfada tekil).
        const tabLoc = (d: Durum) => sayfa.getByRole('tab', { name: d.ad, exact: true }).first();
        const gorulenAd = new Set<string>();
        const adSet = new Set<string>();
        for (let di = 0; di < durumlar.length; di++) {
          const durum = durumlar[di]!;
          if (durum.tabIdx !== null) {
            eylem = `sekme:${durum.ad}`;
            const agS = agHatalari.length;
            const konS = konsol.length;
            const loc = tabLoc(durum);
            let sekmeKaydi: SekmeKaydi = { ad: durum.ad, tiklandi: false, ebeveyn: durum.ebeveyn?.ad ?? null };
            try {
              // Önceki tıklamadan açık kalmış pencere sekmeyi örter ve envanteri kendi kontrolleriyle doldurur.
              await overlayKapat(sayfa, 0);
              if (durum.ebeveyn) {
                await tabLoc(durum.ebeveyn).click({ timeout: 3000 });
                await durul(sayfa, 2000);
              }
              await loc.click({ timeout: 3000 });
              await durul(sayfa, 2500);
              // iç içe sekmeler: bu durumda görünen yeni sekmeler kuyruğa eklenir (ebeveyn = bu sekme)
              for (const t of (await sayfa.evaluate(ENVANTER)).filter((k) => k.rol === 'tab' && !k.overlay)) {
                if (bilinenTab.has(tabAnahtar(t))) continue;
                bilinenTab.add(tabAnahtar(t));
                durumlar.push({ ad: t.ad, tabIdx: t.idx, controls: t.controls, ebeveyn: durum });
              }
              const secili = await loc.getAttribute('aria-selected').catch(() => null);
              const controls = await loc.getAttribute('aria-controls').catch(() => null);
              const panel = await sayfa.evaluate(PANEL_DURUMU, controls);
              const hata = await sayfa.evaluate(HATA_TARA);
              sekmeKaydi = {
                ad: durum.ad,
                tiklandi: true,
                secili,
                panel,
                url: hata.url,
                alerts: hata.alerts,
                hataMetinleri: hata.hataMetinleri,
                yakinda: hata.yakinda,
                iskelet: hata.iskelet,
                agHatalari: agHatalari.slice(agS),
                konsol: konsol.slice(konS),
              };
            } catch (e) {
              sekmeKaydi = { ad: durum.ad, tiklandi: false, hata: (e as Error).message.slice(0, 160) };
            }
            kayit.sekmeler.push(sekmeKaydi);
            if (!sekmeKaydi.tiklandi) continue;
          }
          // kontrol envanteri (bu sekme durumunda); açık kalmış pencere önce kapatılır
          await overlayKapat(sayfa, 0);
          const envanter = await sayfa.evaluate(ENVANTER);
          for (const k of envanter) {
            const anahtar = `${k.rol}|${k.ad}|${k.href ?? ''}|${k.kabuk ? 'K' : 'M'}`;
            if (gorulenAd.has(anahtar)) continue;
            gorulenAd.add(anahtar);
            kayit.kontroller.push({ ...k, sekme: durum.ad });
          }
          // güvenli tıklama — ad başına ilk örnek
          const tiklanacak = envanter.filter(
            (k) =>
              !k.overlay &&
              !k.disabled &&
              k.rol !== 'tab' &&
              k.rol !== 'link' &&
              !['switch', 'checkbox', 'radio', 'menuitem'].includes(k.rol) &&
              !k.form &&
              !(k.kabuk && kabukTiklandi) &&
              k.tip !== 'submit',
          );
          for (const k of tiklanacak) {
            const anahtar = `${k.rol}|${k.ad}|${k.kabuk ? 'K' : 'M'}`;
            if (adSet.has(anahtar)) continue;
            adSet.add(anahtar);
            if (denyMi(k.ad, YASAK_KIPI)) {
              kayit.atlandi.push({ ad: k.ad, sekme: durum.ad, handlers: k.handlers.length, kabuk: k.kabuk });
              continue;
            }
            if (!k.ad) continue;
            eylem = `tik:${k.ad}`;
            const agT = agHatalari.length;
            const konT = konsol.length;
            const once = await sayfa.evaluate(ANLIK);
            const tk: Tiklama = { ad: k.ad, sekme: durum.ad, kabuk: k.kabuk, handlers: k.handlers, etki: [] };
            try {
              // taze envanter — sıra numaraları DOM değişimiyle kayabilir; ad + rol + kabuk ile yeniden bulunur
              const taze = (await sayfa.evaluate(ENVANTER)).find(
                (x) => x.ad === k.ad && x.rol === k.rol && x.kabuk === k.kabuk && !x.overlay && !x.disabled,
              );
              if (!taze) {
                tk.hata = 'bulunamadi';
                kayit.tiklamalar.push(tk);
                continue;
              }
              const loc = sayfa.locator(`[data-tara-idx="${taze.idx}"]`);
              await loc.click({ timeout: 2500 });
              // Tembel yüklenen pencere durulmadan sonra açılabilir: etki görünene dek (en çok 4 sn) beklenir; yoksa
              // "ETKİSİZ" yazılır.
              await expect
                .poll(async () => etkiVarMi(once, await sayfa.evaluate(ANLIK)) || uygulama.windows().length > 1, {
                  timeout: 4000,
                  intervals: [100, 200, 300, 500],
                })
                .toBe(true)
                .catch(() => undefined);
              await durul(sayfa, 2500);
              const sonra = await sayfa.evaluate(ANLIK);
              if (sonra.url !== once.url) tk.etki.push('yonlendirme:' + sonra.url);
              if (sonra.ov > once.ov) tk.etki.push('overlay');
              if (sonra.toasts > once.toasts) tk.etki.push('toast');
              if (sonra.print > once.print) tk.etki.push('print');
              if (sonra.open > once.open) tk.etki.push('window.open');
              if (sonra.clip > once.clip) tk.etki.push('clipboard');
              if (sonra.dosya > once.dosya) tk.etki.push('dosya-secici');
              if (sonra.hash !== once.hash && sonra.url === once.url && sonra.ov <= once.ov) tk.etki.push('dom');
              if ((await fazlaPencereleriKapat(uygulama, sayfa)) > 0) tk.etki.push('yeni-pencere');
              const agY = agHatalari.slice(agT);
              const konY = konsol.slice(konT);
              if (agY.length) tk.agHatalari = agY;
              if (konY.length) tk.konsol = konY;
              if (konY.some((x) => x.metin.startsWith('DIALOG'))) tk.etki.push('native-dialog');
              const expandedSonra = await loc.getAttribute('aria-expanded', { timeout: 1000 }).catch(() => null);
              if (expandedSonra !== null && expandedSonra !== k.expanded) tk.etki.push('expanded:' + expandedSonra);
              const pressed = await loc.getAttribute('aria-pressed', { timeout: 1000 }).catch(() => null);
              if (pressed !== null) tk.etki.push('pressed:' + pressed);
              // overlay açıldıysa içeriğini envanterle, kapat
              if (sonra.ov > once.ov) {
                const icerik = (await sayfa.evaluate(ENVANTER)).filter((x) => x.overlay);
                tk.overlayKontrolleri = icerik.map((x) => ({ ad: x.ad, rol: x.rol, disabled: x.disabled, olu: x.olu, handlers: x.handlers.length, form: x.form }));
                tk.overlayBaslik = await sayfa.evaluate(() =>
                  [...document.querySelectorAll('[role="dialog"] h2, [role="alertdialog"] h2, [role="dialog"] h1')].map((e) =>
                    (e.textContent ?? '').trim().slice(0, 60),
                  ),
                );
                if (!(await overlayKapat(sayfa, once.ov))) tk.etki.push('overlay-kapanmadi');
              }
              const simdi = await sayfa.evaluate(ANLIK);
              if (sonra.url !== once.url || simdi.ov > once.ov) {
                if (sonra.url !== once.url) {
                  const hedefHata = await sayfa.evaluate(HATA_TARA);
                  tk.hedef = { h1s: hedefHata.h1s, hataMetinleri: hedefHata.hataMetinleri, alerts: hedefHata.alerts };
                }
                await yukle(sayfa, rota);
                if (durum.tabIdx !== null) {
                  if (durum.ebeveyn) {
                    await tabLoc(durum.ebeveyn).click({ timeout: 2000 }).catch(() => undefined);
                    await durul(sayfa, 2000);
                  }
                  await tabLoc(durum).click({ timeout: 2000 }).catch(() => undefined);
                  await durul(sayfa, 2000);
                }
              }
              if (tk.etki.length === 0) tk.etki.push('ETKİSİZ');
            } catch (e) {
              tk.hata = (e as Error).message.slice(0, 160);
            }
            kayit.tiklamalar.push(tk);
            await etkinlik(sayfa);
          }
          if (durum.tabIdx === null) kabukTiklandi = true;
        }
      } catch (e) {
        kayit.hata = (e as Error).message.slice(0, 200);
      }
      kayit.agHatalari = agHatalari.slice(agBas);
      kayit.konsol = konsol.slice(konBas);
      const olu = kayit.kontroller.filter((k) => k.olu && !k.disabled).length;
      const etkisiz = kayit.tiklamalar.filter((t) => t.etki[0] === 'ETKİSİZ').length;
      console.info(
        `OK ${rota} sekme ${kayit.sekmeler.length} kontrol ${kayit.kontroller.length} tık ${kayit.tiklamalar.length} atlandı ${kayit.atlandi.length} ölü ${olu} etkisiz ${etkisiz} ağ ${kayit.agHatalari.length} konsol ${kayit.konsol.length}${kayit.hata ? ' HATA ' + kayit.hata : ''}`,
      );
    }
  } finally {
    sayfa.off('response', yanitDinle);
    sayfa.off('console', konsolDinle);
    sayfa.off('pageerror', hataDinle);
    sayfa.off('dialog', diyalogDinle);
  }

  const kayitlar = Object.entries(sonuc.rotalar);
  expect.soft(kayitlar.filter(([, k]) => k.hata).map(([r, k]) => `${r}: ${k.hata}`), 'koşu hatası').toEqual([]);
  expect
    .soft(
      kayitlar.flatMap(([r, k]) => [
        ...k.kontroller.filter((c) => c.olu && !c.disabled).map((c) => `${r} [${c.sekme}] ${c.rol} "${c.ad}"`),
        ...k.tiklamalar.flatMap((t) =>
          (t.overlayKontrolleri ?? []).filter((o) => o.olu && !o.disabled).map((o) => `${r} "${t.ad}" › ${o.rol} "${o.ad}"`),
        ),
      ]),
      'ölü düğme',
    )
    .toEqual([]);
  expect.soft(kayitlar.flatMap(([r, k]) => k.konsol.filter((c) => c.metin.startsWith('PAGEERROR')).map((c) => `${r} ${c.eylem}: ${c.metin}`)), 'sayfa hatası').toEqual([]);
  expect
    .soft(
      kayitlar.flatMap(([r, k]) => k.agHatalari.filter((a) => !beklenenMi(a)).map((a) => `${r} ${a.eylem}: ${a.status} ${a.method} ${a.url} ${a.kod}`)),
      'beklenmeyen 4xx / 5xx',
    )
    .toEqual([]);
});

// ozet-uret.mjs: bulgu özeti (markdown).
function ozetMd(rotalar: Record<string, RotaKaydi>): string {
  const L: string[] = [];
  const say = { rota: 0, sekme: 0, kontrol: 0, tik: 0, atlandi: 0 };
  const bul: Record<string, string[]> = {
    yukleme: [], sekme: [], olu: [], etkisiz: [], tikHata: [], agTik: [], disabled: [], atlandiOlu: [], yakinda: [], h1: [], konsol: [], overlayOlu: [], native: [], beklenen: [],
  };
  for (const [rota, k] of Object.entries(rotalar)) {
    say.rota++;
    say.sekme += k.sekmeler.length;
    say.kontrol += k.kontroller.length;
    say.tik += k.tiklamalar.length;
    say.atlandi += k.atlandi.length;
    const y = k.yukleme;
    if (k.hata) bul.yukleme!.push(`${rota}: KOŞU HATASI ${k.hata}`);
    if (y?.hataMetinleri.length || y?.alerts.length) bul.yukleme!.push(`${rota}: ${[...y.alerts, ...y.hataMetinleri].join(' | ')}`);
    if (y && y.h1s.length !== 1) bul.h1!.push(`${rota}: h1=${JSON.stringify(y.h1s)}`);
    if (y && y.url !== rota && !rota.includes('?')) bul.h1!.push(`${rota}: yönlendirildi → ${y.url}`);
    if (y?.iskelet) bul.h1!.push(`${rota}: iskelet kaldı (${y.iskelet})`);
    for (const a of k.agHatalari) (beklenenMi(a) ? bul.beklenen! : bul.agTik!).push(`${rota} ${a.eylem}: AĞ ${a.status} ${a.method} ${a.url} ${a.kod}`);
    for (const c of k.konsol.filter((x) => x.eylem === 'yukleme')) bul.konsol!.push(`${rota}: ${c.metin.slice(0, 160)}`);
    for (const s of k.sekmeler) {
      const p: PanelDurumu = s.panel ?? { var: false };
      if (!s.tiklandi || s.secili !== 'true' || !p.var || !p.gorunur || p.metin === 0) {
        bul.sekme!.push(
          `${rota} › ${s.ad}: ${!s.tiklandi ? 'tıklanamadı ' + (s.hata ?? '') : ''}${s.secili !== 'true' ? 'seçilmedi ' : ''}${!p.var ? 'panel yok ' : !p.gorunur ? 'panel görünmez ' : p.metin === 0 ? 'panel boş ' : ''}`,
        );
      }
      if (s.hataMetinleri?.length || s.alerts?.length) bul.sekme!.push(`${rota} › ${s.ad}: ${[...(s.alerts ?? []), ...(s.hataMetinleri ?? [])].join(' | ')}`);
      for (const c of s.konsol ?? []) bul.sekme!.push(`${rota} › ${s.ad}: KONSOL ${c.metin.slice(0, 140)}`);
      if (s.iskelet) bul.sekme!.push(`${rota} › ${s.ad}: iskelet kaldı`);
      if (s.yakinda?.length) bul.yakinda!.push(`${rota} › ${s.ad}: ${s.yakinda.join(' | ')}`);
    }
    for (const c of k.kontroller) {
      if (c.olu && !c.disabled) bul.olu!.push(`${rota} [${c.sekme}] ${c.rol} "${c.ad}"${c.kabuk ? ' (kabuk)' : ''}${c.overlay ? ' (overlay)' : ''} tag=${c.tag} tip=${c.tip}`);
      if (c.disabled) bul.disabled!.push(`${rota} [${c.sekme}] ${c.rol} "${c.ad}"`);
    }
    for (const t of k.tiklamalar) {
      if (t.hata) bul.tikHata!.push(`${rota} [${t.sekme}] "${t.ad}": ${t.hata}`);
      else if (t.etki[0] === 'ETKİSİZ') bul.etkisiz!.push(`${rota} [${t.sekme}] "${t.ad}" handlers=${t.handlers.join(',')}`);
      if (t.etki.includes('overlay-kapanmadi')) bul.tikHata!.push(`${rota} [${t.sekme}] "${t.ad}": overlay kapanmadı`);
      if (t.etki.includes('native-dialog')) bul.native!.push(`${rota} "${t.ad}"`);
      for (const c of t.konsol ?? []) if (!/^DIALOG/.test(c.metin)) bul.agTik!.push(`${rota} "${t.ad}": KONSOL ${c.metin.slice(0, 140)}`);
      if (t.hedef && (t.hedef.hataMetinleri.length || t.hedef.alerts.length)) bul.agTik!.push(`${rota} "${t.ad}" → hedefte hata: ${[...t.hedef.alerts, ...t.hedef.hataMetinleri].join(' | ')}`);
      for (const o of t.overlayKontrolleri ?? []) if (o.olu && !o.disabled) bul.overlayOlu!.push(`${rota} "${t.ad}" › ${JSON.stringify(t.overlayBaslik)} › ${o.rol} "${o.ad}"`);
    }
    for (const a of k.atlandi) if (a.handlers === 0) bul.atlandiOlu!.push(`${rota} [${a.sekme}] "${a.ad}"`);
    if (y?.yakinda.length) bul.yakinda!.push(`${rota}: ${y.yakinda.join(' | ')}`);
  }
  const tekil = (a: string[]): string[] => [...new Set(a)];
  L.push('# Sekme ve düğme taraması özeti', '', `Adres ${say.rota} · sekme ${say.sekme} · kontrol ${say.kontrol} · tıklama ${say.tik} · atlanan ${say.atlandi}`, '');
  const bolum = (baslik: string, dizi: string[]): void => {
    L.push(`## ${baslik} (${tekil(dizi).length})`);
    for (const s of tekil(dizi)) L.push('- ' + s);
    L.push('');
  };
  bolum('Kimlikli bağlantısı bulunamayan adresler (atlandı)', sonuc.bulunamayan);
  bolum('Sayfa yükleme hataları', bul.yukleme!);
  bolum('Sekme sorunları', bul.sekme!);
  bolum('Ölü kontroller (olay bağlayıcısı yok)', bul.olu!);
  bolum('Etkisiz tıklamalar', bul.etkisiz!);
  bolum('Tıklama hataları', bul.tikHata!);
  bolum('Beklenmeyen ağ hataları ve tıklama sonrası konsol hataları', bul.agTik!);
  bolum('Beklenen ağ hataları', bul.beklenen!);
  bolum('Overlay içi ölü kontroller', bul.overlayOlu!);
  bolum('Atlanan (yasak listesi) ve bağlayıcısız', bul.atlandiOlu!);
  bolum('Native dialog (confirm/alert)', bul.native!);
  bolum('Yükleme konsol hataları', bul.konsol!);
  bolum('h1 / yönlendirme / iskelet notları', bul.h1!);
  bolum('"Yakında" metinleri', bul.yakinda!);
  bolum('Devre dışı kontroller', bul.disabled!);
  return L.join('\n');
}
