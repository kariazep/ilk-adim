// apps/web/tests/acik-depo-bekcisi.test.ts — Y8-8b açık depo bekçisi (kart A4; K-Y8-37 (a), K-Y8-39 (a)).
//
// İLK ADIM'ın kaynağı herkese açık bir depoda yayımlanır (K-Y8-35 (a): güncel ağaç, geçmiş taşınmadan). Ağaçtaki
// her dosya herkese görünür: gizli değer, gerçek kişi ya da okul bilgisi ve kişisel e-posta ağaca girmemelidir. Bu
// bekçi git'in bildiği metin dosyalarının TAMAMINI (izlenenler + henüz eklenmemiş ama yok sayılmamış yeni dosyalar;
// yorumlar dahil — yayımlanan metin yorumu da kapsar) tarar ve dört kuralı denetler:
//   (a) eposta-alan-adi: her e-posta adresinin alan adı IZINLI_ALANLAR'da TAM eşleşir. Liste 2026-12-21 ağacından
//       çıkarıldı: örnek ve sınama alan adları ile üçüncü tarafların kendi adresleri. Yeni alan adı listeye gerekçesiyle
//       eklenir; joker ya da "her şeye izin veren" kalıp yoktur (listedeki tek e-posta OLMAYAN girdi, gerekçesiyle,
//       sahte DSN sunucusudur). Listedeki her alan adı ağaçta en az bir kez geçer
//       (bayat izin kırmızıdır). E-posta OLMAYAN iki teknik biçim sayılmaz: adresin kimlik bilgisi kısmı
//       (şema + iki eğik çizgi + kullanıcı + @ + sunucu; ör. hata izleme hizmetinin sıfırlı örnek adresi, veritabanı
//       bağlantı dizgisi) ve posta listesi arşiv bağlantısındaki ileti kimliği (`/message-id/` ardından gelen kimlik).
//       Son etiketi en az iki harf olmayan eşleşme (paket@sürüm, kullanıcı@IP, tek harfli uydurma alan) adres sayılmaz.
//   (b) kisisel-posta: kişisel posta sağlayıcılarının (KISISEL_SAGLAYICILAR) adresi yalnız `apps/web/src/lib/destek.ts`
//       içinde geçebilir (K-Y8-39 (a): programın destek adresi değişmez). Bu adres (a)'da ayrıca sayılmaz. Adres
//       sayılması için `@` işaretinden hemen önce yerel kısım karakteri bulunur: yıldızla maskelenmiş örnek adres değildir.
//   (c) jeton kalıpları: GitHub jetonu, Google anahtarı, Supabase gizli anahtarı, özel anahtar bloğu ve JWT. JWT'de
//       `iss` değeri `supabase-demo` ise izinlidir (Supabase'in herkesçe bilinen yerel deneme anahtarları); `iss` başka
//       bir değerse imza uzunluğu ne olursa olsun ihlaldir. `iss` taşımayan JWT yalnız imzası GERCEK_IMZA_EN_KISA'dan
//       kısaysa izinlidir (geçerli imza olamaz: uydurma test fikstürü); gövdesi çözülemeyen JWT ihlaldir.
//   (d) arsiv-klasoru: `docs/arsiv/` altında dosya bulunmaz (K-Y8-37 (a): eski uygulamanın arşivi yeni depoya girmez).
//
// İhlal `dosya-yolu: kural-adı` biçiminde raporlanır; eşleşen değer (adres, jeton) iletiye YAZILMAZ. Tarama işlevi
// (`tara`) saftır: yol + metin alır, ihlal listesi döndürür; öz-testler onu ağaçtan bağımsız sınar. Bu dosyanın kendisi
// de taranır: kalıplar ve öz-test örnekleri parçalanarak kurulur, kaynak metinde kurala uyan dize geçmez.
//
// Dosya listesi `git ls-files` ile alınır (`node:child_process` ana programın tiplerinde yoktur — `@types/node` bilerek
// dışarıda, bkz. `tests/types-node-kapsam-bekcisi.test.ts`; modül dinamik içe aktarmayla, yalnız kullanılan imzayla
// yüklenir). İkili dosyalar (uzantı listesi ya da içerikte NUL karakteri) ve `package-lock.json` taranmaz.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it, expect } from 'vitest';

const KOK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const BU_DOSYA = 'apps/web/tests/acik-depo-bekcisi.test.ts';

interface CocukSurec {
  execFileSync(
    komut: string,
    argumanlar: string[],
    secenek: { cwd: string; encoding: 'utf8'; maxBuffer: number },
  ): string;
}
const COCUK_SUREC_MODULU = 'node:child_process';
const { execFileSync } = (await import(/* @vite-ignore */ COCUK_SUREC_MODULU)) as CocukSurec;

// ---- Kurallar -----------------------------------------------------------------------------------
const KURAL = {
  eposta: 'eposta-alan-adi',
  kisisel: 'kisisel-posta',
  github: 'jeton-github',
  google: 'jeton-google',
  supabase: 'jeton-supabase',
  ozelAnahtar: 'ozel-anahtar',
  jwt: 'jwt',
  arsiv: 'arsiv-klasoru',
} as const;

/** (a) İzinli e-posta alan adları → gerekçe. Yalnız TAM ad; alt alan adı ayrıca yazılır. */
const IZINLI_ALANLAR: ReadonlyMap<string, string> = new Map([
  // Ayrılmış sınama / örnek alan adları (RFC 2606, RFC 6761: `.test`, `.local`, `.invalid`, `example.com`).
  ['test.local', 'test fikstürü örnek adresi (ayrılmış alan)'],
  ['ornek.local', 'test fikstürü örnek adresi (ayrılmış alan)'],
  ['ornek.test', 'test fikstürü örnek adresi (ayrılmış alan)'],
  ['ornek-posta.test', 'tanılama ayıklama testlerinin örnek adresi (ayrılmış alan)'],
  ['okul.test', 'plan belgesindeki örnek adres (ayrılmış alan)'],
  ['platform.test', 'eski platform testlerinin örnek adresi (ayrılmış alan)'],
  ['ornek.test.evil', 'plan belgesinde reddedilen alan adı örneği (ayrılmış alan)'],
  ['ornek.invalid', 'test fikstürü örnek adresi (ayrılmış alan)'],
  ['example.com', 'belge ve test örnek adresi (ayrılmış alan)'],
  // Örnek olarak kullanılan uydurma adresler: hiçbiri bir kişiye ya da okula ait değil.
  ['ornek.com', 'arayüz yer tutucusu ve test fikstürü örnek adresi'],
  ['ornek.com.tr', 'masaüstü günlük ayıklama testinin örnek adresi'],
  ['okul.com', 'test fikstürü ve plan belgesi örnek adresi'],
  ['test.com', 'test fikstürü örnek adresi'],
  ['email.com', 'test ve tasarım belgesi örnek adresi'],
  ['eposta.com', 'arayüz yer tutucusu örnek adresi'],
  ['e.com', 'plan belgesindeki kısa örnek adres'],
  ['y.com', 'plan belgesindeki kısa örnek adres'],
  ['b.co', 'plan belgesindeki geçersiz adres örneği'],
  // Üçüncü tarafların kendi adresleri.
  ['anthropic.com', 'commit ortak yazar satırının herkese açık adresi'],
  ['postgresql.org', 'araştırma belgelerinde PostgreSQL posta listesi arşivinin ileti kimlikleri'],
  // E-posta OLMAYAN `anahtar@sunucu` biçimi: hata izleme hizmetinin (hesap kapatıldı) belgelerdeki sahte DSN
  // sunucusu; anahtar kısmı sıfır ya da üç nokta yer tutucusudur.
  ['o0.ingest.' + 'sentry' + '.io', 'kapatılmış hata izleme hesabının belgelerdeki sahte DSN sunucusu (e-posta değil)'],
]);

/** (b) Kişisel posta sağlayıcıları ve tek istisna dosya (K-Y8-39 (a)). */
const KISISEL_SAGLAYICILAR: readonly string[] = ['gmail', 'hotmail', 'outlook', 'yahoo', 'icloud'].map(
  (ad) => ad + '.com',
);
const KISISEL_ISTISNA = 'apps/web/src/lib/destek.ts';

const ARSIV_ONEKI = 'docs/' + 'arsiv/';
const IKILI_UZANTI = /\.(png|jpe?g|gif|ico|webp|bmp|woff2?|ttf|otf|eot|pdf|zip|exe|dll|node|wasm|xlsx|docx|bin|gz|7z|mp3|mp4|db|sqlite)$/i;
const KILIT_DOSYASI = /(^|\/)package-lock\.json$/;

// Kalıplar parçalardan kurulur: kaynak metinde kalıba uyan dize geçmez (bekçi bu dosyayı da tarar).
const EPOSTA = /[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})(?![A-Za-z0-9-])/g;
const URL_KIMLIK_BILGISI = /[a-z][a-z0-9+.-]*:\/\/[^\s/@'"`]*$/i;
const ILETI_KIMLIGI = /\/message-id\/$/i;
// `@` işaretinden hemen önce yerel kısım karakteri olmalı: yıldızla maskelenmiş örnek adres sayılmaz.
const KISISEL = new RegExp(
  '[A-Za-z0-9._%+-]@(?:' + KISISEL_SAGLAYICILAR.map((a) => a.replace(/\./g, '\\.')).join('|') + ')(?![A-Za-z0-9-])',
  'i',
);
const JETON_KALIPLARI: readonly { kural: string; desen: RegExp }[] = [
  { kural: KURAL.github, desen: new RegExp('\\b(?:gh' + 'p_[A-Za-z0-9]{20,}|github' + '_pat_[A-Za-z0-9_]{20,})') },
  { kural: KURAL.google, desen: new RegExp('AI' + 'za[0-9A-Za-z_-]{35}') },
  { kural: KURAL.supabase, desen: new RegExp('\\b(?:sb' + 'p|sb_' + 'secret)_[A-Za-z0-9_-]{20,}') },
  { kural: KURAL.ozelAnahtar, desen: new RegExp('-{5}BEGIN [A-Z ]*' + 'PRIVATE KEY-{5}') },
];
const JWT = new RegExp('ey' + 'J[A-Za-z0-9_-]+\\.ey' + 'J[A-Za-z0-9_-]+\\.[A-Za-z0-9_-]+', 'g');
const IZINLI_JWT_ISS = 'supabase' + '-demo';
// 32 baytlık HMAC-SHA256 imzası base64url ile 43 karakterdir (öbür algoritmaların imzası daha uzundur); daha kısa
// imza geçerli bir imzalı jeton olamaz. `iss` taşımayan ve imzası bu eşikten kısa JWT uydurma test fikstürüdür.
const GERCEK_IMZA_EN_KISA = 43;

// ---- Saf tarama ---------------------------------------------------------------------------------
/** Metindeki e-posta adreslerinin (teknik biçimler ayıklanmış) küçük harfli alan adları. */
function epostaAlanlari(metin: string): string[] {
  const alanlar: string[] = [];
  for (const m of metin.matchAll(EPOSTA)) {
    const onceki = metin.slice(Math.max(0, (m.index ?? 0) - 300), m.index);
    if (URL_KIMLIK_BILGISI.test(onceki) || ILETI_KIMLIGI.test(onceki)) continue;
    alanlar.push(m[1].toLowerCase());
  }
  return alanlar;
}

function base64UrlCoz(parca: string): unknown {
  try {
    const duz = parca.replace(/-/g, '+').replace(/_/g, '/');
    const ikili = atob(duz + '='.repeat((4 - (duz.length % 4)) % 4));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(ikili, (k) => k.charCodeAt(0))));
  } catch {
    return null;
  }
}

function izinliJwtMi(jwt: string): boolean {
  const [, govdeParcasi = '', imza = ''] = jwt.split('.');
  const govde = base64UrlCoz(govdeParcasi);
  if (typeof govde !== 'object' || govde === null) return false; // gövde çözülemiyor
  if (!('iss' in govde)) return imza.length < GERCEK_IMZA_EN_KISA; // uydurma fikstür
  return (govde as { iss?: unknown }).iss === IZINLI_JWT_ISS;
}

/** Tek dosyanın ihlalleri: `dosya-yolu: kural-adı` (kural başına bir kez; değer yazılmaz). */
function tara(yol: string, metin: string): string[] {
  const kurallar = new Set<string>();
  if (yol.startsWith(ARSIV_ONEKI)) kurallar.add(KURAL.arsiv);
  const kisiselSet = new Set(KISISEL_SAGLAYICILAR);
  for (const alan of epostaAlanlari(metin)) {
    if (kisiselSet.has(alan)) continue; // (b) ölçer
    if (!IZINLI_ALANLAR.has(alan)) kurallar.add(KURAL.eposta);
  }
  if (yol !== KISISEL_ISTISNA && KISISEL.test(metin)) kurallar.add(KURAL.kisisel);
  for (const { kural, desen } of JETON_KALIPLARI) if (desen.test(metin)) kurallar.add(kural);
  for (const m of metin.matchAll(JWT)) if (!izinliJwtMi(m[0])) kurallar.add(KURAL.jwt);
  return [...kurallar].map((kural) => `${yol}: ${kural}`);
}

// ---- Gerçek ağaç --------------------------------------------------------------------------------
function agacDosyalari(): string[] {
  const cikti = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {
    cwd: KOK,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return [...new Set(cikti.split('\0').filter(Boolean))].sort();
}

function metinOku(yol: string): string | null {
  if (IKILI_UZANTI.test(yol) || KILIT_DOSYASI.test(yol)) return null;
  const tam = path.resolve(KOK, yol);
  if (!existsSync(tam)) return null; // çalışma kopyasında silinmiş; yol kuralı yine de uygulanır
  const metin = readFileSync(tam, 'utf8');
  return metin.includes('\0') ? null : metin;
}

const DOSYALAR = agacDosyalari();
const TARANAN = DOSYALAR.map((yol) => ({ yol, metin: metinOku(yol) }));

// ---- Öz-test örnekleri (çalışma anında kurulur) -------------------------------------------------
const AT = '@';
function b64url(metin: string): string {
  return btoa(metin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function jwtKur(govde: Record<string, unknown>, imza = 'imza'.repeat(11)): string {
  return [b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' })), b64url(JSON.stringify(govde)), imza].join('.');
}
const ORNEK_YOL = 'apps/web/src/ornek.ts';

describe('açık depo bekçisi (Y8-8b) — öz-testler', () => {
  it('(a) izinli listede olmayan e-posta alan adı kırmızı; izinli alan, teknik biçimler ve sürüm dizgisi yeşil', () => {
    expect(tara(ORNEK_YOL, `iletisim: kisi${AT}yabanci-alan.org`)).toEqual([`${ORNEK_YOL}: ${KURAL.eposta}`]);
    expect(tara(ORNEK_YOL, `bir alt alan: kisi${AT}posta.ornek.test`)).toEqual([`${ORNEK_YOL}: ${KURAL.eposta}`]);
    expect(tara(ORNEK_YOL, `veli${AT}ornek.test ve yonetici${AT}TEST.LOCAL`)).toEqual([]);
    expect(tara(ORNEK_YOL, `adres = 'https:` + `//0000${AT}gozlem.yabanci.org/0'`)).toEqual([]);
    expect(tara(ORNEK_YOL, `psql "postgresql:` + `//postgres:$PAROLA${AT}db.yabanci.org:5432/postgres"`)).toEqual([]);
    expect(tara(ORNEK_YOL, `arsiv/message-id/12345.1600000000${AT}liste.yabanci.org`)).toEqual([]);
    expect(tara(ORNEK_YOL, `"paket": "ad${AT}1.2.3", kullanici${AT}127.0.0.1, a${AT}b.c`)).toEqual([]);
  });

  it('(b) kişisel posta adresi destek dosyası dışında kırmızı; destek dosyasında yeşil', () => {
    for (const saglayici of KISISEL_SAGLAYICILAR) {
      const metin = `destek: kisi.adi${AT}${saglayici.toUpperCase()}`;
      expect(tara(ORNEK_YOL, metin), saglayici).toEqual([`${ORNEK_YOL}: ${KURAL.kisisel}`]);
      expect(tara(KISISEL_ISTISNA, metin), saglayici).toEqual([]);
    }
    expect(tara(ORNEK_YOL, 'yalnız sağlayıcı adı: gmail')).toEqual([]);
    for (const saglayici of KISISEL_SAGLAYICILAR) {
      expect(tara(ORNEK_YOL, `'a***${AT}${saglayici} adresine gönderildi'`), `maskeli ${saglayici}`).toEqual([]);
      expect(tara(ORNEK_YOL, `bildirim: a${AT}${saglayici}`), `tek harf ${saglayici}`).toEqual([
        `${ORNEK_YOL}: ${KURAL.kisisel}`,
      ]);
    }
  });

  it('(c) jeton kalıpları kırmızı; kısa ya da açık anahtar yeşil', () => {
    const kirmizi: readonly [string, string][] = [
      ['gh' + 'p_' + 'A1b2'.repeat(9), KURAL.github],
      ['github' + '_pat_' + '11AB_'.repeat(6), KURAL.github],
      ['AI' + 'za' + 'Sy'.repeat(17) + 'x', KURAL.google],
      ['sb' + 'p_' + 'c0ffee'.repeat(5), KURAL.supabase],
      ['sb_' + 'secret_' + 'ZZ'.repeat(12), KURAL.supabase],
      ['-'.repeat(5) + 'BEGIN RSA ' + 'PRIVATE KEY' + '-'.repeat(5), KURAL.ozelAnahtar],
      ['-'.repeat(5) + 'BEGIN ' + 'PRIVATE KEY' + '-'.repeat(5), KURAL.ozelAnahtar],
      [jwtKur({ iss: 'supabase', role: 'anon' }), KURAL.jwt],
      [jwtKur({ sub: 'kimlik' }), KURAL.jwt],
      [jwtKur({ sub: 'kimlik' }, 'k'.repeat(43)), KURAL.jwt],
      [jwtKur({ iss: 'supabase', role: 'anon' }, 'kisaimza'), KURAL.jwt],
      [jwtKur({ iss: IZINLI_JWT_ISS }).split('.').slice(0, 1).join('.') + '.eyJ' + 'bozuk.kisaimza', KURAL.jwt],
    ];
    for (const [metin, kural] of kirmizi) expect(tara(ORNEK_YOL, `x = '${metin}'`), kural).toEqual([`${ORNEK_YOL}: ${kural}`]);
    const yesil = [
      'gh' + 'p_' + 'kisa',
      'AI' + 'za' + 'kisa',
      'sb' + 'p_' + 'kisa',
      '-'.repeat(5) + 'BEGIN ' + 'PUBLIC KEY' + '-'.repeat(5),
      jwtKur({ iss: IZINLI_JWT_ISS, role: 'anon' }),
      jwtKur({ sub: 'kimlik' }, 'kisaimza'),
      jwtKur({ sub: 'kimlik' }, 'k'.repeat(42)),
    ];
    for (const metin of yesil) expect(tara(ORNEK_YOL, `x = '${metin}'`), metin.slice(0, 12)).toEqual([]);
  });

  it('(d) arşiv klasöründeki yol kırmızı; komşu klasör yeşil', () => {
    expect(tara(ARSIV_ONEKI + 'README.md', '# başlık')).toEqual([`${ARSIV_ONEKI}README.md: ${KURAL.arsiv}`]);
    expect(tara('docs/audit/ornek.md', '# başlık')).toEqual([]);
    expect(tara('docs/arsivler/ornek.md', '# başlık')).toEqual([]);
  });

  it('ihlal iletisi eşleşen değeri taşımaz', () => {
    const jeton = 'gh' + 'p_' + 'Q9w8'.repeat(9);
    const ihlaller = tara(ORNEK_YOL, `x = '${jeton}' ve kisi${AT}yabanci-alan.org`);
    expect(ihlaller).toHaveLength(2);
    for (const ileti of ihlaller) {
      expect(ileti.includes(jeton)).toBe(false);
      expect(ileti.includes('yabanci-alan')).toBe(false);
    }
  });
});

describe('açık depo bekçisi (Y8-8b) — gerçek ağaç', () => {
  it('dosya listesi git ile alınır ve bu dosyayı da kapsar', () => {
    expect(DOSYALAR.length).toBeGreaterThan(1000);
    expect(DOSYALAR).toContain(BU_DOSYA);
    expect(DOSYALAR).toContain(KISISEL_ISTISNA);
    expect(TARANAN.filter((d) => d.metin !== null).length).toBeGreaterThan(1000);
  });

  it('izlenen metin dosyalarında ihlal yok', () => {
    const ihlaller = TARANAN.flatMap(({ yol, metin }) => tara(yol, metin ?? ''));
    expect(ihlaller).toEqual([]);
  });

  it('izinli alan adı listesinde bayat girdi yok (her biri ağaçta geçer)', () => {
    const gorulen = new Set(TARANAN.flatMap(({ metin }) => (metin === null ? [] : epostaAlanlari(metin))));
    const bayat = [...IZINLI_ALANLAR.keys()].filter((alan) => !gorulen.has(alan));
    expect(bayat).toEqual([]);
  });
});
