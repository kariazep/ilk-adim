# G96 — Yardım Merkezi — Uygulama Planı

> **For agentic workers:** Yürütme yöntemi SABİT: `fable-opus-sonnet`, koşu başına bir kart (§3–§9). Sonnet `npm run build` ve e2e KOŞMAZ; `npx tsc --noEmit` + hedefli `npx vitest run <dosya>`. Commit, doküman (`teknik-mimari.md`, `docs/audit/`, `docs/route-redirects.md`, `legal/README.md`, hafıza) Fable'ındır — Sonnet dokunmaz. Her koşu kendi commit'iyle kapanır; sonraki koşu temiz çalışma ağacıyla başlar.

**Goal:** "Asistan" ekranını beş role açık, uygulama sorularını role göre yanıtlayan Yardım Merkezi'ne dönüştürmek ve tüm yapay zekâ çağrılarını Gemma 4'e taşımak.

**Architecture:** Model çağrısı tek ortak modüle (`_shared/model.ts`) alınır. Yeni `help-center` Edge Function'ı, fonksiyon klasöründe duran elle yazılmış rol bazlı konu kataloğundan ilgili konuları seçip modele verir; sık sorulanlar ve konu listesi modelsiz çalışır. Web tarafında `/help` rotası üç sekmeli tek ekrandır; eski asistan "Yazı taslağı" sekmesine taşınır.

**Tech Stack:** Supabase Edge Functions (Deno), Google Gemini API REST (`gemma-4-31b-it`), React 19 + Vite + Tailwind v4 + Radix, vitest, Playwright, pgTAP.

**Spec:** `docs/superpowers/specs/2026-09-28-g96-yardim-merkezi-design.md` · Görsel taslak: https://claude.ai/artifact/B3oUy3TFMA8WdGu9SpfBje

## 0. Onay kaydı

- Spec onayı: kullanıcı, 2026-09-28 ("onay").
- Hukuki metin kararı (2026-09-28): okul aydınlatma metni v4 **şimdi, bu işle birlikte**. Yan etki kullanıcıya bildirildi: tüm velilerin aydınlatma onayı "Güncellenmeli" durumuna düşer.
- Dosya silme onayı (2026-09-28): `apps/web/src/routes/assistant.tsx` ve `apps/web/tests/routes/assistant.test.tsx` silinir; testlerin tamamı yeni sekmenin test dosyasına taşınır.
- Plan onayı: kullanıcı, 2026-09-28; plan onayı sorusuna yanıt birebir "Onayla, Koşu A'yı başlat". Kod yazımı için kullanıcı onayı VARDIR; koşular sırayla ilerler, yalnız erken durma noktasında ya da dosya listesi / kabul ölçütü değişecekse yeniden sorulur. "Onay yok" gerekçesiyle durmak bulgudur.

- Koşu A canlı dumanı sonrası kararlar (kullanıcı, 2026-09-28; ölçüm §3 "Koşu A-2" başında):
  - Model sorusuna yanıt birebir "Hepsi Gemma 26b (Önerilen)": varsayılan model `gemma-4-26b-a4b-it`; düşünme kısık; sağlayıcı 5xx yanıtında bir kez yeniden deneme; taslak yönergelerine biçim kuralı (emoji yok, giriş/kapanış açıklaması yok).
  - Adımlar sorusuna yanıt birebir "Katalogdan (Önerilen)": yardım yanıtında model konuyu seçer ve özeti yazar; adımlar ve ekran bağlantısı katalogdaki konudan aynen alınır; konu bulunamazsa adım gösterilmez.

- Koşu A-2 canlı dumanı sonrası kararlar (kullanıcı, 2026-09-28; ölçüm §3c başında):
  - Güvenilirlik sorusuna yanıt birebir "Yalnız güçlü yeniden deneme": en çok 3 deneme, 0,5 ve 2 sn bekleme, deneme başı 12 sn, toplam 25 sn; kapalı model yedeği YOK.
  - Belirteç sorusuna yanıt birebir "Yanıt reddedilsin, yeniden üretilsin (Önerilen)".

- Koşu D2 sonrası kapsam genişlemeleri (kullanıcı, 2026-09-29; üçü de plan boşluğuydu, §9a):
  - İki e2e dosyası sorusuna yanıt birebir "Evet, güncellensin (Önerilen)": `apps/web/e2e/veli-portal.spec.ts` ve `apps/web/e2e/muhasebe.spec.ts` dosya listesine eklendi (menü bağlantı sayıları 12 → 13, 7 → 8).
  - Ay sonu tarih hatası sorusuna yanıt birebir "Evet, birlikte düzelt (Önerilen)": `apps/web/e2e/saglik-kayit.spec.ts` dosya listesine eklendi (G96 ile ilgisiz test tarih bombası).
  - Üst çubuk çakışması sorusuna yanıt birebir "Düğmeleri sıkıştır (Önerilen)": 640 px altında menü, arama ve yardım düğmeleri daraltılır; yardım düğmesi hiçbir genişlikte gizlenmez.

Spec'e göre keşifte ortaya çıkan eklemeler (davranış değişmez):

1. Veli konularına beşinci grup "Hesabım" eklendi (veli `/settings/hesabim` sayfasına erişir; kapsama bekçisi bu sayfayı da ister).
2. İkinci yeni arayüz bileşeni `AcilirSatir` (konu listesinin aç-kapa satırı; ekranda ham `<button>` yasağı gereği).
3. Sağlayıcı anahtarı adres satırında değil `x-goog-api-key` başlığında taşınır (anahtar günlüklere düşmesin).
4. Modelden boş metin dönerse 503 `saglayici_hatasi` (bugün boş taslak 200 ile dönüyordu).
5. Üst çubuk düğmesi ayrıntı sayfalarında en yakın üst ekranın konusunu açar (`/children/123` → Öğrenciler).
6. Okul kurulumunu yapan iki veritabanı fonksiyonu (`create_organization_with_setup`, `admin_create_organization`) yeni metin sürümünü çağıracak biçimde yeniden tanımlanır; gövdeleri aynen korunur.

## 1. Global Constraints

- Arayüz metni koda gömülmez; tümü `features/help/messages.ts` ve `components/layout/messages.ts` içinde.
- Token'lar `apps/web/src/styles/app.css`'ten; ham hex, rastgele ölçü (`w-[347px]`), `dark:` öneki YASAK. Ekranda ham `<button>`/`<input>` yok; yalnız `components/ui/`.
- Yeni npm paketi YOK. SDK YOK (REST kalır). Akış (streaming) YOK.
- Model adı `AI_MODEL` ortam değişkeninden, varsayılan `gemma-4-26b-a4b-it` (Koşu A-2 kararı; Koşu A `gemma-4-31b-it` ile kapandı). `GEMINI_MODEL` okunmaz. Anahtar adı `GEMINI_API_KEY` değişmez. Anahtar URL'de taşınmaz; `x-goog-api-key` başlığıyla gider.
- `.env` dosyalarına ve anahtarlara dokunulmaz.
- Hata kodları (spec §4.2): `yetkisiz` 401 · `gecersiz_girdi` 400 · `abonelik_yok` 402 · `salt_okuma` 403 · `icerik_engellendi` 422 · `cok_hizli` 429 · `hiz_siniri` 429 · `yardim_yogun` 429 · `saglayici_hatasi` 503 · `bilinmeyen` 500.
- Kota (spec §4.4): `help-dk:{user_id}` 5/60 sn (istek başında artar) · `help:{user_id}` veli 10, personel 20 / gün (yalnız başarılı yanıtta artar) · `help:platform` `AI_YARDIM_GUNLUK_TAVAN` varsayılan 1000 / gün (yalnız başarılı yanıtta artar).
- Girdi sınırları: 1–6 mesaj, toplam ≤ 4.000 karakter, tek soru ≤ 500 karakter, son mesaj `kullanici`.
- Yeni migration damgası `20260924180000`'den büyük: `20260928100000`. Fonksiyon yaratan migration üçlü `revoke` taşır.
- Yerel Supabase komutları pinli: `npx -y supabase@2.116.0 …`. Deno denetimi: `npx -y deno@2.9.6 check …` (çıkış kodu `PIPESTATUS[0]`).
- Mevcut testler gevşetilmez ve silinmez; yalnız bu planda adı geçen iddialar, yazılı gerekçeyle güncellenir.
- e2e locator'ları kapsayıcı üzerinden (`getByRole`, `getByTestId`) ya da `exact: true`; çıplak `page.getByText` YASAK.
- Kanıtta `grep` kullanılıyorsa yorum satırları da sayılır; ölçüt yazılırken bu hesaba katılmıştır.

## 2. Dosya haritası

| Dosya | Sorumluluk | Koşu |
|---|---|---|
| `supabase/functions/_shared/model-mantik.ts` (yeni) | Saf: adres, istek gövdesi, yanıt çözme | A |
| `supabase/functions/_shared/model.ts` (yeni) | Deno: anahtar, `fetch`, zaman aşımı | A |
| `supabase/functions/ai-assistant/index.ts` | Dört aksiyon `modelCagir` kullanır | A |
| `apps/web/tests/ai-prompt-guard.test.ts` | Bekçi yeni yapıya uyarlanır | A |
| `apps/web/tests/functions/model-mantik.test.ts` (yeni) | Saf modül birim testleri | A |
| `apps/web/tsconfig.json` | `allowImportingTsExtensions` | B |
| `supabase/functions/help-center/icerik/tipler.ts` (yeni) | Konu tipleri | B |
| `supabase/functions/help-center/icerik/konular-{yonetici,ogretmen,muhasebe,veli}.ts` (yeni) | Rol bazlı konular | B |
| `supabase/functions/help-center/icerik/sss.ts` (yeni) | Sık sorulanlar | B |
| `supabase/functions/help-center/icerik/katalog.ts` (yeni) | Rol süzgeçleri, gruplar, ekran haritası | B |
| `supabase/functions/help-center/konu-sec.ts` (yeni) | Saf konu seçici | B |
| `apps/web/tests/functions/yardim-icerik.test.ts` (yeni) | Kapsama ve yapı bekçisi | B |
| `apps/web/tests/functions/yardim-konu-sec.test.ts` (yeni) | Seçici birim testleri | B |
| `supabase/functions/help-center/mantik.ts` (yeni) | Saf: girdi çözme, istem, yanıt çözme, kota sabitleri | C |
| `supabase/functions/help-center/index.ts` (yeni) | Deno: kapılar, kota, model çağrısı | C |
| `apps/web/tests/functions/yardim-mantik.test.ts` (yeni) | Saf modül birim testleri | C |
| `apps/web/tests/ef-cors-guard.test.ts` | 24 → 25 | C |
| `apps/web/tests/functions/destek-kesme-bekci.test.ts` | 12 → 13, 35 → 36 | C |
| `apps/web/src/features/help/{api,messages}.ts` (yeni) | Sunucu katmanı, metinler | D1 |
| `apps/web/src/features/help/components/*.tsx` (yeni, 5 dosya) | Sekmeler, yanıt kartı, yan sütun | D1 |
| `apps/web/src/components/ui/yol-tarifi.tsx` (yeni) | Dikey adım patikası | D1 |
| `apps/web/src/components/ui/acilir-satir.tsx` (yeni) | Denetimli aç-kapa satırı | D1 |
| `apps/web/src/routes/help.tsx` (yeni) | Sayfa | D1 |
| `apps/web/src/routes/dev/showcase.tsx`, `showcase/yol-tarifi-section.tsx`, `showcase/acilir-satir-section.tsx` (yeni) | Showcase bölümleri | D1 |
| `apps/web/src/routes/router.tsx` | `/help`, `/assistant` yönlendirmesi | D2 |
| `apps/web/src/components/layout/{nav-items.ts,messages.ts,topbar.tsx}` | Menü, üst çubuk düğmesi | D2 |
| `apps/web/src/routes/assistant.tsx`, `apps/web/tests/routes/assistant.test.tsx` | SİLİNİR | D2 |
| `apps/web/e2e/yardim-merkezi.spec.ts` (yeni) | Gerçek tarayıcı kapısı | D2 |
| `supabase/migrations/20260928100000_g96_hukuki_metin_v4.sql` (yeni) | Okul aydınlatma v4 | E |
| `supabase/tests/database/135_g96_hukuki_metin_v4.sql` (yeni) | pgTAP | E |
| `supabase/seed.sql`, pgTAP 79 / 85 / 102 | Taze okul beklentisi v4.0 | E |
| `apps/web/src/features/legal/{surumler,metinler}.ts` | Platform metni v0.2 | E |

## 3. Koşu A — Model katmanı

### A1 — Saf modül

Dosya: `supabase/functions/_shared/model-mantik.ts`. İçe aktarma satırı YOK (vitest doğrudan okur; `rol-mantik.ts` kalıbı).

```ts
export const VARSAYILAN_MODEL = 'gemma-4-31b-it';
export const MODEL_ZAMAN_ASIMI_MS = 20_000;

export interface ModelIcerik {
  role: 'user' | 'model';
  parts: { text: string }[];
}

export type ModelSonuc =
  | { kind: 'ok'; text: string }
  | { kind: 'error'; status: number; error: string };

export function modelAdresi(model: string): string;
// → `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`

export function modelIstekGovdesi(sistemYonergesi: string, icerikler: ModelIcerik[]): Record<string, unknown>;
// → { systemInstruction: { parts: [{ text: sistemYonergesi }] }, contents: icerikler }

export function modelYanitiCoz(govde: unknown): ModelSonuc;
```

`modelYanitiCoz` kuralları, sırayla:
1. `govde` nesne değilse → `{ kind: 'error', status: 503, error: 'saglayici_hatasi' }`.
2. `promptFeedback.blockReason` doluysa → 422 `icerik_engellendi`.
3. `candidates[0]` yoksa ya da `finishReason === 'SAFETY'` ise → 422 `icerik_engellendi`.
4. Metin: `content.parts` içinden `thought !== true` olan ve `text` alanı dize olan parçalar birleştirilir.
5. Birleşen metin `trim()` sonrası boşsa → 503 `saglayici_hatasi`.
6. Aksi hâlde `{ kind: 'ok', text }`.

### A2 — Deno modülü

Dosya: `supabase/functions/_shared/model.ts`.

```ts
import {
  MODEL_ZAMAN_ASIMI_MS, VARSAYILAN_MODEL, modelAdresi, modelIstekGovdesi, modelYanitiCoz,
  type ModelIcerik, type ModelSonuc,
} from './model-mantik.ts';
export type { ModelIcerik, ModelSonuc } from './model-mantik.ts';

export async function modelCagir(sistemYonergesi: string, icerikler: ModelIcerik[]): Promise<ModelSonuc>;
```

Davranış: `GEMINI_API_KEY` yoksa 503 `saglayici_hatasi`. Model `Deno.env.get('AI_MODEL') ?? VARSAYILAN_MODEL`. `POST`, başlıklar `Content-Type: application/json` ve `x-goog-api-key`. `AbortController` ile `MODEL_ZAMAN_ASIMI_MS`. Ağ hatası, zaman aşımı, `!ok` yanıt ve JSON çözme hatası → 503 `saglayici_hatasi`. Başarılı gövde `modelYanitiCoz`'a verilir.

### A3 — `ai-assistant` geçişi

Dosya: `supabase/functions/ai-assistant/index.ts`.

1. Silinir: `GEMINI_TIMEOUT_MS`, `GeminiPart`, `GeminiCandidate`, `GeminiResponseBody`, `GeminiContent`, `GeminiOutcome`, `callGemini`.
2. Eklenir: `import { modelCagir } from '../_shared/model.ts';`.
3. Dört `callGemini(` çağrısı `modelCagir(` olur; argümanlar aynı.
4. Yorumlardaki `callGemini`, `GEMINI_MODEL`, `generativelanguage` geçişleri yeni adlara çevrilir. Sağlayıcıyı anlatan yorumlarda "model" sözcüğü kullanılır.
5. DOKUNULMAZ: dört sistem yönergesi metni, üç istem kurucunun gövdesi, kapı sırası, rol kümeleri, `redakteEt`/`belirtecCoz` çağrıları, `gizle.ts`.

### A4 — Testler

`apps/web/tests/functions/model-mantik.test.ts` (yeni; içe aktarma `'../../../../supabase/functions/_shared/model-mantik'`):

| Test | Girdi | Beklenen |
|---|---|---|
| adres | `modelAdresi('gemma-4-31b-it')` | `…/models/gemma-4-31b-it:generateContent`, içinde `?key=` yok |
| gövde | yönerge + 2 içerik | `systemInstruction.parts[0].text` yönerge; `contents` aynı dizi |
| olağan yanıt | tek parça metin | `{ kind: 'ok', text }` |
| düşünme parçası | `[{ text: 'iç', thought: true }, { text: 'yanıt' }]` | `text === 'yanıt'` |
| engel | `promptFeedback.blockReason: 'SAFETY'` | 422 `icerik_engellendi` |
| güvenlik bitişi | `finishReason: 'SAFETY'` | 422 `icerik_engellendi` |
| aday yok | `{ candidates: [] }` | 422 `icerik_engellendi` |
| boş metin | `parts: [{ text: '  ' }]` | 503 `saglayici_hatasi` |
| nesne değil | `null`, `'x'`, `42` | 503 `saglayici_hatasi` |
| parça yok | `candidates: [{ content: {} }]` | 503 `saglayici_hatasi` |

`apps/web/tests/ai-prompt-guard.test.ts` güncellemeleri:
- Yeni iki kaynak glob'u: `_shared/model.ts`, `_shared/model-mantik.ts` (kör-tarama sigortası: her biri tam 1 dosya).
- K1 `gelisimBolgesi` bitiş işareti `'interface GeminiPart'` → `'function isAiEnabled('`.
- K2 test adlarındaki `callGemini` → `modelCagir`; iddialar aynı.
- K3: SDK izi üç kaynakta da yok. Kapsam sigortası: `generativelanguage.googleapis.com` `model-mantik.ts` içinde VAR, `ai-assistant/index.ts` içinde YOK.
- K4: `streamGenerateContent` üç kaynakta da yok; `:generateContent` `model-mantik.ts` içinde var; `?key=` üç kaynakta da yok; `x-goog-api-key` `model.ts` içinde var.
- K5 (yeni): `GEMINI_MODEL` üç kaynakta da yok; `AI_MODEL` `model.ts` içinde var.

### Kabul ölçütleri — A

1. `git grep -n "callGemini\|GEMINI_MODEL\|GeminiPart\|generativelanguage" -- supabase/functions/ai-assistant/index.ts` çıktısı boş. (`gizle.ts` kapsam dışıdır: gövdesi iki ikiz dosyayla karakter karakter aynı tutulur, yorumundaki `callGemini` geçişi bu işte değişmez.)
2. `npx vitest run tests/functions/model-mantik.test.ts` → 10 test grubu yeşil.
3. `npx vitest run tests/ai-prompt-guard.test.ts tests/functions/destek-kesme-bekci.test.ts tests/ef-cors-guard.test.ts tests/sentry-ctx-guard.test.ts tests/shared/redaksiyon.test.ts` → yeşil; `destek-kesme-bekci` sayıları değişmedi (4 / 4 / 4, toplam 35).
4. `npx -y deno@2.9.6 check supabase/functions/ai-assistant/index.ts supabase/functions/_shared/model.ts` çıkış kodu 0.
5. `npx tsc --noEmit` 0 hata.
6. `git diff --name-only` yalnız Kapsam A.
7. Kırmızı-önce kanıtı: `model-mantik.test.ts` modül yazılmadan koşulduğunda KIRMIZI (komut + çıktı özeti raporda).

### Kapsam — A

`supabase/functions/_shared/model.ts`, `supabase/functions/_shared/model-mantik.ts`, `supabase/functions/ai-assistant/index.ts`, `apps/web/tests/ai-prompt-guard.test.ts`, `apps/web/tests/functions/model-mantik.test.ts`.

### Fable kapısı — A

Build + lint + tam vitest + `check:bundle`. Ardından yerel duman: `npx -y supabase@2.116.0 start`, `docker restart supabase_edge_runtime_anaokulu`, demo kurucu oturumuyla `ai-assistant` `chat` çağrısı. Beklenen 200 ve Türkçe metin. 503 dönerse yerel anahtar eksiktir ya da model kimliği bu anahtara kapalıdır; kullanıcıya bildirilir, Koşu C'ye geçilmez. Aynı dumanda dört aksiyonun birer örnek çıktısı rapora alınır (kalite karşılaştırması, spec §11).

## 3b. Koşu A-2 — Model seçimi düzeltmesi

### Ölçüm (Fable, 2026-09-28, yerel anahtarla doğrudan sağlayıcıya)

| Model | Başarı | Süre | Not |
|---|---|---|---|
| `gemma-4-31b-it` | 5 denemede 1 | 32,8 sn | 4 deneme `500 INTERNAL` (0,7–0,9 sn) |
| `gemma-4-26b-a4b-it` | 7 denemede 7 | 1,8–5,8 sn | `thinkingLevel: 'minimal'` ile düşünme parçası boş |
| `gemini-3.6-flash` | 2 denemede 2 | 5,5–16,7 sn | 319–578 düşünme token'ı |

`ListModels` iki Gemma kimliğini de listeliyor; sorun model erişimi değil, büyük modelin ücretsiz katmandaki kararsızlığı. Gemma 26b taslakta giriş cümlesi ve emoji ekledi; yardım yanıtında JSON'u kod çitiyle sardı, düğme adını bozdu ve konu kimliği yerine ekran adını yazdı.

### A2.1 — `model-mantik.ts`

```ts
export const VARSAYILAN_MODEL = 'gemma-4-26b-a4b-it';
export const EN_FAZLA_DENEME = 2;
export const YENIDEN_DENEME_BEKLEME_MS = 400;

export function modelIstekGovdesi(sistemYonergesi: string, icerikler: ModelIcerik[], model: string): Record<string, unknown>;
// model 'gemma-' ile başlıyorsa gövdeye generationConfig: { thinkingConfig: { thinkingLevel: 'minimal' } } eklenir;
// başka modelde generationConfig alanı HİÇ yazılmaz.

export function yenidenDenenebilirMi(httpDurumu: number): boolean;
// 500, 502, 503, 504 → true; diğer her değer → false
```

`modelYanitiCoz` kural 2 düzeltmesi (Koşu A düşük bulgusu): `promptFeedback.blockReason` değeri doğrusal (truthy) ise 422; yalnız dize olma şartı kalkar.

### A2.2 — `model.ts`

En çok `EN_FAZLA_DENEME` deneme. Yeniden deneme YALNIZ sağlayıcı yanıt verdiğinde ve `yenidenDenenebilirMi(yanit.status)` doğruysa yapılır; denemeler arasında `YENIDEN_DENEME_BEKLEME_MS` beklenir. Ağ hatası ve zaman aşımında yeniden deneme YOK (kullanıcı 40 saniye beklemesin). Her denemenin kendi `AbortController`'ı ve kendi `clearTimeout`'u vardır. `modelIstekGovdesi` üçüncü argümanla çağrılır.

### A2.3 — `ai-assistant/index.ts`

```ts
// Biçim kuralı — dört sistem yönergesinin ORTAK eki (G96 Koşu A-2, kullanıcı kararı):
// açık ağırlıklı model taslağın başına giriş cümlesi ve emoji ekliyordu.
const BICIM_YONERGESI =
  ' Yanıtında emoji kullanma. Giriş ya da kapanış açıklaması ekleme; yalnız istenen metni yaz.';
```

`SYSTEM_INSTRUCTION`, `DEVELOPMENT_SYSTEM_INSTRUCTION`, `FINANCE_REMINDER_SYSTEM_INSTRUCTION`, `OFFICIAL_LETTER_SYSTEM_INSTRUCTION` sabitlerinin SONUNA `+ BICIM_YONERGESI` eklenir. Sabitlerin mevcut metni ve `BELIRTEC_YONERGESI` eki DEĞİŞMEZ. Üç istem kurucu, kapılar, redaksiyon DEĞİŞMEZ.

### A2.4 — Testler

`tests/functions/model-mantik.test.ts`:

| Test | İddia |
|---|---|
| varsayılan model | `VARSAYILAN_MODEL === 'gemma-4-26b-a4b-it'` |
| düşünme: Gemma | `modelIstekGovdesi(y, i, 'gemma-4-26b-a4b-it').generationConfig` `{ thinkingConfig: { thinkingLevel: 'minimal' } }` |
| düşünme: başka model | `modelIstekGovdesi(y, i, 'gemini-3.6-flash')` nesnesinde `generationConfig` anahtarı yok |
| yeniden deneme | 500, 502, 503, 504 → `true`; 200, 400, 401, 403, 404, 429 → `false` |
| engel: dize olmayan | `blockReason: 1` ve `blockReason: {}` → 422 `icerik_engellendi` |
| sabitler | `EN_FAZLA_DENEME === 2`, `YENIDEN_DENEME_BEKLEME_MS === 400` |

Mevcut on grup kalır; gövde testi üçüncü argümanla güncellenir.

`tests/ai-prompt-guard.test.ts`: K6 (yeni) — `ai-assistant/index.ts` kaynağında `BICIM_YONERGESI` dizesi tam 5 kez geçer (1 tanım + 4 kullanım; yorumda bu ad geçmez); `model.ts` kaynağında `yenidenDenenebilirMi(` geçer.

### Kabul ölçütleri — A-2

1. `npx vitest run tests/functions/model-mantik.test.ts tests/ai-prompt-guard.test.ts tests/functions/destek-kesme-bekci.test.ts tests/ef-cors-guard.test.ts tests/sentry-ctx-guard.test.ts` → yeşil; yeni altı test grubu var.
2. `git grep -n "gemma-4-31b-it" -- supabase/functions apps/web/tests` çıktısında yalnız test girdisi olarak kullanılan satırlar var (adres testi); `VARSAYILAN_MODEL` tanımı `gemma-4-26b-a4b-it`.
3. `npx -y deno@2.9.6 check supabase/functions/ai-assistant/index.ts supabase/functions/_shared/model.ts` çıkış kodu 0; `npx tsc --noEmit` 0.
4. `git diff -U0 supabase/functions/ai-assistant/index.ts` kod satırları: bir sabit tanımı + dört `+ BICIM_YONERGESI` eki; başka kod satırı yok.
5. `git diff --name-only` yalnız Kapsam A-2.
6. Kırmızı-önce: yeni altı test grubu, modül değişmeden koşulduğunda KIRMIZI.

### Kapsam — A-2

`supabase/functions/_shared/model-mantik.ts`, `supabase/functions/_shared/model.ts`, `supabase/functions/ai-assistant/index.ts`, `apps/web/tests/functions/model-mantik.test.ts`, `apps/web/tests/ai-prompt-guard.test.ts`.

### Fable kapısı — A-2

Build + lint + tam vitest + `check:bundle` → `docker restart supabase_edge_runtime_anaokulu` → demo hesaplarla `ai-assistant` üzerinden `chat`, `official-letter`, `development-report` çağrıları. Beklenen: 200, Türkçe metin, emoji ve giriş cümlesi yok, süre < 20 sn.

## 3c. Koşu A-3 — Güçlü yeniden deneme ve belirteç koruması

### Ölçüm (Fable, 2026-09-28, Koşu A-2 canlı dumanı)

| Yol | Başarı | Not |
|---|---|---|
| İşlev üzerinden sohbet taslağı | 11 / 11 | 2,9–3,6 sn |
| İşlev üzerinden aidat hatırlatma | 12 / 23 | hızlı başarısızlık ~2,2 sn (art arda iki `500`), yavaş başarısızlık 20 sn (zaman aşımı) |
| Doğrudan sağlayıcı, aynı istem | 10 / 12 | iki `500 INTERNAL` art arda, 0,6 sn |

Kök neden: sağlayıcının ücretsiz katmanı aralıklı `500 INTERNAL` dönüyor ve hata dalgası birkaç saniye sürüyor; 0,4 sn sonraki tek yeniden deneme aynı dalgaya düşüyor. Ayrıca model bir yanıtta `{{COCUK}}` belirtecini `{{COCOK}}` olarak bozdu.

Kullanıcı kararları (2026-09-28): güvenilirlik sorusuna yanıt birebir "Yalnız güçlü yeniden deneme" (kapalı model yedeği YOK); belirteç sorusuna yanıt birebir "Yanıt reddedilsin, yeniden üretilsin (Önerilen)".

### A3.1 — `model-mantik.ts`

Silinir: `MODEL_ZAMAN_ASIMI_MS`, `YENIDEN_DENEME_BEKLEME_MS`. Eklenir:

```ts
export const EN_FAZLA_DENEME = 3;
export const DENEME_ZAMAN_ASIMI_MS = 12_000;
export const TOPLAM_SURE_SINIRI_MS = 25_000;
export const YENIDEN_DENEME_BEKLEMELERI_MS = [500, 2000] as const;
export const EN_AZ_DENEME_SURESI_MS = 1000;

export interface DenemePlani { beklemeMs: number; zamanAsimiMs: number }

export function denemePlani(denemeNo: number, gecenMs: number): DenemePlani | null;
// denemeNo 1'den başlar. denemeNo < 1 ya da > EN_FAZLA_DENEME → null.
// beklemeMs = denemeNo === 1 ? 0 : YENIDEN_DENEME_BEKLEMELERI_MS[denemeNo - 2].
// kalan = TOPLAM_SURE_SINIRI_MS - gecenMs - beklemeMs; kalan < EN_AZ_DENEME_SURESI_MS → null.
// zamanAsimiMs = Math.min(DENEME_ZAMAN_ASIMI_MS, kalan).

export function cozulmemisBelirtecVarMi(metin: string): boolean;
// /\{\{[^{}]*\}\}/ eşleşirse true
```

`yenidenDenenebilirMi`, `modelIstekGovdesi`, `modelYanitiCoz`, `VARSAYILAN_MODEL` DEĞİŞMEZ.

### A3.2 — `model.ts`

Döngü `denemePlani(denemeNo, gecenMs)` `null` dönene kadar sürer; `gecenMs` ilk denemenin başından ölçülür. Plan varsa önce `beklemeMs` beklenir, sonra `zamanAsimiMs` süreli deneme yapılır. Bir deneme şu durumlarda YENİDEN DENENİR: `fetch` istisnası (ağ hatası, zaman aşımı); `!ok` ve `yenidenDenenebilirMi(status)`; gövde JSON olarak çözülemedi; `modelYanitiCoz` 503 döndü (boş metin). Şu durumlarda HEMEN döner: `modelYanitiCoz` `ok` ya da 422; `!ok` ve durum yeniden denenebilir değil (400, 401, 403, 404, 429) → 503. Plan kalmadığında 503 `saglayici_hatasi`. Her denemenin kendi `AbortController`'ı ve `clearTimeout`'u vardır. `console.` ve `reportError(` yok.

### A3.3 — `ai-assistant/index.ts`

Yeni yardımcı, `checkAiSubscriptionGate` tanımından SONRA, "chat aksiyonu" başlığından ÖNCE:

```ts
async function belirtecliUret(
  sistemYonergesi: string,
  icerikler: ModelIcerik[],
  adlar: { cocuk?: string; veli?: string },
): Promise<ModelSonuc>;
```

Davranış: `modelCagir` → hata ise aynen döner → `belirtecCoz(text, adlar)` → `cozulmemisBelirtecVarMi` yanlışsa `{ kind: 'ok', text }`. Doğruysa BİR KEZ daha `modelCagir` + `belirtecCoz`; yine çözülmemiş belirteç varsa `{ kind: 'error', status: 503, error: 'saglayici_hatasi' }`. Üç işleyici (`handleDevelopmentReport`, `handleFinanceReminder`, `handleOfficialLetter`) `modelCagir` + `belirtecCoz` ikilisi yerine `belirtecliUret` çağırır. `handleChat` DEĞİŞMEZ (belirteç kullanmaz). Kota sayacı yeniden üretimde ikinci kez ARTMAZ. İçe aktarma: `import { modelCagir, type ModelIcerik, type ModelSonuc } from '../_shared/model.ts';` ve `import { cozulmemisBelirtecVarMi } from '../_shared/model-mantik.ts';`.

### A3.4 — Testler

`tests/functions/model-mantik.test.ts`:

| Test | İddia |
|---|---|
| sabitler | `EN_FAZLA_DENEME === 3`, `DENEME_ZAMAN_ASIMI_MS === 12000`, `TOPLAM_SURE_SINIRI_MS === 25000`, `YENIDEN_DENEME_BEKLEMELERI_MS` `[500, 2000]`, `EN_AZ_DENEME_SURESI_MS === 1000` |
| plan: ilk deneme | `denemePlani(1, 0)` → `{ beklemeMs: 0, zamanAsimiMs: 12000 }` |
| plan: ikinci | `denemePlani(2, 700)` → `{ beklemeMs: 500, zamanAsimiMs: 12000 }` |
| plan: üçüncü | `denemePlani(3, 3000)` → `{ beklemeMs: 2000, zamanAsimiMs: 12000 }` |
| plan: kısalan süre | `denemePlani(3, 20000)` → `{ beklemeMs: 2000, zamanAsimiMs: 3000 }` |
| plan: süre bitti | `denemePlani(3, 22500)` ve `denemePlani(2, 24800)` → `null` |
| plan: sınır dışı | `denemePlani(4, 0)`, `denemePlani(0, 0)` → `null` |
| belirteç | `'{{COCOK}} geldi'`, `'Sayın {{VELI}}'`, `'{{ COCUK }}'`, `'{{}}'` → `true`; `'Elif Demir geldi'`, `'{tek}'`, `''`, `'{{ yarım'` → `false` |

Silinen iki sabitin eski iddiaları yeni sabitlerin iddialarıyla DEĞİŞTİRİLİR (gevşetme değil; sabit kalktı).

`tests/ai-prompt-guard.test.ts`: K7 (yeni) — `ai-assistant/index.ts` kaynağında `belirtecliUret(` tam 4 kez (1 tanım + 3 çağrı) ve `cozulmemisBelirtecVarMi(` en az 1 kez geçer; `model.ts` kaynağında `denemePlani(` geçer. K1–K6 DEĞİŞMEZ; K2'nin `handleOfficialLetter` ve gelişim bölgesindeki `redakteEt(` iddiaları yeşil kalır.

### Kabul ölçütleri — A-3

1. `npx vitest run tests/functions/model-mantik.test.ts tests/ai-prompt-guard.test.ts tests/functions/destek-kesme-bekci.test.ts tests/ef-cors-guard.test.ts tests/sentry-ctx-guard.test.ts` → yeşil; A3.4 tablosundaki sekiz grup var.
2. `git grep -n "MODEL_ZAMAN_ASIMI_MS\|YENIDEN_DENEME_BEKLEME_MS\b" -- supabase/functions apps/web/tests` çıktısı boş.
3. `npx -y deno@2.9.6 check supabase/functions/ai-assistant/index.ts supabase/functions/_shared/model.ts` çıkış kodu 0; `npx tsc --noEmit` 0.
4. `destekKesmeKodu(` 4, `abonelikKapisiAtlanirMi(baglam)` 4, `checkAiSubscriptionGate(userClient, organizationId)` 4, `assertRate(` sayısı Koşu A-2 ile aynı.
5. Dört sistem yönergesi, `BICIM_YONERGESI`, `BELIRTEC_YONERGESI` ve üç istem kurucu DEĞİŞMEDİ.
6. `git diff --name-only` yalnız Kapsam A-3. Kırmızı-önce kanıtı raporda.

### Kapsam — A-3

`supabase/functions/_shared/model-mantik.ts`, `supabase/functions/_shared/model.ts`, `supabase/functions/ai-assistant/index.ts`, `apps/web/tests/functions/model-mantik.test.ts`, `apps/web/tests/ai-prompt-guard.test.ts`.

### Fable kapısı — A-3

Build + lint + tam vitest + `check:bundle` → kenar çalışma zamanı yeniden başlatılır → yerel kota sayacı sıfırlanır → işlev üzerinden aidat hatırlatma × 15, sohbet × 5, resmî yazı × 3, gelişim raporu × 3. Kayıt: başarı sayısı, süre aralığı, çözülmemiş belirteç sayısı (beklenen 0). Başarı oranı %90'ın altındaysa kullanıcıya bildirilir.

### Sonuç — A-3 (Fable, 2026-09-28)

Opus ilk turda kabul; vitest 462 dosya / 7.876 test; paket 243,20 KB. Canlı duman: 26 çağrıda 24 başarı (%92) — sohbet 5 / 5, resmî yazı 3 / 3, gelişim raporu 3 / 3, aidat hatırlatma 13 / 15; çözülmemiş belirteç 0, emoji 0. Üç kollu deneyde sağlayıcı `500`'leri "0 gün gecikme" girdisinde yoğunlaştı (0 gün: 37 çağrıda 6 hata; 20 gün: 27 çağrıda 0 hata); demo verisindeki gecikmiş fatura gelecek tarihlidir (kapsam dışı bulgu). Opus notu: belirteç yeniden üretimi yolunda en kötü bekleme ~50 sn (iki model çağrısı × 25 sn).

## 4. Koşu B — Bilgi tabanı

### B0 — tsconfig

`apps/web/tsconfig.json` `compilerOptions`'a `"allowImportingTsExtensions": true` eklenir. Gerekçe: Deno, dosyalar arası içe aktarmada `.ts` uzantısı ister; vitest bu dosyaları doğrudan okuyunca `tsc` TS5097 verir. `noEmit: true` zaten açık.

### B1 — Tipler

Dosya: `supabase/functions/help-center/icerik/tipler.ts`.

```ts
export const YARDIM_ROLLERI = ['owner', 'admin', 'teacher', 'accounting', 'parent'] as const;
export type YardimRol = (typeof YARDIM_ROLLERI)[number];

export interface YardimEkran {
  etiket: string; // menüdeki ad, ör. 'Öğrenciler'
  yol: string;    // uygulama içi yol, ör. '/children'
}

export interface YardimKonu {
  id: string;                       // kebab-case, tekil; rol önekli: 'yonetici-…', 'ogretmen-…', 'muhasebe-…', 'veli-…'
  roller: readonly YardimRol[];
  grup: string;                     // görünen grup başlığı
  baslik: string;
  ozet: string;                     // ≤ 160 karakter
  adimlar: readonly string[];       // 1–6 adım, her biri ≤ 200 karakter
  ekran: YardimEkran;
  etiketler: readonly string[];     // adımlarda AYNEN geçen arayüz etiketleri (düğme, sekme, alan adı)
  anahtarlar: readonly string[];    // arama sözcükleri, küçük harf
}

export interface SikSorulan {
  id: string;
  roller: readonly YardimRol[];
  soru: string;
  konuId: string;
}
```

### B2 — Katalog

Dosya: `supabase/functions/help-center/icerik/katalog.ts`.

```ts
export const TUM_KONULAR: readonly YardimKonu[];       // dört dosyanın birleşimi
export function rolKonulari(rol: YardimRol): YardimKonu[];
export function rolSss(rol: YardimRol): SikSorulan[];
export interface KonuGrubu { baslik: string; konular: YardimKonu[] }
export function rolGruplari(rol: YardimRol): KonuGrubu[];   // grup sırası dosyadaki ilk görülme sırası
export function ekranHaritasi(rol: YardimRol): YardimEkran[]; // rolün konularındaki tekil ekranlar
export function konuBul(rol: YardimRol, id: string): YardimKonu | null;
```

### B3 — İçerik yazım kuralları

1. Kaynak: her konu yazılmadan önce ilgili ekranın rota dosyası ve `messages.ts` dosyası okunur. Düğme, sekme ve alan adları `messages.ts`'teki yazımla AYNEN kullanılır ve `etiketler` alanına yazılır.
2. Kapsam: rolün menü ağacındaki her öğe ve rolün erişebildiği her ayar sayfası için en az bir konu. Yönetici grupları menü kategorileriyle aynı adı taşır. Veli grupları: "Günlük takip", "Okulla iletişim", "Ödeme ve belgeler", "Sağlık ve servis", "Hesabım".
3. `owner` ve `admin` aynı konuları paylaşır; yalnız `owner`'a açık sayfalar (abonelik planı, denetim kayıtları) `roller: ['owner']` taşır.
4. Dil: sade, jargonsuz, "siz" hitabı. İkinci tekil şahıs yok. Emir kipi: "açın", "basın", "seçin".
5. Adımda menü yolu şu kalıpla yazılır: "Menüden Öğrenciler ekranını açın."
6. Kişisel veri, örnek ad, okul adı, fiyat, tarih yazılmaz.
7. Uygulamada olmayan işlev anlatılmaz. Emin olunamayan ayrıntı yazılmaz; adım atlanır.
8. Sık sorulanlar: rol başına 4–6 soru, soru cümlesi kullanıcının ağzından ("Yoklamayı nasıl alırım?").

### B4 — Konu seçici

Dosya: `supabase/functions/help-center/konu-sec.ts`.

```ts
export function normalle(metin: string): string[];
// toLocaleLowerCase('tr') → harf ve rakam dışı karakterler boşluk → sözcüklere böl → DURAK sözcükleri at
export function kok(sozcuk: string): string;
// uzunluk ≥ 5 ise ilk 5 karakter, değilse sözcüğün kendisi
export function konuSec(soru: string, konular: readonly YardimKonu[], adet?: number): YardimKonu[];
// varsayılan adet 4
```

Puanlama: sorudaki her kök için başlıkta eşleşme +3, `anahtarlar`da +2, özet, adımlar ya da `ekran.etiket`te +1. Eşleşme, alan sözcüklerinin kökleriyle karşılaştırılır. Puanı 0 olan konu dönmez. Eşitlikte katalog sırası korunur. Durak sözcükleri: `nasıl, nedir, ne, nerede, nereden, için, bir, bu, şu, ve, ile, mi, mı, mu, mü, ben, bana, benim, yapılır, yaparım, yapabilirim, ederim, istiyorum, lazım, gerek`.

### B5 — Testler

`apps/web/tests/functions/yardim-icerik.test.ts`:

| Test | İddia |
|---|---|
| öz-test | `TUM_KONULAR.length ≥ 60`; her rol için `rolKonulari(rol).length > 0` |
| kimlik tekilliği | `id` kümesinin boyutu dizi uzunluğuna eşit; her `id` `/^(yonetici\|ogretmen\|muhasebe\|veli)-[a-z0-9-]+$/` ile eşleşir |
| yapı | `ozet.length ≤ 160`; `adimlar.length` 1–6; her adım ≤ 200; `roller` boş değil; `etiketler.length ≥ 1`; `anahtarlar.length ≥ 2` |
| hitap | hiçbir `baslik`, `ozet`, `adim` ikinci tekil şahıs taşımaz (`sayfa-aciklama-uzunlugu.test.ts`'teki iki desen) |
| etiket geçerliliği | her `etiketler` öğesi o konunun bir adımında AYNEN geçer VE `/src/**/messages.ts` ham kaynaklarının en az birinde AYNEN geçer |
| yol geçerliliği | her `ekran.yol`, şu kümenin üyesidir: dört menü ağacının tüm `to` değerleri ∪ `AYAR_ROTALARI` `rota` değerleri ∪ `{'/'}` |
| menü kapsaması | beş rolün her biri için: `navAgaciSec(rol, can)` düzleştirilir (`can`, `PERMISSIONS` tablosundan), `/help` ve `/assistant` hariç her `to` o rolün konularında `ekran.yol` olarak geçer |
| ayar kapsaması | beş rolün her biri için: `erisebilirMi` doğru dönen ve (rol `parent` ya da `accounting` ise `herkes: true` olan) her ayar sayfasının `rota`'sı o rolün konularında geçer |
| sık sorulanlar | rol başına 4–6; her `konuId` o rolün konularında bulunur |
| kör-tarama sigortası | `messages.ts` glob'u ≥ 30 dosya döner |

`apps/web/tests/functions/yardim-konu-sec.test.ts` (kendi sabit konu listesiyle, kataloğa bağımlı değil):

| Test | İddia |
|---|---|
| başlık eşleşmesi | "dekontu nasıl yüklerim" → ilk sonuç dekont konusu |
| Türkçe ek | "öğrencilerimi", "öğrenciye", "öğrenci" aynı konuyu bulur |
| büyük İ / ı | "İLAÇ" ve "ilaç" aynı sonucu verir |
| durak sözcükleri | "nasıl yapılır" tek başına boş dizi döner |
| eşleşme yok | ilgisiz soru boş dizi döner |
| adet | 10 eşleşen konuda varsayılan 4 döner; `adet = 2` iki döner |
| sıra | eşit puanda katalog sırası korunur |

### Kabul ölçütleri — B

1. `npx vitest run tests/functions/yardim-icerik.test.ts tests/functions/yardim-konu-sec.test.ts` → yeşil.
2. `npx -y deno@2.9.6 check supabase/functions/help-center/icerik/katalog.ts supabase/functions/help-center/konu-sec.ts` çıkış kodu 0.
3. `npx tsc --noEmit` 0 hata (tsconfig değişikliği başka dosyada hata üretmedi).
4. Her konu için Sonnet raporunda kaynak dosya yolu var (konu kimliği → okunan `messages.ts`).
5. `git diff --name-only` yalnız Kapsam B.
6. Kırmızı-önce kanıtı: menü kapsaması testi, bir rolün konu dosyası boşken KIRMIZI.

### Kapsam — B

`supabase/functions/help-center/icerik/`, `supabase/functions/help-center/konu-sec.ts`, `apps/web/tsconfig.json`, `apps/web/tests/functions/yardim-icerik.test.ts`, `apps/web/tests/functions/yardim-konu-sec.test.ts`.

### Yasaklar — B

`apps/web/src/**` (salt okunur), `supabase/functions/help-center/index.ts` ve `mantik.ts` (Koşu C), mevcut `messages.ts` dosyalarında değişiklik.

## 5. Koşu C — `help-center` Edge Function

### C1 — Saf modül

Dosya: `supabase/functions/help-center/mantik.ts`.

```ts
import type { YardimEkran, YardimKonu, YardimRol } from './icerik/tipler.ts';

export const GUNLUK_HAK: Record<YardimRol, number> = { owner: 20, admin: 20, teacher: 20, accounting: 20, parent: 10 };
export const DAKIKA_SINIRI = 5;
export const VARSAYILAN_PLATFORM_TAVANI = 1000;
export const EN_FAZLA_MESAJ = 6;
export const EN_FAZLA_TOPLAM_KARAKTER = 4000;
export const EN_FAZLA_SORU_KARAKTERI = 500;

export interface YardimMesaji { rol: 'kullanici' | 'yardim'; metin: string }
export interface YardimYaniti {
  ozet: string;
  adimlar: string[];
  ekran: YardimEkran | null;
  konular: { id: string; baslik: string }[];
}

export function mesajlariCoz(deger: unknown): YardimMesaji[] | null;
export function platformTavani(ham: string | undefined): number;
export function sistemYonergesi(rol: YardimRol, harita: readonly YardimEkran[], secilen: readonly YardimKonu[]): string;
export function yanitCoz(hamMetin: string, rolunKonulari: readonly YardimKonu[], secilen: readonly YardimKonu[]): YardimYaniti;
```

Kurallar:
- `mesajlariCoz`: dizi değilse, uzunluk 1–6 dışındaysa, öğe biçimi bozuksa, `metin` boşsa, toplam 4.000'i aşıyorsa, son öğe `kullanici` değilse ya da son öğe 500'ü aşıyorsa `null`.
- `platformTavani`: tam sayıya çevrilemeyen, 1'den küçük ya da 100.000'den büyük değer varsayılana düşer.
- `sistemYonergesi`: sabit Türkçe metin + rolün Türkçe adı + ekran haritası (satır başına `etiket`) + seçilen konular (`id`, başlık, özet, adımlar). Metin şu kuralları taşır: yalnız verilen konulardan yanıtla; bilmiyorsan bilmediğini söyle; okul verisine erişimin yok, kişiye özel bilgi verme, ilgili ekranı göster; kişisel veri yazılırsa işleme ve hatırlat; yanıt Türkçe, kısa, jargonsuz, "siz" hitabıyla; emoji ve kod çiti yok; adımları sen yazma, kullanıcıya uygulama gösterecek; çıktı yalnız şu JSON: `{"ozet": string, "konu": string | null}`; `konu` soruyu en iyi karşılayan TEK konunun köşeli ayraç içindeki kimliği, uygun konu yoksa `null`.
- `yanitCoz` (adımlar katalogdan — kullanıcı kararı 2026-09-28): kod çiti ayıklanır; ilk `{` ile son `}` arası `JSON.parse` edilir. `ozet` en çok 600 karakter. Konu adayı `konu` alanından, yoksa `ekran` alanından okunur (ölçümde model bu adı kullandı). Aday şu sırayla çözülür: (1) `rolunKonulari` içinde `id` tam eşleşmesi; (2) `rolunKonulari` içinde `baslik` eşleşmesi (`toLocaleLowerCase('tr')`, baş-son boşluk kırpılmış); (3) `secilen` içinde `ekran.etiket` eşleşmesi (aynı karşılaştırma), ilk eşleşen. Çözülürse `adimlar` o konunun katalog adımları (AYNEN), `ekran` o konunun `ekran` değeri. Çözülemezse `adimlar = []`, `ekran = null`. Modelin gönderdiği `adimlar` alanı HER DURUMDA yok sayılır. JSON çözülemezse `ozet = hamMetin.trim().slice(0, 1200)`, `adimlar = []`, `ekran = null`. `konular`: çözülen konu varsa ilk sırada, ardından `secilen`'in kalanı (yinelenen yok); her öğe `id` ve `baslik`.

### C2 — Deno işleyicisi

Dosya: `supabase/functions/help-center/index.ts`. İskelet `ai-assistant/index.ts` ile aynı: `corsHeaders`, `json()`, `handleRequest`, `Deno.serve(async (req) => corsUygula(await handleRequest(req), req))`, dış `catch` içinde `reportError(e, { function: 'help-center' })` ve 500 `bilinmeyen`.

Kapı sırası (her adımın kodu yorumla numaralanır):

| No | Adım | Başarısızlık |
|---|---|---|
| 1 | `OPTIONS` → `ok`; `POST` değilse | 405 `bilinmeyen` |
| 2 | Gövde JSON | 400 `gecersiz_girdi` |
| 3 | `Authorization` başlığı | 401 `yetkisiz` |
| 4 | `organization_id` UUID; `action` ∈ `konular`, `sor` | 400 `gecersiz_girdi` |
| 5 | `auth.getUser()` | 401 `yetkisiz` |
| 6 | `resolveRole`; rol `null` | 401 `yetkisiz` |
| 7 | Yalnız `sor`: `destekKesmeKodu(baglam, 'sor')` | 403 `salt_okuma` |
| 8 | `abonelikKapisiAtlanirMi(baglam)` değilse aktif ya da deneme aboneliği | 402 `abonelik_yok` |
| 9 | `konular`: `peekRate('help:{uid}', 86400)` → `{ gruplar, sss, hak }` döner | — |
| 10 | `sor`: `assertRate('help-dk:{uid}', 5, 60)` | 429 `cok_hizli` + `retryAfterSec` |
| 11 | `peekRate('help:{uid}')` ≥ günlük hak | 429 `hiz_siniri` |
| 12 | `peekRate('help:platform')` ≥ tavan | 429 `yardim_yogun` |
| 13 | `mesajlariCoz` | 400 `gecersiz_girdi` |
| 14 | Her mesaj `redakteEt`'ten geçer; son soru için `konuSec`; `sistemYonergesi`; `modelCagir` | model hatası aynen geçer |
| 15 | `yanitCoz`; `hitRate('help:{uid}')`; `hitRate('help:platform')` | — |
| 16 | 200 `{ data: { yanit, kalan } }` | — |

Mesaj eşlemesi: `kullanici` → `user`, `yardim` → `model`. `redakteEt` `../_shared/redaksiyon.ts`'ten gelir. Abonelik sorgusu `manage-media/index.ts` `hasActiveSubscription` ile aynı gövde.

`konular` yanıtı: `gruplar[].konular[]` her konu için `id`, `baslik`, `ozet`, `adimlar`, `ekran`; `sss[]` her öğe için `id`, `soru`, `konuId`. `etiketler`, `anahtarlar`, `roller` istemciye gitmez.

Platform tavanı `platformTavani(Deno.env.get('AI_YARDIM_GUNLUK_TAVAN'))` ile okunur. Kullanıcı kimliği `auth.getUser()` sonucundan alınır; gövdeden alınmaz.

### C3 — Testler

`apps/web/tests/functions/yardim-mantik.test.ts`:

| Test | İddia |
|---|---|
| mesaj: geçerli | 1 ve 6 öğeli diziler çözülür |
| mesaj: reddedilenler | dizi değil, 0 ve 7 öğe, bilinmeyen `rol`, dize olmayan `metin`, boş `metin`, toplam 4.001, son öğe `yardim`, son öğe 501 karakter → `null` |
| tavan | `undefined`, `'abc'`, `'0'`, `'-5'`, `'100001'` → 1000; `'250'` → 250 |
| hak | `GUNLUK_HAK.parent === 10`, diğer dört rol 20 |
| yönerge | rol adı, her ekran etiketi, her seçilen konunun `id`'si (köşeli ayraç içinde) metinde geçer; "JSON" ve `"konu"` geçer; konu seçilmemişse (boş dizi) metin yine üretilir |
| yanıt: kimlikle konu | `konu` bir `id` ise `adimlar` ve `ekran` katalogdaki konudan AYNEN gelir |
| yanıt: modelin adımları | model `adimlar` gönderse de yok sayılır; bozuk düğme adı ("Dekont Yüklemesine") yanıta girmez |
| yanıt: kod çitli | ```` ```json ```` çiti ayıklanır (ölçümdeki gerçek çıktı test girdisidir) |
| yanıt: çevresi metinli | JSON öncesi ve sonrası cümle yok sayılır |
| yanıt: `ekran` anahtarı | model `konu` yerine `ekran: "Ödemeler"` yazarsa seçilen konulardan ekran etiketi eşleşen bulunur |
| yanıt: başlıkla konu | `konu` bir konu başlığıysa (büyük-küçük harf farkıyla, `İ`/`ı` dahil) çözülür |
| yanıt: bozuk | düz metin `ozet` olur, `adimlar` boş, `ekran` `null` |
| yanıt: uydurma konu | katalogda olmayan değer → `adimlar` boş, `ekran` `null` |
| yanıt: başka rolün konusu | `rolunKonulari` dışında kalan kimlik çözülmez |
| yanıt: `konu: null` | `ozet` döner, `adimlar` boş, `ekran` `null` |
| yanıt: sınır | 700 karakter `ozet` 600'e iner; dize olmayan `ozet` bozuk sayılır |
| yanıt: `konular` | çözülen konu ilk sırada; yinelenen yok; bozuk yanıtta `secilen`'den dolar |

Bekçi güncellemeleri:
- `ef-cors-guard.test.ts`: `GECIS_TAMAMLANAN_EFLER`'e `'help-center'`; `toBe(24)` → `toBe(25)`; başlık yorumu ve iki `describe` adındaki 24 → 25.
- `destek-kesme-bekci.test.ts`: `BEKLENEN`'e `'help-center': { destekKesmeKodu: 1, yasakLiteral: 0 }`; `toBe(12)` → `toBe(13)`; toplam `35` → `36`; yorumdaki toplam açıklaması güncellenir.

### Kabul ölçütleri — C

1. `npx vitest run tests/functions/yardim-mantik.test.ts` → yeşil.
2. `npx vitest run tests/ef-cors-guard.test.ts tests/functions/destek-kesme-bekci.test.ts tests/sentry-ctx-guard.test.ts tests/shared/inter-font-bekcisi.test.ts tests/functions/evrak-riza-kapisi.test.ts tests/functions/manage-child-riza-kapisi.test.ts tests/firebase-guard.test.ts` → yeşil.
3. `npx -y deno@2.9.6 check supabase/functions/help-center/index.ts` çıkış kodu 0.
4. `grep -c "destekKesmeKodu(" supabase/functions/help-center/index.ts` → 1 (yorumlarda bu dize geçmez).
5. `index.ts` içinde soru metni `reportError` bağlamına ya da `console` çağrısına girmez (`git grep -n "console\." -- supabase/functions/help-center` boş).
6. `npx tsc --noEmit` 0 hata; `git diff --name-only` yalnız Kapsam C.

### Opus denetim kapısı — C (yerel duman)

Sonnet'ler bittikten sonra: yerel yığın ayakta, `docker restart supabase_edge_runtime_anaokulu`, demo hesaplarla (`demo-mudur`, `demo-ogretmen`, `demo-veli`; şifre seed başlığında) oturum alınır ve şu matris `curl` ile koşulur. Her satırın durum kodu ve gövdesi rapora girer.

| İstek | Beklenen |
|---|---|
| `Authorization` yok | 401 `yetkisiz` |
| `action: 'x'` | 400 `gecersiz_girdi` |
| başka okulun `organization_id`'si | 401 `yetkisiz` |
| `konular`, demo veli | 200; `hak.limit === 10`; gruplar veli konuları |
| `konular`, demo öğretmen | 200; `hak.limit === 20` |
| `sor`, `mesajlar: []` | 400 `gecersiz_girdi` |
| `sor`, 6 kez art arda (1 dakika içinde) | 6. istek 429 `cok_hizli` |
| `sor`, geçerli soru | anahtar varsa 200 ve `yanit.ozet` dolu; yoksa 503 `saglayici_hatasi` |
| 503 sonrası `konular` | `hak.kalan` değişmedi |

### Kapsam — C

`supabase/functions/help-center/index.ts`, `supabase/functions/help-center/mantik.ts`, `apps/web/tests/functions/yardim-mantik.test.ts`, `apps/web/tests/ef-cors-guard.test.ts`, `apps/web/tests/functions/destek-kesme-bekci.test.ts`.

### Yasaklar — C

`supabase/functions/help-center/icerik/**` ve `konu-sec.ts` (Koşu B'nin çıktısı, salt okunur), `_shared/**` (salt okunur), `supabase/config.toml`, yeni migration.

## 6. Koşu D1 — Ekran

### D1.1 — Sunucu katmanı

Dosya: `apps/web/src/features/help/api.ts`.

```ts
export interface YardimEkran { etiket: string; yol: string }
export interface YardimKonuOzeti { id: string; baslik: string; ozet: string; adimlar: string[]; ekran: YardimEkran }
export interface YardimGrubu { baslik: string; konular: YardimKonuOzeti[] }
export interface YardimSss { id: string; soru: string; konuId: string }
export interface YardimHak { limit: number; kalan: number }
export interface YardimKatalogu { gruplar: YardimGrubu[]; sss: YardimSss[]; hak: YardimHak }
export interface YardimMesaji { rol: 'kullanici' | 'yardim'; metin: string }
export interface YardimYaniti { ozet: string; adimlar: string[]; ekran: YardimEkran | null; konular: { id: string; baslik: string }[] }
export interface YardimSorSonucu { yanit: YardimYaniti; kalan: number }

export const yardimKeys: { katalog: (orgId: string) => readonly unknown[] };
export function yardimKataloguQueryOptions(orgId: string);
export async function fetchYardimKatalogu(orgId: string): Promise<YardimKatalogu>;
export async function yardimSor(orgId: string, mesajlar: YardimMesaji[]): Promise<YardimSorSonucu>;
export const GONDERILEN_MESAJ_TAVANI = 6;
```

`supabase.functions.invoke('help-center', …)` + `edgeErrorCode` (mevcut `features/assistant/api.ts` kalıbı). Sorgu anahtarı mevcut kalıbı izler (`features/fees/api.ts`).

### D1.2 — Metinler

Dosya: `apps/web/src/features/help/messages.ts`. `YARDIM_METIN` ve `mapYardimError(error)`. Onaylı taslaktaki metinler:

| Anahtar | Metin |
|---|---|
| `baslik` | Yardım Merkezi |
| `aciklama` | Uygulamada bir işi nasıl yapacağınızı sorun ya da konulara göz atın. |
| `sekme.sor` / `konular` / `taslak` | Soru sor / Konular / Yazı taslağı |
| `sekme.aria` | Yardım Merkezi bölümleri |
| `soru.etiket` | Ne yapmak istiyorsunuz? |
| `soru.ornek(soru)` | Örneğin: {soru} |
| `soru.ipucu` | Enter ile gönderin, Shift ve Enter ile yeni satıra geçin. |
| `soru.gonder` | Sor |
| `soru.hazirlaniyor` | Yanıt hazırlanıyor |
| `sss.baslik` | Sık sorulanlar |
| `yanit.varis` | Varış |
| `yanit.ekraniAc(etiket)` | {etiket} ekranını aç |
| `yanit.yapayZekaNotu` | Yapay zekâ yanıtıdır, hata içerebilir. |
| `yanit.hazirNot` | Hazır yanıt |
| `yanit.oySoru` / `evet` / `hayir` / `tesekkur` | İşinize yaradı mı? / Evet / Hayır / Teşekkürler. |
| `hak.baslik` | Bugünkü soru hakkınız |
| `hak.deger(kalan, limit)` | {kalan} / {limit} |
| `hak.aciklama` | Hak her gün yenilenir. Konuları okumak hak harcamaz. |
| `gizlilik.baslik` | Kişisel bilgi yazmayın |
| `gizlilik.metin` | Sorunuza öğrenci ya da veli adı, kimlik numarası, telefon eklemeyin. Yazdıklarınız yapay zekâ sağlayıcısına gider. Sohbet saklanmaz, sayfadan çıkınca silinir. |
| `destek.baslik` | Çözülmedi mi? |
| `destek.yonetici` | Yanıt işinizi çözmediyse platform desteğine yazın. Talebiniz ekibimize ulaşır, yanıt bildirim olarak gelir. |
| `destek.personel` | Yanıt işinizi çözmediyse okul yöneticinize başvurun. Yönetici gerekirse platform desteğine yazar. |
| `destek.veli` | Yanıt işinizi çözmediyse öğretmeninize mesaj yazın ya da okul yönetimine başvurun. |
| `destek.talepAc` / `mesajlariAc` | Destek talebi aç / Mesajlar ekranını aç |
| `konular.ara` | Konularda ara |
| `konular.bos` | Aramanıza uyan konu yok. Başka bir sözcük deneyin ya da sorunuzu Soru sor sekmesinde yazın. |
| `konular.konudaSor` | Bu konuda soru sor |
| `konular.soruKalibi(baslik)` | {baslik} hakkında: |
| `durum.hakDoldu.baslik` / `aciklama` | Bugünkü soru hakkınız doldu / Yarın yeniden sorabilirsiniz. Konular açık, dilediğiniz kadar okuyabilirsiniz. |
| `durum.yogun.baslik` / `aciklama` | Yardım şu an çok yoğun / Yarın yeniden deneyin. Konular açık, dilediğiniz kadar okuyabilirsiniz. |
| `durum.cokHizli` | Çok hızlı soru gönderdiniz. Bir dakika sonra yeniden deneyin. |
| `durum.ulasilamiyor.baslik` / `aciklama` | Yapay zekâya şu an ulaşılamıyor / Sorunuz hakkınızdan düşmedi. Birazdan yeniden deneyin ya da konulara göz atın. |
| `durum.yenidenDene` / `konulariAc` | Yeniden dene / Konulara göz at |
| `hata.baslik` / `aciklama` / `tekrarDene` | Yardım konuları yüklenemedi / Bağlantınızı kontrol edip tekrar deneyin. / Tekrar dene |
| `yetkisiz.baslik` / `aciklama` | Bu sayfayı görme yetkiniz yok / Yardım Merkezi'ni kullanmak için bir okula bağlı hesabınız olmalı. |
| `taslak.paketRozeti` | Pro pakette |
| `taslak.aciklama` | Duyuru, veli mesajı ve gözlem notu için taslak metin hazırlar. |

`mapYardimError`: önce `ortakHataMetni`, sonra kod eşlemesi (`includes`); eşleşmeyen `bilinmeyen`. Kodların hiçbiri ötekinin alt dizesi değildir.

### D1.3 — `YolTarifi` bileşeni

Dosya: `apps/web/src/components/ui/yol-tarifi.tsx`. `forwardRef`, `cn`, varyantsız.

```tsx
export interface YolTarifiProps extends Omit<React.HTMLAttributes<HTMLOListElement>, 'children'> {
  adimlar: readonly string[];
  varis?: React.ReactNode;   // varış yuvası (düğme); verilmezse son öğe çizilmez
  varisEtiketi?: string;     // varış yuvasının üstündeki küçük metin
}
```

`<ol>`; her adım `<li>`; numara rozeti `bg-path-done` + `border-natural-text-strong`; bağlantı çizgisi `bg-path-done`; varış işareti `bg-path-next`, halka `ring-path-next/40`. Numara CSS sayacıyla değil metin olarak yazılır (ekran okuyucu sırayı `<ol>`'dan alır, rozet `aria-hidden`). Animasyon yok.

### D1.3b — `AcilirSatir` bileşeni

Dosya: `apps/web/src/components/ui/acilir-satir.tsx`. Konu listesindeki hafif aç-kapa satırı. `KatlanirBolum` kart görünümlüdür ve durumunu kendi tutar; burada kırk kadar satır vardır ve açık satır adres parametresinden gelir, bu yüzden denetimli ayrı bir bileşen gerekir.

```tsx
export interface AcilirSatirProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  id: string;                          // içerik kimliği `${id}-icerik`
  baslik: string;
  acik: boolean;
  onAcikDegisti: (acik: boolean) => void;
  baslikSeviyesi?: 'h3' | 'h4';        // varsayılan 'h4'
  children: React.ReactNode;
}
```

Başlık düğmesi `aria-expanded` + `aria-controls`, en az `min-h-touch`, odak halkası kanonik dize. İçerik kapalıyken `hidden`. Alt kenarlık `border-natural-border-subtle`; gölge ve kart zemini yok.

### D1.4 — Bileşenler

| Dosya | İçerik |
|---|---|
| `features/help/components/yanit-karti.tsx` | Özet + `YolTarifi` + varış `Button asChild` `Link` + kaynak notu + oy satırı. `kaynak: 'yapay-zeka' \| 'hazir'` |
| `features/help/components/soru-sekmesi.tsx` | Soru kutusu, akış (`aria-live="polite"`), sık sorulanlar, durum kutuları. Sık sorulan tıklanınca katalogdaki konudan hazır yanıt üretir; `yardimSor` çağrılmaz |
| `features/help/components/konular-sekmesi.tsx` | Arama (`Input`), gruplar, her konu bir `AcilirSatir`; açık konu üst bileşenden gelir |
| `features/help/components/yan-sutun.tsx` | Hak kartı (`IlerlemeCubugu`), gizlilik `UyariKutusu`, destek kartı (role göre) |
| `features/help/components/taslak-sekmesi.tsx` | `routes/assistant.tsx`'in içerik bölümü (özellik kapısı, sohbet, çipler, kalan hak rozeti). `PageContainer` taşımaz. `AI_METIN` ve `features/assistant/api.ts` aynen kullanılır |

### D1.5 — Sayfa

Dosya: `apps/web/src/routes/help.tsx`.

- `PageContainer title={YARDIM_METIN.baslik} description={YARDIM_METIN.aciklama}`.
- Sekme `useSearchParams` `sekme` parametresinden; geçersiz ya da yetkisiz değer `sor`'a düşer. `taslak` sekmesi yalnız `can('assistant.use')` doğruysa listelenir.
- `SekmeCubugu` + `sekmePanelOzellikleri`.
- Katalog sorgusu `yardimKataloguQueryOptions`; `staleTime` 5 dakika.
- `konu` parametresi: o kimlikli konu Konular sekmesinde açık gelir.
- `ekran` parametresi, sırayla: (1) `ekran.yol` tam eşleşen ilk konu; (2) sorgu dizesi atılmış yolla tam eşleşen ilk konu; (3) konu yolu geçerli yolun öneki olan konular içinde en uzun yollu olan (`/` hariç; ör. `/children/123` → `/children`); (4) hiçbiri yoksa Konular sekmesi kapalı listeyle açılır. Eşleştirme saf bir fonksiyondur: `ekranaGoreKonuBul(ekran: string, gruplar: YardimGrubu[]): string | null`, `features/help/api.ts` içinde.
- Dört durum: yükleniyor (iskelet), hata (`EmptyState` + tekrar dene), yetkisiz (rol yok), içerik.
- Düzen: `grid` tek sütun; `xl` ve üstünde ana sütun + 288 px yan sütun için token'lı sınıf (`xl:grid-cols-[minmax(0,1fr)_theme(spacing.72)]` yerine `xl:grid-cols-3` + ana sütun `xl:col-span-2`).

### D1.6 — Testler

| Dosya | Kapsam |
|---|---|
| `tests/ui/yol-tarifi.test.tsx` | adım sayısı, sıra, varış yuvası var/yok, `ol` rolü |
| `tests/ui/acilir-satir.test.tsx` | kapalıyken içerik gizli; tıklama `onAcikDegisti(true)` çağırır; `aria-expanded` ve `aria-controls` doğru; başlık seviyesi |
| `tests/features/help-api.test.ts` | `invoke` gövdeleri (`konular`, `sor`), hata kodu çıkarma, `mapYardimError` tüm kodlar + bilinmeyen; `ekranaGoreKonuBul` dört basamak (tam, sorgusuz, en uzun önek, yok) |
| `tests/features/help-taslak-sekmesi.test.tsx` | `tests/routes/assistant.test.tsx`'teki TÜM iddialar, bileşen `TaslakSekmesi` üzerinden. Rota ve sayfa başlığı iddiaları `help.test.tsx`'e taşınır. Taşıma tablosu (eski test adı → yeni konum) Sonnet raporunda |
| `tests/routes/help.test.tsx` | aşağıdaki liste |

`help.test.tsx` iddiaları:
1. Başlık `h1` "Yardım Merkezi" ve açıklama görünür.
2. Yönetici: üç sekme. Öğretmen, muhasebe, veli: iki sekme, "Yazı taslağı" yok.
3. `?sekme=taslak` veli için `sor` sekmesine düşer.
4. Yükleniyor: iskelet. Katalog hatası: hata durumu, tekrar dene sorguyu yeniler.
5. Sık sorulan tıklanınca `yardimSor` ÇAĞRILMAZ; yanıt kartı "Hazır yanıt" notuyla görünür; kalan hak değişmez.
6. Soru gönderilince `yardimSor` son 6 mesajla çağrılır; yanıt kartı "Yapay zekâ yanıtıdır" notuyla görünür; kalan hak güncellenir.
7. `ekran: null` yanıtta varış düğmesi çizilmez.
8. `hiz_siniri`: kutu kilitlenir, "Konulara göz at" Konular sekmesini açar.
9. `yardim_yogun`, `cok_hizli`, `saglayici_hatasi`: her biri kendi metnini gösterir; `saglayici_hatasi`'nde "Yeniden dene" aynı soruyu yeniden gönderir.
10. `hak.kalan === 0` ile açılışta kutu kilitli.
11. Enter gönderir, Shift+Enter göndermez, gönderim sürerken ikinci Enter yok sayılır.
12. Konular: arama süzer; eşleşme yoksa boş metni; konu açılınca adımlar ve ekran bağlantısı görünür.
13. `?sekme=konular&konu=<id>` ve `?ekran=/children` ilgili konuyu açık getirir; `?ekran=/children/123` Öğrenciler konusunu açar; bilinmeyen `ekran` kapalı liste.
14. "Bu konuda soru sor" Soru sor sekmesine geçer, kutuya `{baslik} hakkında: ` yazar, göndermez.
15. Destek kartı: yönetici için bağlantı `/settings/abonelik/destek`; öğretmen için düğme yok; veli için bağlantı `/portal/parent/mesajlar`.
16. "Hayır" oyu role göre destek metnini açar; oy için ağ çağrısı yapılmaz.

`tests/features/sayfa-aciklama-uzunlugu.test.ts`'e `YARDIM_METIN.aciklama` satırı eklenir.

### Kabul ölçütleri — D1

1. `npx vitest run tests/ui/yol-tarifi.test.tsx tests/ui/acilir-satir.test.tsx tests/features/help-api.test.ts tests/features/help-taslak-sekmesi.test.tsx tests/routes/help.test.tsx tests/features/sayfa-aciklama-uzunlugu.test.ts tests/ui/showcase.test.tsx` → yeşil.
2. `npx vitest run tests/design-guard.test.ts tests/h1-parite-guard.test.ts tests/token-showcase-paritesi.test.ts tests/turkce-yerel-guard.test.ts tests/features/odak-halkasi-guard.test.ts` → yeşil.
3. `tests/routes/assistant.test.tsx` bu koşuda DEĞİŞMEZ ve yeşil kalır (silme D2'de). Taşıma tablosunda eski dosyadaki her `it` için yeni karşılık var.
4. `git grep -n "<button\|<input\|<textarea" -- apps/web/src/features/help apps/web/src/routes/help.tsx` çıktısı boş.
5. `npx tsc --noEmit` 0; `npx eslint src/features/help src/routes/help.tsx src/components/ui/yol-tarifi.tsx src/components/ui/acilir-satir.tsx` 0.
6. `git diff --name-only` yalnız Kapsam D1.

### Kapsam — D1

`apps/web/src/features/help/`, `apps/web/src/routes/help.tsx`, `apps/web/src/components/ui/yol-tarifi.tsx`, `apps/web/src/components/ui/acilir-satir.tsx`, `apps/web/src/routes/dev/showcase.tsx`, `apps/web/src/routes/dev/showcase/yol-tarifi-section.tsx`, `apps/web/src/routes/dev/showcase/acilir-satir-section.tsx`, `apps/web/tests/ui/yol-tarifi.test.tsx`, `apps/web/tests/ui/acilir-satir.test.tsx`, `apps/web/tests/features/help-api.test.ts`, `apps/web/tests/features/help-taslak-sekmesi.test.tsx`, `apps/web/tests/routes/help.test.tsx`, `apps/web/tests/features/sayfa-aciklama-uzunlugu.test.ts`.

### Yasaklar — D1

`router.tsx`, `components/layout/**`, `routes/assistant.tsx`, `features/assistant/**`, `app.css`, `supabase/**`.

## 7. Koşu D2 — Kabuk bağlantısı

### D2.1 — Rota

Dosya: `apps/web/src/routes/router.tsx`.

1. `const HelpPage = lazy(() => import('./help'));`
2. `/help`, AppShell'in doğrudan çocuğu: `/settings/hesabim` satırının hemen ardına, `RequireStaff` DIŞINA. Veli ve muhasebe ulaşır.
3. `/assistant` satırı `{ path: '/assistant', element: <Navigate to="/help?sekme=taslak" replace /> }` olur; `AssistantPage` `lazy` tanımı silinir.

### D2.2 — Menü

`components/layout/messages.ts`: `NAV_METIN.oge.asistan` silinir, `yardimMerkezi: 'Yardım Merkezi'` eklenir. `LAYOUT_METIN.yardim.dugmeAria: 'Bu ekranda yardım'` eklenir.

`components/layout/nav-items.ts`:
- `ASISTAN` silinir. `const YARDIM: NavItem = { label: NAV_METIN.oge.yardimMerkezi, to: '/help', icon: CircleHelp };` (izin alanı yok).
- `YONETICI_PORTAL_OGELERI = [GENEL_DURUM, YARDIM]`
- `OGRETMEN_PORTAL_OGELERI = [GENEL_DURUM, OGRETMEN_ODASI, YARDIM]`
- `MUHASEBE_PORTAL_OGELERI = [GENEL_DURUM, YARDIM]`
- `VELI_OGELERI` sonuna `YARDIM` (13 öğe).

### D2.3 — Üst çubuk düğmesi

Dosya: `components/layout/topbar.tsx`. `NotificationBell`'in hemen önüne:

```tsx
{location.pathname !== '/help' ? (
  <Button asChild variant="ghost" size="md" className="shrink-0" aria-label={LAYOUT_METIN.yardim.dugmeAria}>
    <Link to={`/help?sekme=konular&ekran=${encodeURIComponent(location.pathname + location.search)}`}>
      <CircleHelp aria-hidden className="size-5" />
    </Link>
  </Button>
) : null}
```

### D2.4 — Silme ve artıklar

- `git rm apps/web/src/routes/assistant.tsx apps/web/tests/routes/assistant.test.tsx` (kullanıcı onayı §0).
- `apps/web/scripts/ui-tarama.mjs`: `'/assistant'` → `'/help'`.
- `apps/web/src/features/assistant/messages.ts` ve `api.ts` bu işte DEĞİŞMEZ. Kullanılmayan `AI_METIN` anahtarı kalırsa Sonnet raporun `notlar` alanına yazar; silme ayrı onay ister.

### D2.5 — Test güncellemeleri

| Dosya | Değişiklik | Gerekçe |
|---|---|---|
| `tests/ui/sidebar.test.tsx:163-170` | "Asistan" → "Yardım Merkezi" | menü adı değişti |
| `tests/ui/sidebar.test.tsx:273-276` | veli bağlantı sayısı 12 → 13; "Asistan" yok iddiası kalır, "Yardım Merkezi" var iddiası eklenir | veli menüsüne öğe eklendi |
| `tests/ui/sidebar.test.tsx:357` | muhasebe bağlantı sayısı 7 → 8 | muhasebe menüsüne öğe eklendi |
| `tests/ui/sidebar.test.tsx` öğretmen bloğu | "Yardım Merkezi" var iddiası eklenir | öğretmen menüsüne öğe eklendi |
| `tests/features/veli-rota-senkron.test.tsx` | `GECERLI_YOLLAR` kümesine `KABUK_ROTALARI = ['/help']` eklenir; `#` yasağı aynen | veli menüsünde ilk kez portal dışı bir kabuk rotası var |
| `tests/nav-items-ozet.test.ts` | yeni `describe`: dört ağaçta da `/help` var, `izin` taşımıyor, etiket `YARDIM_METIN.baslik` ile aynı; hiçbir ağaçta `/assistant` yok | menü = H1 sözleşmesi |
| `tests/components/alt-gezinme.test.tsx`, `tests/components/komut-kutusu*.test.*`, `tests/ui/layout.test.tsx`, `tests/routes/veli-portal-layout.test.tsx` | yalnız kırmızıya dönen iddia varsa, gerekçesiyle | Sonnet önce koşar, sonucu raporlar |

Yeni: `tests/ui/topbar-yardim.test.tsx` — düğme `/children`'da görünür ve `href` `/help?sekme=konular&ekran=%2Fchildren`; `/help`'te görünmez; sorgu dizeli yolda (`/portal/teacher?sekme=ilac`) `ekran` değeri kodlanmış tam yol.

### D2.6 — e2e

Dosya: `apps/web/e2e/yardim-merkezi.spec.ts`. Seed demo hesapları (`operasyon.spec.ts:45-48` sabitleri); yazma yok, ikinci koşuda ikilenme yok. Model çağrısı YAPILMAZ.

| Test | Adımlar | Beklenen |
|---|---|---|
| kurucu: menü ve sekmeler | giriş → menüden "Yardım Merkezi" | `h1` "Yardım Merkezi"; üç sekme |
| kurucu: sık sorulan | ilk sık sorulana tıkla | yanıt kartında "Hazır yanıt"; `help-center` ağında `sor` isteği yok |
| kurucu: konu → ekran | Konular → ilk grubun ilk konusu → ekran bağlantısı | adres konunun `ekran.yol` değeri |
| kurucu: üst çubuk | `/children` → "Bu ekranda yardım" | adres `/help?sekme=konular&ekran=%2Fchildren`; bir konu açık |
| kurucu: eski adres | `/assistant` | adres `/help?sekme=taslak` |
| öğretmen | giriş → menü | bağlantı var; iki sekme |
| veli | giriş → menü | bağlantı var; iki sekme; yatay taşma yok (390×844) |

### Kabul ölçütleri — D2

1. `npx vitest run tests/ui/sidebar.test.tsx tests/ui/layout.test.tsx tests/ui/topbar-yardim.test.tsx tests/nav-items-ozet.test.ts tests/features/veli-rota-senkron.test.tsx tests/components tests/routes/veli-portal-layout.test.tsx tests/routes/help.test.tsx tests/appshell-lazy-guard.test.ts tests/functions/yardim-icerik.test.ts` → yeşil.
2. `git grep -n "'/assistant'\|NAV_METIN.oge.asistan\|ASISTAN" -- apps/web/src apps/web/scripts` çıktısında yalnız `router.tsx`'teki yönlendirme satırı var.
3. `apps/web/src/routes/assistant.tsx` ve `apps/web/tests/routes/assistant.test.tsx` yok (`git status` silme gösterir).
4. `npx tsc --noEmit` 0; `npx eslint` değişen dosyalarda 0; `git diff --name-only` yalnız Kapsam D2.
5. e2e: `yardim-merkezi.spec.ts` 7 test yeşil (Opus koşusu).

### Opus denetim kapısı — D2

4173 portundaki eski önizleme kapatılır → `cd apps/web && npm run build` → `docker restart supabase_edge_runtime_anaokulu` → `npx playwright test --config=e2e/playwright.config.ts e2e/yardim-merkezi.spec.ts` → 7 geçti → önizleme kapatılır.

### Kapsam — D2

`apps/web/src/routes/router.tsx`, `apps/web/src/routes/assistant.tsx` (silme), `apps/web/src/components/layout/nav-items.ts`, `apps/web/src/components/layout/messages.ts`, `apps/web/src/components/layout/topbar.tsx`, `apps/web/scripts/ui-tarama.mjs`, `apps/web/e2e/yardim-merkezi.spec.ts`, `apps/web/tests/routes/assistant.test.tsx` (silme), `apps/web/tests/ui/sidebar.test.tsx`, `apps/web/tests/ui/layout.test.tsx`, `apps/web/tests/ui/topbar-yardim.test.tsx`, `apps/web/tests/nav-items-ozet.test.ts`, `apps/web/tests/features/veli-rota-senkron.test.tsx`, `apps/web/tests/components/`, `apps/web/tests/routes/veli-portal-layout.test.tsx`.

### Yasaklar — D2

`features/help/**`, `routes/help.tsx` (Koşu D1'in çıktısı; hata bulunursa `engeller`'e yazılır), `features/assistant/**`, `guards.tsx`, `features/parent-portal/rotalar.ts`, `alt-gezinme.tsx`, `e2e/helpers/**`, `e2e/playwright.config.ts`.

## 8. Koşu E — Hukuki metinler

### E1 — Migration

Dosya: `supabase/migrations/20260928100000_g96_hukuki_metin_v4.sql`. Başında geri alma SQL'i yorum olarak. Bölümler:

**Bölüm 1 — `upgrade_legal_texts_v4(p_org uuid, p_created_by uuid) returns int`**, `security definer`, `set search_path = public`. Gövde `upgrade_legal_texts_v3` ile aynı yapıdadır; farklar:

| Dal | v3 | v4 |
|---|---|---|
| `kvkk_aydinlatma` etiketi | `v3.0-2026-09` | `v4.0-2026-09` |
| `kvkk_aydinlatma` koruması | aktif sürüm `null`, v1.0, v2.0 | aktif sürüm `null`, `v1.0-2026-08`, `v2.0-2026-08`, `v3.0-2026-09` |
| `kvkk_aydinlatma` metni | v3 metni | v3 metni + aşağıdaki iki değişiklik |
| `health_data` dalı | — | v3 ile BİREBİR (etiket `v3.0-2026-09`, koruma, metin) |
| `photo` dalı | — | v3 ile BİREBİR (etiket `v2.0-2026-08`, yalnız aktif sürüm `null` iken) |

Metin değişikliği 1 — "GÜNLÜK RAPOR VE GELİŞİM" bölümünün son satırı:

> Yapay zekâ ile özet: Bu notlardan, çocuğunuzun adı ve sayısal/toplu istatistikler kullanılarak (ham gözlem notu veya sağlık bilgisi OLMADAN) Google'ın Gemma yapay zekâ modeli yardımıyla bir özet üretilebilir — ayrıntı için "Aktarım ve Altyapı Sağlayıcıları" bölümüne bakınız.

Metin değişikliği 2 — "AKTARIM VE ALTYAPI SAĞLAYICILARI" bölümündeki "Google Gemini" maddesi şununla değişir:

> - Google (Gemini API üzerinden sunulan Gemma yapay zekâ modeli) — iki amaçla kullanılır: (1) personelin talebiyle taslak metin üretimi (gelişim raporu özeti, aidat hatırlatma taslağı, resmî yazı taslağı, yazı taslağı sohbeti); (2) Yardım Merkezi: okul personelinin ve velilerin, uygulamanın kullanımına ilişkin sorularının yanıtlanması. Yazılan metin bu sağlayıcıya iletilmeden önce kimlik numarası, telefon, IBAN ve e-posta gibi numaralar otomatik olarak gizlenir; ad, soyad ve serbest anlatım gizlenemez, bu nedenle bu alanlara kişisel bilgi yazılmaması istenir. Yardım Merkezi okul kayıtlarına (öğrenci, veli, sağlık ve ödeme verisi) erişmez ve yazışma saklanmaz. Sağlayıcının ücretsiz hizmet katmanında iletilen metin, sağlayıcı tarafından hizmetlerinin geliştirilmesi amacıyla kullanılabilir ve insan incelemesinden geçebilir. Bu, yurt dışına aktarım sayılabilir.

Metnin geri kalanı v3 ile karakter karakter aynıdır.

ACL: `revoke all on function public.upgrade_legal_texts_v4(uuid, uuid) from public, anon, authenticated;` + `grant execute … to service_role;`.

**Bölüm 2 — geri-dolum.** v3 migration'ının Bölüm 2'si ile aynı döngü; çağrı `upgrade_legal_texts_v4`.

**Bölüm 3 — `create_organization_with_setup(p jsonb)`.** Gövde kaynağı: `supabase/migrations/20260923110000_g78_onboarding_organization_settings.sql:126` ile onu izleyen ilk `$$;` arası. TEK fark: `perform public.upgrade_legal_texts_v3(v_org_id, v_user);` → `…_v4(…)`. ACL satırları aynı dosyanın son iki satırıyla BİREBİR.

**Bölüm 4 — `admin_create_organization(p jsonb)`.** Gövde kaynağı: `supabase/migrations/20260920100000_g70_platform_sertlestirme_crud.sql:693-797`. `create function` → `create or replace function`. TEK gövde farkı: `perform public.upgrade_legal_texts_v3(v_org_id, auth.uid());` → `…_v4(…)`. STRICT aal2 bloğu (`mfa_gerekli`) AYNEN kalır. ACL satırları aynı dosyanın `1101-1102` satırlarıyla BİREBİR.

### E2 — Seed ve mevcut pgTAP

| Dosya | Değişiklik |
|---|---|
| `supabase/seed.sql:185` | Elif'in `kvkk_aydinlatma` onayı `text_version` `'v3.0-2026-09'` → `'v4.0-2026-09'` |
| `supabase/seed.sql:635` | çağrı `upgrade_legal_texts_v3` → `upgrade_legal_texts_v4` |
| `supabase/seed.sql:160-170, 612-634` | yorumlar güncel duruma çevrilir (`kvkk_aydinlatma` v4.0, `health_data` v3.0, `photo` v2.0) |
| `supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql:181-190` | taze okul `kvkk_aydinlatma` beklentisi `v3.0-2026-09` → `v4.0-2026-09`; açıklama metni uyumlu |
| `supabase/tests/database/85_g31_hukuki_metin_v2.sql:248-257` | aynı |
| `supabase/tests/database/102_g45_hukuki_metin_v3.sql:154-159` | aynı (iddia 12). Dosyanın B, C, D, F bölümleri `upgrade_legal_texts_v3`'ü doğrudan çağırır; DEĞİŞMEZ |

`plan(N)` değerleri değişmez (iddia sayısı aynı).

### E3 — Yeni pgTAP

Dosya: `supabase/tests/database/135_g96_hukuki_metin_v4.sql`, `plan(17)`. UUID öneki dosya numarasından (`…135…`).

| No | İddia |
|---|---|
| 1–6 | fonksiyon var; `prosecdef`; `search_path=public`; `anon` ve `authenticated` çağıramaz; `service_role` çağırabilir |
| 7 | aktif sürümü `v3.0-2026-09` olan okulda çağrı sonrası `kvkk_aydinlatma` `v4.0-2026-09` satırı tam 1 |
| 8 | aynı okulda aktif `kvkk_aydinlatma` sürümü `v4.0-2026-09` (v3 satırı geçmişe damgalanmış fikstürle) |
| 9 | aynı okulda `health_data` satır sayısı çağrı öncesiyle aynı |
| 10 | ikinci çağrı 0 döner, toplam satır sayısı değişmez |
| 11 | panelden kendi metnini yayımlamış okul (`v9.9-okul`) atlanır |
| 12–14 | `create_organization_with_setup` ile kurulan taze okul: `kvkk_aydinlatma` `v4.0-2026-09`, `health_data` `v3.0-2026-09`, `photo` `v2.0-2026-08` |
| 15 | v4 metni `Gemma` ve `Yardım Merkezi` içerir, `Google Gemini (yapay zekâ asistanı)` içermez |
| 16 | `create_organization_with_setup` `prosrc`'unda `upgrade_legal_texts_v4` var, `upgrade_legal_texts_v3` yok |
| 17 | `admin_create_organization` `prosrc`'unda `upgrade_legal_texts_v4` var, `upgrade_legal_texts_v3` yok, `mfa_gerekli` var |

### E4 — Platform metinleri

`apps/web/src/features/legal/surumler.ts`: iki sürüm de `'v0.2-2026-09'`.

`apps/web/src/features/legal/metinler.ts`:

1. `platform_aydinlatma` → "İŞLENEN VERİLER" paragrafının sonuna eklenir:

> Yardım Merkezi'ne yazdığınız soru metni yalnızca yanıt üretmek için işlenir ve platformda saklanmaz.

2. `platform_aydinlatma` → "AKTARIM" paragrafının son cümlesi ("Platformun yapay zekâ destekli asistan özelliği…") şununla değişir:

> Platformun Yardım Merkezi, uygulamanın kullanımına ilişkin sorularınızı yanıtlamak için Google'ın Gemini API üzerinden sunduğu Gemma yapay zekâ modelini kullanır; yazdığınız soru metni, kimlik numarası, telefon, IBAN ve e-posta gibi numaralar otomatik olarak gizlendikten sonra bu sağlayıcıya iletilir. Sağlayıcının ücretsiz hizmet katmanında iletilen metin, sağlayıcı tarafından hizmetlerinin geliştirilmesi amacıyla kullanılabilir ve insan incelemesinden geçebilir; bu nedenle sorularınıza kişisel bilgi yazmayınız. Bu, yurt dışına aktarım sayılabilir. Okulların personeline sunduğu yazı taslağı araçları okulun kendi aydınlatma metninin konusudur.

3. `kullanim_kosullari` → "HİZMETİN TANIMI": "ile isteğe bağlı yapay zekâ destekli asistan gibi modüller" → "ile yapay zekâ destekli Yardım Merkezi ve isteğe bağlı yazı taslağı araçları gibi modüller".

Test: `apps/web/tests/routes/register.test.tsx:216` sabit dizesi `'Sürüm v0.1-2026-09'` → `HUKUKI_METIN_SURUMLERI`'nden türetilir (sürüm yükselince test eskimesin).

### Kabul ölçütleri — E

1. Gövde paritesi (Opus koşar, çıktı raporda). Her komutun çıktısı yalnız çağrı satırı çiftidir (`create_organization_with_setup` için 2 satır; `admin_create_organization` için `create function` satırı dahil 4 satır):

```bash
cd "E:/Proje/Kayıt"
Y=supabase/migrations/20260928100000_g96_hukuki_metin_v4.sql
diff <(sed -n '126,/^\$\$;/p' supabase/migrations/20260923110000_g78_onboarding_organization_settings.sql) \
     <(sed -n '/^create or replace function public.create_organization_with_setup/,/^\$\$;/p' "$Y") \
  | grep '^[<>]' | grep -v '^[<>] *--'
diff <(sed -n '693,797p' supabase/migrations/20260920100000_g70_platform_sertlestirme_crud.sql) \
     <(sed -n '/^create or replace function public.admin_create_organization/,/^\$\$;/p' "$Y") \
  | grep '^[<>]' | grep -v '^[<>] *--'
```

2. Metin paritesi: v3 ve v4 `kvkk_aydinlatma` metinleri arasındaki fark yalnız §E1'deki iki değişikliktir; `health_data` ve `photo` metinleri v3 ile aynıdır (Opus `diff` ile doğrular, çıktı raporda).
3. `npx -y supabase@2.116.0 db reset` hatasız; `npx -y supabase@2.116.0 test db` tümü yeşil. Özellikle 07, 79, 85, 95, 102, 118, 133, 135 adlarıyla raporda.
4. `npx vitest run tests/legal-sql-paritesi.test.ts tests/legal-lazy-guard.test.ts tests/features/hukuki-metin.test.tsx tests/features/legal-modal.test.tsx tests/features/legal-altbilgi.test.tsx tests/features/auth-api-legal.test.ts tests/features/invite-api.test.ts tests/routes/register.test.tsx tests/migration-not-in-guard.test.ts` → yeşil.
5. `npx tsc --noEmit` 0; `git diff --name-only` yalnız Kapsam E.

### Kapsam — E

`supabase/migrations/20260928100000_g96_hukuki_metin_v4.sql`, `supabase/tests/database/135_g96_hukuki_metin_v4.sql`, `supabase/tests/database/79_g29_varsayilan_hukuki_metinler.sql`, `supabase/tests/database/85_g31_hukuki_metin_v2.sql`, `supabase/tests/database/102_g45_hukuki_metin_v3.sql`, `supabase/seed.sql`, `apps/web/src/features/legal/surumler.ts`, `apps/web/src/features/legal/metinler.ts`, `apps/web/tests/routes/register.test.tsx`.

### Yasaklar — E

Önceki migration dosyalarında değişiklik; `upgrade_legal_texts_v3` gövdesi; v4 metninde §E1 dışı değişiklik (Sentry, Netgsm, saklama süresi dahil); `legal/README.md` (Fable); prod'a migration uygulamak.

## 9. Kapanış (Fable)

1. Kapılar: `npm run build` · `npm run lint` · tam `npx vitest run` · `npm run check:bundle` (bütçe 260 KB) · `db reset` → `test db` → tüm e2e spec'leri.
2. Görsel tur (Playwright): `/help` üç sekme × dört rol × açık + koyu × 390 / 768 / 1280 px. Eski `sb-` oturum kaydı temizlenir.
3. Canlı model dumanı: dört rolle birer soru; yanıt, varış düğmesi ve kalan hak kaydedilir.
4. Doküman: `teknik-mimari.md` (§2 yığın tablosu ve şema, §7.2 fonksiyon tablosu, §8.9 oran anahtarları, §11.1 #29 satırı ve kartı, §16, §19 karar kayıtları), `docs/route-redirects.md`, `legal/README.md`, `docs/audit/96-yardim-merkezi.md`, hafıza.
5. Push ve deploy yok; kullanıcı talebini bekler.

## 9a. Sonuç kaydı — Koşu D2, E ve plan dışı koşular (2026-09-29)

| Koşu | Kimlik | Sonuç | Commit |
|---|---|---|---|
| D2 — kabuk | `wf_be753db4-2f6` | kabul tur 0; 1 orta (iki e2e sayım iddiası kırıldı), 2 düşük | `7650bcbd` |
| E — hukuki metin | `wf_b16d9601-146` | kabul tur 0; 1 düşük | `f52e120d` |
| D2-b — e2e düzeltmeleri | `wf_36982573-98c` | kabul tur 0; 1 düşük | `ce4d53c7` |
| D2-c — üst çubuk sıkıştırma | `wf_51662a5e-6ca` | kabul tur 0; 2 düşük | `81c2d3df` |

Bu planın üç boşluğu (rapor 96 §6 dersleri 5, 6, 9):

1. §7 D2.5 tablosu bağlantı sayan vitest iddialarını saydı, aynı sayımı yapan iki e2e iddiasını saymadı (`git grep "toHaveCount(" -- apps/web/e2e` koşulmamıştı).
2. §7 D2.6 8. testi üst çubuğun tek satırda kaldığını `/help` ekranında ölçtü; yardım düğmesi o ekranda gizlidir. Çakışma, düğmenin göründüğü ekranlarda 360 px ve altında ortaya çıktı ve sayfa yatay taşmadığı için taşma iddiasına da yakalanmadı.
3. Kapanış tam e2e koşusu ayın 29'una denk geldi; `saglik-kayit.spec.ts` "bugün + 2" fikstürü sonraki aya düştü. Plan kusuru değil, mevcut testin tarih bombası; kapı kırmızı kaldığı için aynı işte düzeltildi.

Kapanış kapısı (Fable, `81c2d3df` üstünde): build / lint / tsc 0 · vitest 470 dosya / 8 060 · paket 243,26 / 260 KB · deno check 0 · `db reset` + pgTAP 140 dosya / 6 637 · e2e 45/45 (28 spec dosyası). Ayrıntı rapor 96.

## 10. Review Focus

Testlerin ölçmediği, elle bakılacak beş durum:

1. **Soru katalogda olmayan bir işi soruyor** ("öğrenciyi nasıl mezun ederim"). Beklenen: model bilmediğini söyler, uydurma adım yazmaz, `ekran` `null` gelir. Canlı dumanda denenir.
2. **Soru okul verisi istiyor** ("Elif bugün ne yedi"). Beklenen: veri verilmez, Günlük Akış ekranı gösterilir.
3. **Soruya kişisel veri yazılmış** (telefon, kimlik numarası). Beklenen: sağlayıcıya giden metinde maskeli; ekranda kullanıcının kendi yazdığı görünür. Yerel fonksiyon günlüğünden doğrulanır.
4. **Model JSON yerine düz metin ya da yarım JSON döndürüyor.** Beklenen: ekran bozulmaz, düz metin özet olarak görünür. Birim testi var; canlıda da gözlenir.
5. **Kullanıcı iki sekmede aynı anda soru gönderiyor.** Beklenen: dakikalık sınır devreye girer; günlük hak en çok bir iki soru aşılır, platform tavanı korunur.

## 11. Riskler

| Risk | Erken uyarı | Karşılık |
|---|---|---|
| Büyük Gemma modeli ücretsiz katmanda kararsız | GERÇEKLEŞTİ (Koşu A dumanı) | Varsayılan `gemma-4-26b-a4b-it`; bir kez yeniden deneme (Koşu A-2) |
| Gemma 26b taslak kalitesi Gemini'den düşük | Koşu A-2 dumanında örnek çıktılar | Biçim yönergesi; gerekirse `AI_MODEL` ile geri dönüş |
| Gemma ücretsiz dakikalık token sınırı düşük | Koşu C dumanında 503 art arda | Seçilen konu sayısı 4 → 2, platform tavanı düşürülür |
| İçerik yanlış düğme adı taşıyor | Koşu B etiket geçerliliği testi | Test kırmızı; konu düzeltilir |
| v4 migration'ı gövdeleri eksik kopyalıyor | Kabul E-1 `diff` çıktısı fazla satır | Ret; Sonnet kaynaktan yeniden kopyalar |
| Veli onayları toplu "Güncellenmeli" | Beklenen davranış | Yayın notunda okullara duyurulur |
