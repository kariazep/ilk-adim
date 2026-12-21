// Ekran taraması (Y7-7 kartı P3, G14, A4): web dönemindeki `apps/web/scripts/ui-tarama.mjs`in masaüstü penceresindeki
// karşılığı. Tohumlu bir kökte uygulama bir kez açılır; her pencere boyunda (1024 × 640, 1280 × 800) ekran listesindeki
// her adres yüklenir, `OLCUM` (tests/e2e/tarama/ortak.ts) koşar ve tam sayfa görüntü alınır.
// Kabul (kart P3-1): yatay taşma 0, her ekranda tek `h1`, adsız kontrol 0, konsol ve sayfa hatası 0. Öbür ölçümler
// (küçük hedef, küçük yazı, başlık atlaması, kırpılan eylem, içerik yüksekliği) `ozet.txt`te sayı olarak durur.
// Çıktı: `<TARAMA_CIKTI | .bin/tarama-cikti/ekran>/<tema>/` altında `<ekran>-<genişlik>.jpeg`, `metrics.json`, `ozet.txt`.
// Kullanım: `npm run ui:tara` (tema: `TARAMA_TEMA=koyu`).
import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { tohumluKokKur, type TohumluKok } from '../yardimci/ekran.ts';
import {
  OLCUM,
  PENCERELER,
  baglantiBul,
  ciktiDizini,
  pencereBoyutu,
  slug,
  temaKur,
  temaOku,
  temaUygulandiMi,
  yukle,
  type Olcum,
} from './ortak.ts';

// Web aracındaki yönetici ekran listesinin tamamı (giriş ekranı hariç), iki detay ekranı ve bulunamayan sayfa.
const ROTALAR = [
  '/', '/children', '/children/new', '/children/import', '/classes', '/attendance', '/attendance/history', '/attendance/alerts', '/attendance/excuses',
  '/reports/new', '/reports/analytics', '/announcements', '/announcements?sekme=olustur', '/announcements?sekme=incele',
  '/calendar', '/fees', '/fees/plans', '/finance/analytics',
  '/reminders/manual', '/staff', '/staff/import', '/leave', '/transport', '/transport?sekme=soforler', '/health', '/documents',
  '/guardians', '/guardians?sekme=kisiler', '/meeting-notes', '/branches', '/lottery/applications', '/lottery/applications/yeni', '/lottery/draw', '/lottery/results',
  '/help', '/settings/okul/bilgiler', '/settings/okul/kampusler',
  '/settings/okul/egitim-yili', '/settings/okul/yedekleme', '/settings/okul/guncelleme', '/settings/kayit/kvkk', '/settings/kayit/evrak',
  '/settings/isleyis/gunluk-akis', '/settings/isleyis/devamsizlik',
  '/settings/hesabim', '/ozet/ogretmen', '/ozet/veli', '/daily-flow', '/gallery', '/health?sekme=ilac',
  '__COCUK_DETAY__', '__SINIF_DETAY__', '/olmayan-sayfa',
];

// JPEG en çok 65 535 px yükseklik taşır; daha yüksek sayfada tam sayfa yakalama boş görüntü verir.
const TAM_SAYFA_AZAMI = 65535;

type EkranOlcumu = Olcum & { finalUrl: string; konsolHatalari: string[]; sayfaHatalari: string[]; tamSayfaAtlandi: boolean };
type Kayit = EkranOlcumu | { hata: string };

const tema = temaOku();
let kok: TohumluKok | undefined;
let cikti = '';
let rotalar: string[] | null = null;
const metrics: Record<string, Kayit> = {};

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  cikti = path.join(ciktiDizini('ekran'), tema);
  fs.mkdirSync(cikti, { recursive: true });
  kok = await tohumluKokKur('ilkadim-tarama-ekran-');
});

test.afterAll(async () => {
  if (cikti !== '' && Object.keys(metrics).length > 0) {
    fs.writeFileSync(path.join(cikti, 'metrics.json'), JSON.stringify(metrics, null, 1));
    const ozet = ozetYaz(metrics);
    fs.writeFileSync(path.join(cikti, 'ozet.txt'), ozet);
    console.info(ozet);
    console.info(`BİTTİ ${Object.keys(metrics).length} ölçüm → ${cikti}`);
  }
  await kok?.kapat();
});

const hataliMi = (k: Kayit): k is { hata: string } => 'hata' in k;

for (const [sira, { w, h }] of PENCERELER.entries()) {
  test(`EK-${sira + 1} ${w} × ${h} pencerede ekranlar (${tema})`, async () => {
    if (kok === undefined) throw new Error('kök kurulmadı');
    const { uygulama, sayfa } = await kok.ac();
    await pencereBoyutu(uygulama, sayfa, w, h);
    await temaKur(sayfa, tema);

    const konsolHatalari: string[] = [];
    const sayfaHatalari: string[] = [];
    const konsolDinle = (ileti: { type(): string; text(): string }): void => {
      if (ileti.type() === 'error') konsolHatalari.push(ileti.text().slice(0, 160));
    };
    const hataDinle = (hata: Error): void => {
      sayfaHatalari.push(`${hata.name}: ${hata.message.slice(0, 120)}`);
    };
    sayfa.on('console', konsolDinle);
    sayfa.on('pageerror', hataDinle);
    try {
      if (rotalar === null) {
        const cocuk = await baglantiBul(sayfa, '/children', '/children/');
        const sinif = await baglantiBul(sayfa, '/classes', '/classes/');
        expect(cocuk, 'öğrenci detay bağlantısı').not.toBeNull();
        expect(sinif, 'sınıf detay bağlantısı').not.toBeNull();
        rotalar = ROTALAR.map((r) => (r === '__COCUK_DETAY__' ? cocuk! : r === '__SINIF_DETAY__' ? sinif! : r));
      }

      let temaDenetlendi = false;
      for (const rota of rotalar) {
        const anahtar = `${rota} @${w}`;
        konsolHatalari.length = 0;
        sayfaHatalari.length = 0;
        try {
          await yukle(sayfa, rota);
          if (!temaDenetlendi) {
            expect(await temaUygulandiMi(sayfa, tema), `tema ${tema} uygulandı`).toBe(true);
            temaDenetlendi = true;
          }
          const olcum = await sayfa.evaluate(OLCUM, w);
          const finalUrl = new URL(sayfa.url()).pathname + new URL(sayfa.url()).search;
          const tamSayfaAtlandi = olcum.scrollHeight > TAM_SAYFA_AZAMI;
          await sayfa.screenshot({
            path: path.join(cikti, `${slug(rota)}-${w}.jpeg`),
            fullPage: !tamSayfaAtlandi,
            type: 'jpeg',
            quality: 70,
          });
          metrics[anahtar] = { ...olcum, finalUrl, konsolHatalari: [...konsolHatalari], sayfaHatalari: [...sayfaHatalari], tamSayfaAtlandi };
          console.info(`OK ${anahtar}${olcum.hOverflow ? ' TAŞMA' : ''} küçük:${olcum.smallCount} h1:${olcum.h1s.length}`);
        } catch (hata) {
          metrics[anahtar] = { hata: (hata as Error).message.slice(0, 200) };
          console.info(`HATA ${anahtar} ${(hata as Error).message.slice(0, 120)}`);
        }
      }
    } finally {
      sayfa.off('console', konsolDinle);
      sayfa.off('pageerror', hataDinle);
    }

    const buBoy = Object.entries(metrics).filter(([k]) => k.endsWith(` @${w}`));
    const olculen = buBoy.filter((e): e is [string, EkranOlcumu] => !hataliMi(e[1]));
    expect.soft(buBoy.filter(([, v]) => hataliMi(v)).map(([k, v]) => `${k}: ${(v as { hata: string }).hata}`), 'yüklenemeyen ekran').toEqual([]);
    expect.soft(olculen.filter(([, v]) => v.hOverflow).map(([k, v]) => `${k} sw=${v.scrollWidth} ${v.overflowEls[0] ?? ''}`), 'yatay taşma').toEqual([]);
    expect.soft(olculen.filter(([, v]) => v.h1s.length !== 1).map(([k, v]) => `${k} ${JSON.stringify(v.h1s)}`), 'h1 sayısı 1 değil').toEqual([]);
    expect.soft(olculen.filter(([, v]) => v.noName.length > 0).map(([k, v]) => `${k} ${v.noName.join(' | ')}`), 'adsız kontrol').toEqual([]);
    expect.soft(olculen.filter(([, v]) => v.konsolHatalari.length > 0).map(([k, v]) => `${k} ${v.konsolHatalari.join(' | ')}`), 'konsol hatası').toEqual([]);
    expect.soft(olculen.filter(([, v]) => v.sayfaHatalari.length > 0).map(([k, v]) => `${k} ${v.sayfaHatalari.join(' | ')}`), 'sayfa hatası').toEqual([]);
    expect(olculen.length, 'ölçülen ekran sayısı').toBe(ROTALAR.length);
  });
}

// Ortanca: çift sayıda elemanda iki ortanın ortalaması (yuvarlanmış); boş listede null.
function ortanca(sayilar: number[]): number | null {
  if (sayilar.length === 0) return null;
  const s = [...sayilar].sort((a, b) => a - b);
  const orta = Math.floor(s.length / 2);
  return s.length % 2 ? s[orta]! : Math.round((s[orta - 1]! + s[orta]!) / 2);
}

// ui-tarama.mjs `ozetYaz`; rol yerine yalnız son adres tekilleştirilir, adsız kontrol ile konsol / sayfa hatası eklendi.
function ozetYaz(kayitlar: Record<string, Kayit>): string {
  const satirlar: string[] = [`tema ${tema}`];
  for (const { w } of PENCERELER) {
    const ham = Object.entries(kayitlar).filter((e): e is [string, EkranOlcumu] => !hataliMi(e[1]) && e[0].endsWith(` @${w}`));
    if (ham.length === 0) continue;
    // Aynı son adres TEK sayfa sayılır (yönlendirmeyle aynı ekrana düşen adresler); ilk görülen kayıt kalır.
    const goruldu = new Set<string>();
    const rows = ham.filter(([, v]) => {
      if (goruldu.has(v.finalUrl)) return false;
      goruldu.add(v.finalUrl);
      return true;
    });
    const tasma = rows.filter(([, v]) => v.hOverflow);
    const krit = rows.reduce((s, [, v]) => s + v.smallCritical, 0);
    const kucukHedef = rows.reduce((s, [, v]) => s + v.smallCount, 0);
    const tiny = rows.filter(([, v]) => v.tiny.length);
    const h1 = rows.filter(([, v]) => v.h1s.length !== 1);
    const adsiz = rows.filter(([, v]) => v.noName.length > 0);
    const konsol = rows.filter(([, v]) => v.konsolHatalari.length + v.sayfaHatalari.length > 0);
    const resimAlt = rows.reduce((s, [, v]) => s + v.imgNoAlt, 0);
    const atlama = rows.filter(([, v]) => v.seviyeAtlama > 0);
    const kirpilan = rows.filter(([, v]) => v.kirpilanEylem > 0);
    const kirpilanToplam = rows.reduce((s, [, v]) => s + v.kirpilanEylem, 0);
    const atlanan = rows.filter(([, v]) => v.tamSayfaAtlandi);
    const yukseklikli = rows.filter(([, v]) => typeof v.mainAltKenar === 'number');
    const medyan = ortanca(yukseklikli.map(([, v]) => v.mainAltKenar as number));
    const enUzun = yukseklikli.reduce<[string, EkranOlcumu] | null>(
      (en, kayit) => (!en || (kayit[1].mainAltKenar as number) > (en[1].mainAltKenar as number) ? kayit : en),
      null,
    );
    satirlar.push(
      `@${w}: sayfa ${rows.length} | yatay taşma ${tasma.length} | h1≠1 ${h1.length} | adsız kontrol sayfası ${adsiz.length} | konsol / sayfa hatası sayfası ${konsol.length} | <44px hedef ${kucukHedef} | <32px hedef ${krit} | <12px yazı sayfası ${tiny.length} | alt metinsiz görsel ${resimAlt} | başlık atlaması ${atlama.length} | kırpılan eylem ${kirpilanToplam} | içerik yüksekliği medyan ${medyan ?? '—'} px · en çok ${enUzun ? enUzun[1].mainAltKenar : '—'} px | adres ${ham.length}`,
    );
    for (const [k, v] of tasma) satirlar.push(`  TAŞMA ${k} sw=${v.scrollWidth} ${v.overflowEls[0] ?? ''}`);
    for (const [k, v] of h1) satirlar.push(`  H1 ${k} ${JSON.stringify(v.h1s)}`);
    for (const [k, v] of adsiz) satirlar.push(`  ADSIZ ${k} ${v.noName[0] ?? ''}`);
    for (const [k, v] of konsol) satirlar.push(`  KONSOL ${k} ${[...v.sayfaHatalari, ...v.konsolHatalari][0] ?? ''}`);
    for (const [k, v] of atlama) satirlar.push(`  ATLAMA ${k} ${v.seviyeAtlamaOrnek}`);
    for (const [k, v] of kirpilan) satirlar.push(`  KIRPILAN ${k} ${v.kirpilanOrnek[0] ?? ''}`);
    for (const [k, v] of atlanan) satirlar.push(`  UYARI ${k} yükseklik ${v.scrollHeight} px > 65 535 — yalnız ilk ekran`);
    if (enUzun) satirlar.push(`  EN UZUN ${enUzun[0]} mainAltKenar=${enUzun[1].mainAltKenar} scrollHeight=${enUzun[1].scrollHeight}`);
  }
  for (const [k, v] of Object.entries(kayitlar)) if (hataliMi(v)) satirlar.push(`HATA ${k} ${v.hata}`);
  return satirlar.join('\n');
}
