// Panel testleri (Y6-4 kartı P4): tohumlu şablonla gerçek arka uca (gömülü PostgreSQL + PostgREST + ağ geçidi +
// sunucu programları) bağlı panel. Oturum köprüden gelir; ağ geçidi, sunucu programları, K-Y6-10 ekran turu ve
// köprülerin panel ekranlarındaki kullanımı sınanır. Ekranlardaki metinler web arayüzünün ileti dosyalarından
// birebir alınmıştır (ilgili anahtar adı her sabitin yanında). Gerçek `window.print()` ASLA çağrılmaz: sayfa
// betiğinde taklit edilir. Her testin sonunda günlük temizliği ölçülür (kabul tablosundaki günlük temizliği).
import { test, expect, type Page } from '@playwright/test';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ANA_MESAJLAR } from '../../src/mesajlar/ana.ts';
import { turuKos } from './yardimci/tur.ts';
import { taklitKaydi, taklitKur, uygulamayiAc, type AcikUygulama } from './yardimci/uygulama.ts';

const KOKEN = 'app://ilkadim';
// Tohumdaki öğrenci adları (supabase/seed.sql `insert into children`): günlükte geçmemeli.
const TOHUM_OGRENCILERI = ['Elif Demir', 'Can Yılmaz', 'Zeynep Kaya'];
// UI_METIN.disaAktar (apps/web components/ui/messages.ts)
const DISA_AKTAR = { tetik: 'Dışa aktar', csv: 'CSV dosyası (.csv)', pdfKaydet: 'PDF raporu (kaydet)' };
// K-Y6-10 ekran turunun adresleri ve iddiaları `yardimci/tur.ts`tedir (Y6-5 kartı A9: taşındı).

type Kayit = { z: string; d: string; o: string; a?: Record<string, unknown> };
interface KopruOturumu {
  access_token: string;
  refresh_token: string;
  user: { id: string };
}
type KopruluPencere = {
  ilkadim?: {
    baglanti: { adres: string; anonAnahtar: string } | null;
    oturumAl(): Promise<KopruOturumu | null>;
  };
};

let acik: AcikUygulama | undefined;
let hedef: string | undefined;

test.afterEach(async () => {
  if (acik !== undefined) {
    const veriKoku = acik.veriKoku;
    try {
      gunlukTemizMi(veriKoku);
    } finally {
      // Sayfada kaydedilmemiş değişiklik kalmışsa kapanış onayı "çık" ile geçilir.
      await taklitKur(acik.uygulama, { kaydetYolu: null, mesajKutusuSecimi: 1 }).catch(() => undefined);
      await acik.kapat();
      acik = undefined;
    }
  }
  if (hedef !== undefined) await fs.promises.rm(hedef, { recursive: true, force: true, maxRetries: 20, retryDelay: 250 });
  hedef = undefined;
});

function gunlukMetni(veriKoku: string): string {
  const dosya = path.join(veriKoku, 'gunluk', 'ilkadim.log');
  return fs.existsSync(dosya) ? fs.readFileSync(dosya, 'utf8') : '';
}

function olaySatirlari(veriKoku: string, olay: string): Kayit[] {
  return gunlukMetni(veriKoku)
    .split('\n')
    .filter((satir) => satir !== '')
    .map((satir) => JSON.parse(satir) as Kayit)
    .filter((s) => s.o === olay);
}

/** Günlükte belirteç, e-posta işareti, veri kökü adı ve tohumdaki öğrenci adları yok. */
function gunlukTemizMi(veriKoku: string): void {
  const metin = gunlukMetni(veriKoku);
  expect(metin.length).toBeGreaterThan(0);
  for (const yasak of ['eyJ', '@', 'ilkadim-e2e-', ...TOHUM_OGRENCILERI]) expect(metin.includes(yasak), yasak).toBe(false);
}

function hedefKlasoruAc(): string {
  hedef = fs.mkdtempSync(path.join(os.tmpdir(), 'ilkadim-e2e-hedef-'));
  return hedef;
}

async function panelAc(): Promise<AcikUygulama> {
  acik = await uygulamayiAc({ sablon: 'tohumlu' });
  await panelHazir(acik.sayfa);
  return acik;
}

/** Panel kabuğu ve sayfa başlığı görünür. */
async function panelHazir(sayfa: Page): Promise<void> {
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible({ timeout: 30_000 });
}

async function baglanti(sayfa: Page): Promise<{ adres: string; anonAnahtar: string }> {
  const sonuc = await sayfa.evaluate(() => (window as unknown as KopruluPencere).ilkadim?.baglanti ?? null);
  if (sonuc === null) throw new Error('köprü bağlantı vermedi');
  return sonuc;
}

async function oturum(sayfa: Page): Promise<KopruOturumu> {
  const sonuc = await sayfa.evaluate(() => (window as unknown as KopruluPencere).ilkadim?.oturumAl() ?? null);
  if (sonuc === null) throw new Error('köprü oturum vermedi');
  return sonuc;
}

/** Sayfa içinden istek atar; durum kodu ya da ağ hatasının adı döner (yanıt gövdesi döndürülmez). */
async function sayfadanIste(
  sayfa: Page,
  istek: { adres: string; yontem?: string; basliklar?: Record<string, string>; govde?: string },
): Promise<number | string> {
  return sayfa.evaluate(async (i) => {
    try {
      const yanit = await fetch(i.adres, { method: i.yontem ?? 'GET', headers: i.basliklar, body: i.govde });
      return yanit.status;
    } catch (hata) {
      return (hata as Error).name;
    }
  }, istek);
}

async function gezin(sayfa: Page, yol: string): Promise<void> {
  await sayfa.goto(`${KOKEN}${yol}`);
  await panelHazir(sayfa);
}

test('oturum: tohumlu kök panelle açılır, oturum köprüden gelir, tarayıcı depolarında belirteç yok', async () => {
  const { sayfa } = await panelAc();
  await expect(sayfa.locator('main#icerik h1').first()).toBeVisible();

  const depolar = await sayfa.evaluate(() => {
    const oku = (depo: Storage): Array<[string, string]> => {
      const ciftler: Array<[string, string]> = [];
      for (let i = 0; i < depo.length; i++) {
        const anahtar = depo.key(i) as string;
        ciftler.push([anahtar, depo.getItem(anahtar) ?? '']);
      }
      return ciftler;
    };
    return [...oku(localStorage), ...oku(sessionStorage)];
  });
  for (const [anahtar, deger] of depolar) {
    expect(anahtar).not.toBe('ilkadim-oturum');
    expect(anahtar.startsWith('sb-'), anahtar).toBe(false);
    expect(deger.includes('eyJ'), anahtar).toBe(false);
  }

  const { user } = await oturum(sayfa);
  expect(user.id).toMatch(/^[0-9a-f-]{36}$/);
});

test('veri: Öğrenciler ekranı tohumdaki öğrencileri ve toplam sayıyı gösterir', async () => {
  const { sayfa } = await panelAc();
  await gezin(sayfa, '/children');
  const satirlar = sayfa.locator('main#icerik table tbody tr');
  await expect(satirlar.first()).toBeVisible();

  // Toplam sayı veritabanından (PostgREST `count=exact`) okunur ve ekrandaki satır sayısıyla karşılaştırılır.
  const { adres, anonAnahtar } = await baglanti(sayfa);
  const { access_token: erisim } = await oturum(sayfa);
  const toplam = await sayfa.evaluate(
    async (i) => {
      const yanit = await fetch(`${i.adres}/rest/v1/children?select=id`, {
        method: 'HEAD',
        headers: { apikey: i.anonAnahtar, Authorization: `Bearer ${i.erisim}`, Prefer: 'count=exact' },
      });
      return Number(yanit.headers.get('content-range')?.split('/')[1]);
    },
    { adres, anonAnahtar, erisim },
  );
  expect(toplam).toBeGreaterThanOrEqual(1);
  await expect(satirlar).toHaveCount(toplam);
});

test('ağ: PostgREST köküne apikey ile 200, apikey olmadan 401; dış adres reddedilir; yenileme belirteci 200', async () => {
  const { sayfa } = await panelAc();
  const { adres, anonAnahtar } = await baglanti(sayfa);
  expect(adres).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);

  expect(await sayfadanIste(sayfa, { adres: `${adres}/rest/v1/`, basliklar: { apikey: anonAnahtar } })).toBe(200);
  expect(await sayfadanIste(sayfa, { adres: `${adres}/rest/v1/` })).toBe(401);
  expect(await sayfadanIste(sayfa, { adres: 'http://127.0.0.1:1/' })).toBe('TypeError');

  const { refresh_token: yenileme } = await oturum(sayfa);
  expect(
    await sayfadanIste(sayfa, {
      adres: `${adres}/auth/v1/token?grant_type=refresh_token`,
      yontem: 'POST',
      basliklar: { apikey: anonAnahtar, 'Content-Type': 'application/json' },
      govde: JSON.stringify({ refresh_token: yenileme }),
    }),
  ).toBe(200);
});

test('program: manage-child oturumla 400, Authorization olmadan 401; olmayan program 404', async () => {
  const { sayfa } = await panelAc();
  const { adres, anonAnahtar } = await baglanti(sayfa);
  const { access_token: erisim } = await oturum(sayfa);
  const json = { apikey: anonAnahtar, 'Content-Type': 'application/json' };

  expect(
    await sayfadanIste(sayfa, {
      adres: `${adres}/functions/v1/manage-child`,
      yontem: 'POST',
      basliklar: { ...json, Authorization: `Bearer ${erisim}` },
      govde: '{}',
    }),
  ).toBe(400);
  expect(
    await sayfadanIste(sayfa, { adres: `${adres}/functions/v1/manage-child`, yontem: 'POST', basliklar: json, govde: '{}' }),
  ).toBe(401);
  expect(
    await sayfadanIste(sayfa, {
      adres: `${adres}/functions/v1/olmayan-program`,
      yontem: 'POST',
      basliklar: { ...json, Authorization: `Bearer ${erisim}` },
      govde: '{}',
    }),
  ).toBe(404);
});

// Oturumu ağ geçidi denetler (Y7-2 kartı G1): uydurma belirteç hiçbir programa ulaşmadan 401 alır. İddia, oturumu
// ayrıca kendisi de soran (`auth.getUser`) manage-media ile ölçülür: aynı gövde geçerli oturumla 401 almaz.
test('program: manage-media uydurma belirteçle 401, aynı gövdeyle geçerli oturumla 401 değil', async () => {
  const { sayfa } = await panelAc();
  const { adres, anonAnahtar } = await baglanti(sayfa);
  const { access_token: erisim } = await oturum(sayfa);
  const okulNo = await sayfa.evaluate(
    async (i) => {
      const yanit = await fetch(`${i.adres}/rest/v1/organizations?select=id`, {
        headers: { apikey: i.anonAnahtar, Authorization: `Bearer ${i.erisim}` },
      });
      return ((await yanit.json()) as Array<{ id: string }>)[0]?.id;
    },
    { adres, anonAnahtar, erisim },
  );
  const govde = JSON.stringify({ action: 'sign-view', organization_id: okulNo, ids: [crypto.randomUUID()] });
  // Başka bir gizliyle imzalanmış biçimce geçerli JWT (üç base64url parça); ağ geçidinin imzasını taşımaz.
  const parca = (nesne: object): string => Buffer.from(JSON.stringify(nesne)).toString('base64url');
  const uydurma = [
    parca({ alg: 'HS256', typ: 'JWT' }),
    parca({ sub: crypto.randomUUID(), role: 'authenticated', aud: 'authenticated', exp: Math.floor(Date.now() / 1000) + 600 }),
    crypto.randomBytes(32).toString('base64url'),
  ].join('.');
  const json = { apikey: anonAnahtar, 'Content-Type': 'application/json' };

  expect(
    await sayfadanIste(sayfa, {
      adres: `${adres}/functions/v1/manage-media`,
      yontem: 'POST',
      basliklar: { ...json, Authorization: `Bearer ${uydurma}` },
      govde,
    }),
  ).toBe(401);
  const gecerli = await sayfadanIste(sayfa, {
    adres: `${adres}/functions/v1/manage-media`,
    yontem: 'POST',
    basliklar: { ...json, Authorization: `Bearer ${erisim}` },
    govde,
  });
  console.info(`MANAGE_MEDIA_GECERLI durum=${gecerli}`);
  expect(gecerli).not.toBe(401);
  expect(typeof gecerli).toBe('number');
});

test('K-Y6-10 turu: menü ve ayar adreslerinde başlık var, hata durumu ve konsol hatası yok', async () => {
  test.setTimeout(600_000);
  const { sayfa, veriKoku } = await panelAc();
  await turuKos(sayfa, veriKoku);
});

test('köprü — dışa aktarma: Öğrenciler ekranından CSV kayıt penceresiyle dosyaya yazılır', async () => {
  const { sayfa, uygulama } = await panelAc();
  await gezin(sayfa, '/children');
  await expect(sayfa.locator('main#icerik table tbody tr').first()).toBeVisible();
  const yol = path.join(hedefKlasoruAc(), 'ogrenciler.csv');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 0 });

  await sayfa.getByRole('button', { name: DISA_AKTAR.tetik }).click();
  await sayfa.getByRole('menuitem', { name: DISA_AKTAR.csv }).click();
  await expect.poll(() => fs.existsSync(yol) && fs.statSync(yol).size > 0).toBe(true);
  const kayit = await taklitKaydi(uygulama);
  expect(kayit.kaydetPencereleri).toHaveLength(1);
  expect(kayit.kaydetPencereleri[0].title).toBe(ANA_MESAJLAR.kaydet.baslik);
});

test('köprü — yazdırma: Öğrenciler ekranındaki PDF raporu kayıt penceresiyle dosyaya yazılır, window.print çağrılmaz', async () => {
  const { sayfa, uygulama } = await panelAc();
  await gezin(sayfa, '/children');
  await expect(sayfa.locator('main#icerik table tbody tr').first()).toBeVisible();
  const yol = path.join(hedefKlasoruAc(), 'ogrenciler.pdf');
  await taklitKur(uygulama, { kaydetYolu: yol, mesajKutusuSecimi: 0 });
  await sayfa.evaluate(() => {
    const w = window as unknown as { __yazdir: number };
    w.__yazdir = 0;
    window.print = () => {
      w.__yazdir += 1;
    };
  });

  await sayfa.getByRole('button', { name: DISA_AKTAR.tetik }).click();
  await sayfa.getByRole('menuitem', { name: DISA_AKTAR.pdfKaydet }).click();
  await expect.poll(() => fs.existsSync(yol) && fs.statSync(yol).size > 0).toBe(true);
  expect(fs.readFileSync(yol).subarray(0, 5).toString('latin1')).toBe('%PDF-');
  const kayit = await taklitKaydi(uygulama);
  expect(kayit.kaydetPencereleri.map((p) => p.title)).toEqual([ANA_MESAJLAR.kaydet.pdfBaslik]);
  expect(await sayfa.evaluate(() => (window as unknown as { __yazdir: number }).__yazdir)).toBe(0);
});

test('köprü — kapatma onayı: Profilim formunda değişiklik varken pencere kapatılırsa sorulur, "kal" açık tutar', async () => {
  const { sayfa, uygulama, veriKoku } = await panelAc();
  await gezin(sayfa, '/settings/hesabim');
  const alan = sayfa.locator('#ayar-ad-soyad input');
  await expect(alan).toBeVisible();
  await alan.fill('Deneme Değişiklik');
  await taklitKur(uygulama, { kaydetYolu: null, mesajKutusuSecimi: 0 });

  const pencereNo = await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].id);
  await uygulama.evaluate(({ BrowserWindow }, id) => BrowserWindow.fromId(id)?.close(), pencereNo);
  await expect
    .poll(async () => (await taklitKaydi(uygulama)).mesajKutulari.map((k) => k.message))
    .toEqual([ANA_MESAJLAR.kapatmaOnayi.mesaj]);
  expect(await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(1);
  await expect(alan).toHaveValue('Deneme Değişiklik');
  await expect.poll(() => olaySatirlari(veriKoku, 'kapatma-onayi').map((s) => s.a)).toEqual([{ secim: 'kal' }]);
});

// Karttan sapma (kullanıcı onaylı, 2026-12-10): panelde `target="_blank"` taşıyan gerçek uygulama
// bağlantısı yalnız kura ekranlarındadır (kura doğrulama penceresi, çekiliş ekranı); tohumda kura yok ve G11
// çekiliş başlatmayı yasaklıyor. Bu yüzden Öğrenciler ekranına aynı biçimde bir bağlantı eklenip tıklanır.
test('köprü — yeni sekmede aç: ikinci pencere açılır ve orada da oturum vardır', async () => {
  const { sayfa, uygulama } = await panelAc();
  await gezin(sayfa, '/children');
  const yeniPencere = uygulama.waitForEvent('window');
  await sayfa.evaluate(() => {
    const baglanti = document.createElement('a');
    baglanti.href = '/classes';
    baglanti.target = '_blank';
    baglanti.rel = 'noreferrer';
    baglanti.textContent = 'yeni sekme';
    document.body.append(baglanti);
    baglanti.click();
    baglanti.remove();
  });
  const ikinci = await yeniPencere;
  await expect(ikinci).toHaveURL(`${KOKEN}/classes`);
  await panelHazir(ikinci);
  expect((await oturum(ikinci)).user.id).toBe((await oturum(sayfa)).user.id);
});

// Y7-4 kartı G6: Y6-4 G15 ölçümü iddiaya çevrildi. Ana pencere, sayfasından bulunur (pencere listesinin sırasına
// güvenilmez).
test('ikinci pencere (G15): ana pencere kapanınca sayfadan açılan pencere de kapanır, uygulama ve arka uç durur', async () => {
  const { sayfa, uygulama, veriKoku } = await panelAc();
  const yeniPencere = uygulama.waitForEvent('window');
  await sayfa.evaluate(() => {
    const baglanti = document.createElement('a');
    baglanti.href = '/classes';
    baglanti.target = '_blank';
    baglanti.textContent = 'yeni sekme';
    document.body.append(baglanti);
    baglanti.click();
    baglanti.remove();
  });
  await panelHazir(await yeniPencere);
  const surec = uygulama.process();
  const cikis = new Promise<number | null>((coz) => surec.once('exit', (kod) => coz(kod)));

  const anaPencere = await uygulama.browserWindow(sayfa);
  const baslangic = Date.now();
  await anaPencere.evaluate((pencere) => pencere.close()).catch(() => undefined);
  const sonuc = await Promise.race([
    cikis.then((kod) => ({ uygulamaKapandi: true, cikisKodu: kod, kalanPencere: 0 })),
    new Promise<null>((coz) => setTimeout(() => coz(null), 5000)),
  ]);
  const sureMs = Date.now() - baslangic;
  const olcum =
    sonuc ??
    ({
      uygulamaKapandi: false,
      cikisKodu: null,
      kalanPencere: await uygulama.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length),
    } as const);
  console.info(`G15_OLCUM ${JSON.stringify({ ...olcum, sureMs })}`);
  expect(olcum).toEqual({ uygulamaKapandi: true, cikisKodu: 0, kalanPencere: 0 });
  expect(olaySatirlari(veriKoku, 'arka-uc-durdu')).toHaveLength(1);
  expect(gunlukMetni(veriKoku)).not.toContain('"d":"hata"');
});
