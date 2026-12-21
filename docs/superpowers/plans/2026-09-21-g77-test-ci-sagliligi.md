# G77 — Test / CI / İş Akışı Sağlamlığı (Envanter Rev. 2 P3) — Uygulama Planı

> **For agentic workers:** Dalga F Fable'ın kendi aracı (`.claude/workflows/fable-opus-sonnet.js`, proje kodu DEĞİL) — Fable yazar, kuru koşuyla
> doğrular. Dalga A `fable-opus-sonnet` ile koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Her Workflow çağrısından ÖNCE
> `cd "E:/Proje/Kayıt"`. Temiz çalışma ağacıyla başlanır (`git status` boş, `dev`, HEAD `236482e5`).

**Hedef:** Envanter Rev. 2 §B4'ün kanıtlı kalemlerini kapatmak: (1) e2e `globalTeardown`'ın kaçırdığı fikstürler (`E2E Duman Anaokulu …`
okulu, `e2e-veli+…`/`e2e-ogretmen+…` hesapları) tek desen modülü + bekçi testiyle kalıcı temizlenir; (2) `saas-deploy.yml`'de `supabase link`
build'den ÖNCE koşar — ölü/scoped jeton 5 dakikalık build'i beklemeden düşürür; (3) `/admin/system` e2e'si "bekleyen 0" mutlak değerini paylaşılan
DB'den bağımsız, RPC'nin döndürdüğü sayıya göre ölçer; (4) iş akışı betiğine dört derginin dersi işlenir (tek sahibe tur bulgusu, kanıt kapsamı,
grep ölçütü kuralı, sahipsiz bekçi listesi + etkilenen test taraması).

**Mimari:** Ürün koduna dokunulmaz. e2e yardımcıları (`apps/web/e2e/helpers/`) + bir e2e spec + iki CI/iş-akışı dosyası. Yeni npm paketi YOK
(YAML doğrulaması `npx -y js-yaml` tek seferlik araçla, deno kalıbı gibi).

**Stack:** Playwright (globalTeardown, `page.request`), supabase-js admin, vitest (node), GitHub Actions YAML, Workflow betiği (JS).

**Spec:** bu planın §0'ı. Kaynak: envanter Rev. 2 B4.1, B4.5, B4.8, B2.8; raporlar 56 §6 #5, 63 §5 #1, 64 §6 #7, 65 §6 #6-#7, 71 §5, 73 §5, 75 §7,
76 §7; hafıza `surum-g56-g74-deploy`, `g71-g73-paket3-faz8-kalanlar` (sahipsiz bekçi dersleri).

---

## §0 Keşif ve karar kaydı (Fable, 2026-09-21)

| # | Kalem | Bulgu / karar |
|---|---|---|
| K1 | B4.2 e2e "METİN KAYNAĞI" (zod zinciri) | **BAYAT** — G68 Dalga F1: `veliler.spec.ts:4-6` ve `komut-kutusu/ogrenci-ice-aktar/sube-dagitimi/yil-devri/veri-disa-aktarma` spec'leri `../src/**/messages` doğrudan ithal ediyor; kalıcı bekçi `tests/e2e-import-zinciri-bekcisi.test.ts`. Plana GİRMEZ; envanter §0'a. |
| K2 | B4.3 `documents.test.tsx` "daha göster" 10 s tavanı | **BAYAT** — test `{ timeout: 20_000 }` yerel payı taşıyor, fikstür 2 belgeye indirilmiş (`:1729-1758`, G60b D / G62). Plana GİRMEZ; envanter §0'a. |
| K3 | B4.1 e2e fikstür temizliği | `global-teardown.ts` (G65 T3) VAR ama iki boşluk: (a) `like('name','E2E Anaokulu %')` → `temel-akis.spec.ts:19` `E2E Duman Anaokulu ${Date.now()}` okulunu KAÇIRIR; (b) `/^e2e\+.*@ornek\.test$/` → `e2e-veli+…` (`iletisim:48`, `veli-portal:28`, `destek-gecmis-aski:98`) ve `e2e-ogretmen+…` (`davet-giris:68`, `iletisim:65`) hesaplarını KAÇIRIR. pgTAP 93 #14/#16 kırılganlığı bu birikimin sonucu (teardown temiz çalışırsa org sayısı ≤ 50 kalır). **Karar:** desenler tek yaprak modüle (`e2e/helpers/fikstur-deseni.ts`), teardown oradan okur, vitest bekçisi spec kaynaklarını tarayıp her fikstür şablonunun desene uyduğunu kanıtlar (yeni önek eklenirse kırmızı). |
| K4 | B4.5 deploy jeton ön kontrolü | `saas-deploy.yml:50-58` `link` adımı `npm ci` + `build`'den (≈ 5 dk) SONRA koşuyor; 2026-09-21'de iki deneme bu yüzden geç düştü. **Karar:** `link` kendi adımına ayrılır ve `setup-node`'dan hemen sonra, `npm ci`'den ÖNCE koşar (aynı üç secret env'i); link durumu `supabase/.temp/` altında job boyunca kalır (`supabase/.gitignore` `.temp`), sonraki adım `db push` ile devam eder. `projects list` gibi ayrı bir "sağlık" komutu YETERSİZ (scoped jeton `projects list`i geçip `link`te düşüyordu — deneme 2). |
| K5 | B2.8 e2e "bekleyen 0" | `platform-sistem-egilim.spec.ts:183` mutlak `'0'`; `admin_trial_notification_summary()` WHERE'siz global sayım (rapor 73 §5). **Karar:** spec, tarayıcı oturumunun `access_token`'ını (`localStorage` `sb-*-auth-token`) okuyup `page.request.post` ile aynı RPC'yi çağırır (`{bekleyen, hatali, yeniden_denenecek, son_gonderim}`), kartın değerini `String(bekleyen)` ile, Gönder düğmesini `bekleyen === 0 ? disabled : enabled` ile ölçer. Sayfa ile test AYNI kaynağı okur — yarım kalmış oturum artığından bağımsız. |
| K6 | B4.4 `isolate` bağımlılığı · B4.6 `setup-deno` · B4.7 `V2_TRANSPARENT_TOKENS` | **KAPSAM DIŞI** — B4.4 ölçüm/yeniden yapılandırma işi (jsdom'suz ayrım G65'te yapıldı, geri kalanı gerekçesiz); B4.6 yeni bağımlılık (GitHub Action) — kullanıcı kararı, kota sıkışmadan gereksiz; B4.7 bilinçli. Envanterde kalır. |
| K7 | B4.8 iş akışı betiği dersleri | **Fable yazar (Dalga F, Dalga A'dan ÖNCE)** ve `kuruKosu: true` ile doğrular: (a) `genel` bulgular TEK sahibe (dosya eşleşirse o sahip, yoksa A) — rapor 64 §6 #7 "iki Sonnet aynı dosyaya"; (b) Sonnet kuralı: kırmızı-önce kanıtında geri alınan kapsam komutla aynı satırda — rapor 65 §6 #7; (c) grep ölçütü yorum dışı / "yalnız yorum" kod-satırı diff'i — rapor 75 §7, 76 §7; (d) bölme istemine sahipsiz bekçi listesi (yeni EF → `ef-cors-guard`; yeni nav → `admin-shell.test` / sidebar testleri; yeni RLS tablo → `mfa_aal2_kapisi` + `destek_yazma_bekci` + `95_g40` liste; pg_cron → e2e cron sayacı; migration → CLAUDE.md damga) + "render koşulu değişen bileşenin mevcut senkron `getBy*` assert'lerini tara" (rapor 76 §7 #2) + "kabul ölçütündeki dosya sayısını kapsam listesinden say" (rapor 76 §7 #1). |
| K8 | YAML doğrulaması | Depoda YAML ayrıştırıcı yok (python `yaml` yok, `apps/web/node_modules`'ta `yaml`/`js-yaml` yok). `npx -y js-yaml .github/workflows/saas-deploy.yml > /dev/null` (deno gibi tek seferlik `npx -y`, bağımlılık DEĞİL). Gerçek doğrulama bir sonraki `main` deploy'unda (🔒 push/merge kararı). |

## Küresel kısıtlar

- Ürün kodu (`apps/web/src`, `packages/shared`, `supabase/migrations`, `supabase/functions`) DEĞİŞMEZ. Yeni npm paketi YOK. Supabase CLI pini
  (`supabase@2.116.0`, üç workflow'da aynı) DEĞİŞMEZ.
- Teardown'daki **yerel-URL kilidi** (`global-teardown.ts` "kaldırılması YASAK" bloğu) AYNEN kalır; silme yalnız `127.0.0.1`/`localhost`.
- Sonnet'ler `npm run build` koşmaz, commit atmaz, atanmamış dosyaya dokunmaz. Yerel Supabase yığını Sonnet'te ayakta olmayabilir: e2e spec'i
  Opus kapısında koşulur, ayakta değilse Fable kapanışta koşar (K5 kabul ölçütü Fable'da da ölçülür).
- Sonnet vitest komutu: `npx vitest run tests/e2e-fikstur-deseni.test.ts` (apps/web içinde); `npx tsc --noEmit`; `npx eslint e2e tests/e2e-fikstur-deseni.test.ts`.
- Opus kapısı: `git diff --name-only` = 5 dosya (A 3 · B 2); "yorum dışı" grep ölçütleri; her sayısal iddia komut + çıktı.

---

## Dalga F — İş akışı betiği (Fable, önce) · `G77-F`

**Dosya:** `.claude/workflows/fable-opus-sonnet.js` (yalnız bu; Fable'ın aracı).

- [ ] **F1. `genel` bulguların tek sahibe yönlendirilmesi.** Düzeltme döngüsünde (`// 3) Denetim + sınırlı düzeltme döngüsü`) yeni yardımcı:

```js
function bulguSahibi(b, gorevler) {
  if (b.sahip !== "genel") return b.sahip
  const n = yolNormalle(b.dosya || "")
  const g = n ? gorevler.find((x) => x.dosyalar.some((d) => altinda(n, yolNormalle(d)))) : null
  return g ? g.sahip : gorevler[0].sahip
}
```
  `hedefler` = `gorevler.filter((g) => denetim.bulgular.some((b) => bulguSahibi(b, gorevler) === g.sahip))`; her düzeltme istemine giden
  `bulgular` = `denetim.bulgular.filter((b) => bulguSahibi(b, gorevler) === g.sahip)`. Eski "genel bulgu varsa HERKES" dalı kalkar.

- [ ] **F2. Sonnet ortak kuralları (`ORTAK_SONNET_KURALLARI`) — iki madde eklenir:**
  `"- Kırmızı-önce kanıtı: hangi değişikliği geri alıp ölçtüğünü (dosya + satır aralığı, stash/patch) KOMUTLA AYNI kanıt satırına yaz; kapsamı belirsiz kırmızı kanıt bulgudur."`
  `"- Sayısal grep ölçütlerini YORUM DIŞI satırlarda ölç; ölçütü karşılamak için dize literalini bölme ('left-' + '1/2'); 'yalnız yorum değişti' iddiası kod-satırı diff komutuyla (git diff -U0 | grep -vE '^[-+]\\s*(//|--|\\*|/\\*)') kanıtlanır."`

- [ ] **F3. Bölme istemi (`bolmeIstemi`) — üç madde eklenir (KURALLAR listesine):**
  `"- BEKÇİ SAHİPLİĞİ (sahipsiz bekçi = ret sebebi): yeni Edge Function → apps/web/tests/ef-cors-guard.test.ts; yeni nav öğesi → tests/components/admin-shell.test.tsx (platform) / sidebar-nav testleri (okul); yeni RLS tablosu → supabase/tests/database/{mfa_aal2_kapisi, destek_yazma_bekci} assert'leri + 95_g40_grant_paritesi kapalı tablo listesi; pg_cron işi ekleyen dalga → e2e cron sayacı; yeni migration → CLAUDE.md damga satırı. Planda bu dosyalar kapsamda değilse notlar alanına 'EKSİK BEKÇİ' yaz."`
  `"- Bir bileşenin render KOŞULU değişiyorsa (isPending/isError/izin) o bileşenin mevcut testlerinde senkron getBy*/toHaveLength assert'lerini tara ve etkilenenleri kartın adımlarına yaz (yeni pending durumu eski senkron assert'i kırar)."`
  `"- Kabul ölçütündeki dosya/test SAYILARINI kapsam listesinden ve kartlardan yeniden say; plan metnindeki sayı yanlışsa notlar alanında düzelt."`

- [ ] **F4. Denetim istemi (`denetimIstemi`) — 5. maddeye ek:** `"Grep ölçütlerini yorum dışı satırlarda ölç; 'yalnız yorum' ölçütlerini kod-satırı diff komutuyla ölç (Sonnet kuralı ile aynı komut)."`

- [ ] **F5. Başlık yorumu:** dosya başındaki açıklama bloğuna `// Sürüm notu 2026-09-21 (G77-F): genel bulgu tek sahibe (F1), kanıt kapsamı + grep kuralı (F2/F4), bekçi sahipliği + etkilenen test taraması + sayım (F3).` satırı.

- [ ] **F6. Kuru koşu.** `cd "E:/Proje/Kayıt"` → `Workflow name=fable-opus-sonnet args={gorev:"G77-F-KURU", plan:"Kuru koşu — betik değişikliği doğrulaması; dosya değişikliği YOK.", kabul:["git status --porcelain boş"], kapsam:["apps/web/e2e/helpers"], kuruKosu:true}` → `durum: "kabul"`, `git status` boş. Sonra commit: `chore(g77): Dalga F — iş akışı betiği …`.

**Kabul (Dalga F):** kuru koşu `kabul`; `node --check .claude/workflows/fable-opus-sonnet.js` 0; `git diff --stat` yalnız betik.

---

## Dalga A — Kod (1 koşu · `G77-A`) — Sonnet-A ‖ Sonnet-B

> **A KAPANDI 2026-09-21** — `wf_7ed7fd1a` (4 ajan ≈ 0,48 M, 17 dk, kabul tur 0). Commit'ler `54cb6b2e` (Sonnet-A) · `93e42a37`
> (Sonnet-B). Opus keşfi: `komut-kutusu.spec.ts:184` `e2e-komut-ogretmen+` iki segmentli önek → desen `(-[a-z]+)*` (plan `?` kaçırırdı);
> `@types/node` yok → bekçi `import.meta.glob ?raw` ile (plan `fs.readdirSync` tsc'yi kırardı); fikstür ölçümü 12 e-posta / 2 okul. Gerçek
> kanıt: `platform-sistem-egilim` + `temel-akis` → `[e2e teardown] 2 okul, 3 hesap silindi`, psql 0/0. Opus bulguları → Dalga D-1: (orta)
> bekçinin okul taraması totolojik (regex `E2E ` ile başlayanı yakalıyor, `e2eOkuluMu` de `startsWith('E2E ')` — desen dışı okul adı
> yakalanmıyor); (düşük) 12 e-postanın 2'si yorum satırından (`platform-sistem-egilim.spec.ts:117`, `kurulum.ts:8`) — yorum silinirse sahte
> kırmızı. Fable kapısı: build 862 ms, bundle 241,85 KB, TAM vitest 384 / 6886, lint 0, js-yaml 0.

**Arayüz (ÖNCEDEN sabit):**

| Öğe | Sözleşme |
|---|---|
| `apps/web/e2e/helpers/fikstur-deseni.ts` (YENİ, yaprak: yalnız saf sabit/fonksiyon, import YOK) | `export const E2E_OKUL_ADI_ONEKI = 'E2E ';` · `export function e2eOkuluMu(ad: string): boolean` (`ad.startsWith(E2E_OKUL_ADI_ONEKI)`) · `export const E2E_EPOSTA_DESENI = /^e2e(-[a-z]+)?\+[^@\s]+@ornek\.test$/;` · `export function e2eHesabiMi(email: string \| null \| undefined): boolean` (`typeof email === 'string' && E2E_EPOSTA_DESENI.test(email)`) · `export const E2E_SABLON_ZAMANI = '1700000000000';` (bekçi testi `${Date.now()}` yerine koyar). |
| `apps/web/e2e/global-teardown.ts` | `import { E2E_OKUL_ADI_ONEKI, e2eOkuluMu, e2eHesabiMi } from './helpers/fikstur-deseni';` · org sorgusu `.select('id, name').like('name', `${E2E_OKUL_ADI_ONEKI}%`)` + döngüde `if (!e2eOkuluMu(org.name)) continue;` · kullanıcı döngüsünde `e2eEmailRegex.test(user.email)` → `e2eHesabiMi(user.email)` (`e2eEmailRegex` sabiti silinir). Yerel-URL kilidi ve audit_log ön-silme AYNEN. |
| `platform-sistem-egilim.spec.ts` | `bekleyen` RPC'den: `const token = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^sb-.*-auth-token$/.test(x)); const s = k ? JSON.parse(localStorage.getItem(k) ?? 'null') : null; return (s?.access_token as string \| undefined) ?? null; });` · `const ozetYaniti = await page.request.post(`${SUPABASE_URL}/rest/v1/rpc/admin_trial_notification_summary`, { headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, 'content-type': 'application/json' }, data: {} });` · `const ozet = (await ozetYaniti.json()) as { bekleyen: number }`. |

### Sonnet-A — e2e fikstür deseni + teardown + bekçi testi

**Dosyalar (yalnız bunlar):**
- Create: `apps/web/e2e/helpers/fikstur-deseni.ts`
- Modify: `apps/web/e2e/global-teardown.ts` (:66-75 org sorgusu/döngüsü, :100-116 kullanıcı döngüsü, başlık yorumu)
- Create: `apps/web/tests/e2e-fikstur-deseni.test.ts`

**Adımlar:**

- [ ] **A1. Önce kırmızı test.** `apps/web/tests/e2e-fikstur-deseni.test.ts` (node projesi; `tests/e2e-import-zinciri-bekcisi.test.ts` ile aynı
  fs/path kalıbı):

```ts
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { e2eOkuluMu, e2eHesabiMi, E2E_SABLON_ZAMANI, E2E_OKUL_ADI_ONEKI } from '../e2e/helpers/fikstur-deseni';

const E2E_DIZINI = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../e2e');

describe('e2e fikstür deseni (G77 — teardown ile spec fikstürleri tek kaynaktan)', () => {
  it('okul adı: E2E önekli her ad e2e fikstürüdür, seed/demo okulu değildir', () => {
    expect(e2eOkuluMu(`E2E Anaokulu ${E2E_SABLON_ZAMANI}`)).toBe(true);
    expect(e2eOkuluMu(`E2E Duman Anaokulu ${E2E_SABLON_ZAMANI}`)).toBe(true);
    expect(e2eOkuluMu('Demo Anaokulu')).toBe(false);
    expect(e2eOkuluMu('İlk Adım E2E')).toBe(false);
    expect(E2E_OKUL_ADI_ONEKI).toBe('E2E ');
  });

  it('e-posta: e2e+, e2e-veli+, e2e-ogretmen+ @ornek.test fikstürdür; başka domain/önek değildir', () => {
    expect(e2eHesabiMi(`e2e+${E2E_SABLON_ZAMANI}@ornek.test`)).toBe(true);
    expect(e2eHesabiMi(`e2e-veli+${E2E_SABLON_ZAMANI}@ornek.test`)).toBe(true);
    expect(e2eHesabiMi(`e2e-ogretmen+${E2E_SABLON_ZAMANI}@ornek.test`)).toBe(true);
    expect(e2eHesabiMi('demo-mudur@ornek.local')).toBe(false);
    expect(e2eHesabiMi('xe2e+1@ornek.test')).toBe(false);
    expect(e2eHesabiMi('e2e+1@ornek.test.evil')).toBe(false);
    expect(e2eHesabiMi(null)).toBe(false);
    expect(e2eHesabiMi(undefined)).toBe(false);
  });

  it('spec kaynaklarındaki her fikstür şablonu desene uyar (yeni önek eklenirse bu test kırmızı)', () => {
    const dosyalar = fs
      .readdirSync(E2E_DIZINI)
      .filter((f) => f.endsWith('.spec.ts'))
      .map((f) => path.join(E2E_DIZINI, f))
      .concat([path.join(E2E_DIZINI, 'helpers', 'kurulum.ts')]);
    const epostalar: string[] = [];
    const okullar: string[] = [];
    for (const dosya of dosyalar) {
      const kaynak = fs.readFileSync(dosya, 'utf-8');
      for (const m of kaynak.matchAll(/`(e2e[^`@]*@ornek\.test)`/g)) epostalar.push(m[1].replace('${Date.now()}', E2E_SABLON_ZAMANI));
      for (const m of kaynak.matchAll(/`(E2E [^`]*Anaokulu[^`]*)`/g)) okullar.push(m[1].replace('${Date.now()}', E2E_SABLON_ZAMANI));
    }
    expect(epostalar.length).toBeGreaterThanOrEqual(6);
    expect(okullar.length).toBeGreaterThanOrEqual(2);
    const uymayanEposta = epostalar.filter((e) => !e2eHesabiMi(e));
    const uymayanOkul = okullar.filter((a) => !e2eOkuluMu(a));
    expect(uymayanEposta).toEqual([]);
    expect(uymayanOkul).toEqual([]);
  });
});
```
  Koş: `npx vitest run tests/e2e-fikstur-deseni.test.ts` → **KIRMIZI** (modül yok). Sayaç eşikleri (6 / 2) HEAD'de önce `grep -c` ile ölçülür ve
  raporda yazılır; gerçek sayı büyükse eşik gerçek sayıya çekilir (ölçüt "≥", literal bölme YASAK).

- [ ] **A2. Desen modülü.** Arayüz tablosundaki `fikstur-deseni.ts`; başlık yorumu: teardown + bekçi testinin ortak kaynağı olduğu, `kurulum.ts`
  (`e2e+…`), `temel-akis` (`E2E Duman Anaokulu`), `iletisim`/`veli-portal`/`destek-gecmis-aski` (`e2e-veli+`), `davet-giris`/`iletisim`
  (`e2e-ogretmen+`) kaynakları. Koş → test yeşil.

- [ ] **A3. Teardown.** Arayüz tablosundaki üç değişiklik; başlık yorumuna "G77: desenler `helpers/fikstur-deseni.ts`'ten — `E2E Duman Anaokulu`
  okulu ve `e2e-veli+`/`e2e-ogretmen+` hesapları artık silinir (önceki desen kaçırıyordu)". Kilit bloğu ve audit_log ön-silme AYNEN. Koş:
  `npx tsc --noEmit` 0; `npx eslint e2e/global-teardown.ts e2e/helpers/fikstur-deseni.ts tests/e2e-fikstur-deseni.test.ts` 0.

- [ ] **A4. Mutasyon kanıtı.** `fikstur-deseni.ts`'te deseni geçici olarak `/^e2e\+[^@\s]+@ornek\.test$/` (eski) yap → test 2 ve 3 KIRMIZI
  (`e2e-veli+` düşer); geri al → yeşil. Komut + çıktı rapora.

**Kabul (Sonnet-A):**
1. `tests/e2e-fikstur-deseni.test.ts` 3 test yeşil; mutasyon kanıtı (eski desen → 2 test kırmızı) komut + çıktı.
2. `global-teardown.ts`'te `e2eEmailRegex` 0, `'E2E Anaokulu %'` 0; `like('name', \`${E2E_OKUL_ADI_ONEKI}%\`)` + `e2eOkuluMu` + `e2eHesabiMi` kullanımı; yerel-URL kilidi diff'te DEĞİŞMEDİ (`git diff` o blokta satır yok).
3. `fikstur-deseni.ts` import satırı 0 (yaprak).
4. tsc 0, eslint 0.

### Sonnet-B — deploy link ön kontrolü + e2e bekleyen sayısı

**Dosyalar (yalnız bunlar):**
- Modify: `.github/workflows/saas-deploy.yml` (:21-29 adım sırası, :50-58 Supabase adımı)
- Modify: `apps/web/e2e/platform-sistem-egilim.spec.ts` (:170-190)

**Adımlar:**

- [ ] **B1. Link adımı öne.** `actions/setup-node@v7` adımının HEMEN ARDINA (`npm ci`'den önce) yeni adım:

```yaml
      # G77 (2026-09-21) — JETON ÖN KONTROLÜ: `supabase link` build'den ÖNCE koşar ki
      # ölü ya da yanlış türde (scoped/fine-grained) bir SUPABASE_ACCESS_TOKEN ≈ 5 dk'lık
      # npm ci + build'i beklemeden saniyeler içinde düşürsün (2026-09-21 sürümünde iki
      # deneme bu yüzden geç kaybedildi; supabase/supabase#50244 — yalnız CLASSIC jeton
      # çalışır). Link durumu `supabase/.temp/` altında job boyunca kalır; aşağıdaki
      # "Supabase migrations + functions" adımı YENİDEN link etmez.
      - name: Supabase link (jeton ön kontrolü)
        run: npx -y $SUPABASE_CLI link --project-ref $SUPABASE_PROJECT_REF
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
          SUPABASE_PROJECT_REF: ${{ secrets.SUPABASE_PROJECT_REF }}
          SUPABASE_DB_PASSWORD: ${{ secrets.SUPABASE_DB_PASSWORD }}
```
  "Supabase migrations + functions" adımından `npx -y $SUPABASE_CLI link --project-ref $SUPABASE_PROJECT_REF` satırı SİLİNİR (adımın `env:`
  bloğu AYNEN kalır — `db push` şifreyi, `secrets set`/`functions deploy` jetonu oradan okur). Job üstündeki `SUPABASE_CLI` yorumu "aşağıdaki
  … adımının KENDİ env bloğu" cümlesi "iki Supabase adımının" olarak güncellenir.
  Koş: `npx -y js-yaml .github/workflows/saas-deploy.yml > /dev/null` → exit 0; `grep -n "supabase.*link\|run: npm ci\|db push" .github/workflows/saas-deploy.yml` → link satırı `npm ci`'den ÖNCE, `db push`tan önce link YOK (tek `link` geçişi).

- [ ] **B2. e2e bekleyen sayısı göreli.** `platform-sistem-egilim.spec.ts:170-190`: Arayüz tablosundaki `token` + `ozet` okuması; ardından
  `expect(typeof ozet.bekleyen).toBe('number');` · `await expect(bekleyenEtiket.locator('xpath=following-sibling::p[1]')).toHaveText(String(ozet.bekleyen));`
  · `const gonder = page.getByRole('button', { name: E.gonder, exact: true }); if (ozet.bekleyen === 0) await expect(gonder).toBeDisabled(); else await expect(gonder).toBeEnabled();`.
  `:170-174` ve `:185-188` yorumları "kart ile test AYNI RPC'yi okur; paylaşılan yerel DB'de yarım kalmış oturum artığından bağımsız (G77 K5,
  rapor 73 §5)" ile güncellenir. `(e-2)` EF kimlik kapısı bloğu DEĞİŞMEZ.
  Koş: `npx tsc --noEmit` 0; `npx eslint e2e/platform-sistem-egilim.spec.ts` 0; yerel yığın ayaktaysa `npx playwright test --config=e2e/playwright.config.ts platform-sistem-egilim.spec.ts` yeşil (değilse raporda "yığın kapalı" notu; Opus/Fable koşar).

**Kabul (Sonnet-B):**
1. `saas-deploy.yml`: `js-yaml` ayrıştırma 0; `link` tam 1 kez ve `npm ci`'den önce; sonraki adımda `db push` → `secrets set` → `functions deploy` sırası aynen; üç workflow'da `SUPABASE_CLI: supabase@2.116.0` değişmedi.
2. `platform-sistem-egilim.spec.ts`: `toHaveText('0')` 0; `admin_trial_notification_summary` RPC çağrısı `page.request.post` ile; tsc/eslint 0; spec yeşil (Sonnet ya da Opus/Fable).

### Opus kapısı (Dalga A)

- `git diff --name-only` = 5 dosya (A: `e2e/helpers/fikstur-deseni.ts`, `e2e/global-teardown.ts`, `tests/e2e-fikstur-deseni.test.ts` · B: `saas-deploy.yml`, `platform-sistem-egilim.spec.ts`); ürün kodunda değişiklik YOK.
- `npx tsc --noEmit` 0 · `npx eslint . && npx eslint ../../packages/shared` 0 · `npx vitest run tests/e2e-fikstur-deseni.test.ts tests/e2e-import-zinciri-bekcisi.test.ts` yeşil · `npx -y js-yaml .github/workflows/saas-deploy.yml` 0.
- Mutasyon: Opus `fikstur-deseni.ts` desenini eski hâline çevirip bekçi testinin kırmızıya düştüğünü KENDİSİ üretir; `temel-akis.spec.ts`'e geçici `E2E Yeni Okul ${Date.now()}` benzeri DESEN DIŞI (`Ornek E2E ${Date.now()}`) bir literal ekleyip 3. testin kırmızıya düştüğünü üretir, geri alır.
- Yerel Supabase ayaktaysa (`docker ps` → `supabase_db_*`): `platform-sistem-egilim.spec.ts` koşulur; teardown kanıtı: koşu öncesi/sonrası `select count(*) from organizations where name like 'E2E %'` (psql) — sonrası 0.

---

## Dalga D-1 — Bekçi düzeltmesi (1 koşu · `G77-D1`) — yalnız Sonnet-A (tek parça)

> **D-1 KAPANDI 2026-09-21** — `wf_46c494c1` (3 ajan ≈ 0,24 M, 7,5 dk, kabul tur 0). Commit `87e97b93`. Opus mutasyonları: (a) `okulAdi`
> `Ornek Anaokulu` → KIRMIZI, (b) yorumdaki desen dışı adres → YEŞİL kalır, (c) kod satırı → KIRMIZI; düşük not: satır sonu/blok yorumları
> süzgeç dışı (fail-closed). Fable kapısı: 27/27 + TAM vitest 384 / 6886, tsc 0, eslint 0. **G77 KAPANDI** — rapor `docs/audit/77-test-ci-sagliligi.md`.

**Kaynak:** Dalga A Opus bulguları (orta + düşük). **Dosya (yalnız bu):** `apps/web/tests/e2e-fikstur-deseni.test.ts`.

**Arayüz (sabit):** `fikstur-deseni.ts` ihracatları DEĞİŞMEZ; test başlıkları DEĞİŞMEZ; `KAYNAKLAR` glob'u DEĞİŞMEZ.

- [ ] **D1.1 Yorum satırlarını ayıkla (düşük bulgu).** 3. testte tarama, kaynağın yorum satırları çıkarılmış hâli üzerinde yapılır:
  `const kod = kaynak.split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');` — iki `matchAll` `kod` üzerinde. E-posta eşiği ölçülen
  KOD satırı sayısına (Opus ölçümü 10) çekilir: `expect(epostalar.length).toBeGreaterThanOrEqual(10);`. HEAD'de önce ölç:
  `node -e` ile aynı regex + yorum süzgeci 18 dosyada → sayı raporda (10 bekleniyor; farklıysa ölçülen sayı). Yorum bloğu güncellenir
  ("yorum satırları ayıklanır — `platform-sistem-egilim.spec.ts:117` ve `kurulum.ts:8` yorumlarındaki örnek adresler sayılmaz; eşik 10 = kod
  satırındaki gerçek fikstür sayısı").

- [ ] **D1.2 Okul taraması totolojiden çıkar (orta bulgu).** `/`(E2E [^`]*Anaokulu[^`]*)`/g` regex'i KALDIRILIR; yerine okul fikstürü ÜRETEN
  atamalar taranır: `/(?:okulAdi|organizationName)\s*=\s*`([^`]*)`/g` — `helpers/kurulum.ts:102` (`const organizationName = ...`, `yeniOkulKur`)
  ve `temel-akis.spec.ts:19` (`const okulAdi = ...`, register UI) e2e okullarının TEK iki üretim noktasıdır; atama değerinin `E2E ` ile başlayıp
  başlamadığını `e2eOkuluMu` ölçer (artık regex öne koşulmuyor). Okul eşiği `toBeGreaterThanOrEqual(2)` aynen. Yorum: "okul adı regex'i
  E2E-anchored olduğundan totolojikti (Opus G77-A); üretim noktası ataması taranır — değer desen dışına çıkarsa kırmızı".

- [ ] **D1.3 Kapı.** `npx vitest run tests/e2e-fikstur-deseni.test.ts` 3/3 yeşil · `npx tsc --noEmit` 0 · `npx eslint tests/e2e-fikstur-deseni.test.ts` 0
  · `git diff --name-only` yalnız bu dosya. Kapsam dışı dosyaya (spec'ler, kurulum.ts, fikstur-deseni.ts) DOKUNMA — mutasyon kanıtlarını Opus üretir.

**Kabul (D-1):**
1. 3 test yeşil; eşikler 10 / 2 ve ölçüm komutu + çıktısı raporda (yorum süzgeçli).
2. Yorum süzgeci `!/^\s*\/\//` ile; okul taraması `okulAdi|organizationName` ataması üzerinden; eski `E2E [^`]*Anaokulu` regex'i 0.
3. tsc 0, eslint 0; diff yalnız test dosyası; `fikstur-deseni.ts` değişmedi.

**Opus kapısı (D-1) — mutasyonlar Opus'ça üretilir ve sha256 ile geri alınır:**
- (a) `temel-akis.spec.ts:19` `okulAdi` değeri geçici `Ornek Anaokulu ${Date.now()}` → test 3 KIRMIZI (`uymayanOkul` dolu).
- (b) `temel-akis.spec.ts`'e geçici yorum satırı `// \`e2e-yorum+${Date.now()}@ornek.test\`` → test YEŞİL kalır, sayaç değişmez (yorum ayıklandı).
- (c) `temel-akis.spec.ts`'e geçici kod satırı `const m = \`e2e_yeni+${Date.now()}@ornek.test\`;` → test 3 KIRMIZI (e-posta koruması sürüyor).
- tsc 0, `npx eslint .` 0, `npx vitest run tests/e2e-fikstur-deseni.test.ts tests/e2e-import-zinciri-bekcisi.test.ts` yeşil; `git diff --name-only` = 1 dosya.

---

## Kapanış (Fable)

1. Yerel yığın (Docker) ayakta değilse başlat; `npx playwright test --config=e2e/playwright.config.ts temel-akis.spec.ts iletisim.spec.ts platform-sistem-egilim.spec.ts` → teardown çıktısı
   `[e2e teardown] N okul, M hesap silindi` (N ≥ 2: `E2E Anaokulu` + `E2E Duman Anaokulu`; M ≥ 3: `e2e+`, `e2e-veli+`, `e2e-ogretmen+`) + psql sayımı 0.
2. `npm run build` · `npm run lint` · `check:bundle` (ürün kodu değişmediği için 241,85 KB sabit) · TAM `vitest run`.
3. Commit'ler: `chore(g77): Dalga F — betik` · `test(g77): Dalga A — e2e fikstür deseni + teardown + bekçi` · `chore(g77): Dalga A — deploy link ön kontrolü + e2e bekleyen göreli`.
4. Rapor `docs/audit/77-test-ci-sagliligi.md` · teknik-mimari §12.2 (deploy adım sırası) + §12.2a (teardown deseni) + §19 · envanter Rev. 2: B4.1/B4.5/B4.8/B2.8 KAPANDI, B4.2/B4.3 §0 (bayat), B4.4/B4.6/B4.7 kapsam dışı notu · CLAUDE.md Orkestrasyon "en fazla 2 düzeltme turu" cümlesine "(genel bulgu tek sahibe)" eki · hafıza.
5. Gerçek deploy doğrulaması bir sonraki `main` merge'ünde (🔒 kullanıcı kararı; rapor "beklenen kanıt" satırı).
