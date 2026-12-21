# Y7-8 — Barındırma sökümü, realtime taklidi ve bulut bekçisi

> **DURUM:** ONAYLI (kullanıcı, 2026-12-15: "Onaylıyorum, başla"); K-Y7-32, 33, 34 hepsinde (a), silme listeleri dahil.
> Koşu BİTTİ 2026-12-16: dört paket kabul edildi, kapanış kapıları geçti ("Koşu kaydı"). Yerel commit onaylandı (2026-12-16); push Y7 kapanışında.
>
> **Yürütme:** CLAUDE.md "Çalışma düzeni" — takım lideri (Fable 5.2, efor `high`) proje kodu yazmaz; her paket için
> `start_session` ile ayrı Opus 5.5 alt oturumu açılır (`initiation: "user_asked"`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`, `use_worktree` verilmez). Agent aracı ve Workflow kullanılmaz.
> Bu kart hem plan hem brief kaynağıdır: "Ortak kurallar" her brief'e birebir girer.
>
> **Aşama planı:** `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md` (Y7-8 satırı, K-Y7-10, K-Y7-11,
> K-Y7-13, silme listesi). **Devirler:** Y7-7'nin dört kalemi (silinen e2e ağacını anan yorumlar, `.gitignore`,
> `ilk-acilis.spec.ts`teki olumsuz iddia, `teknik-mimari.md` §12.1 Node satırı).

**Hedef:** Web yayınından kalan dosya, betik ve ayarlar kalkar; gömülü veritabanındaki 1 191 satırlık anlık ileti
(realtime) taklidi birkaç satıra iner; tek bir test, bulut hizmetlerinin geri gelmesini kalıcı olarak yakalar; belgeler
bugünkü ürünü anlatır. Kullanıcının gördüğü ekranlarda hiçbir değişiklik olmaz.

**Yaklaşım:** Evre A söker (P1 web ve CI, P2 masaüstü; dosyaları ayrık, aynı anda). Evre B, A kabul edilince başlar:
P3 bekçileri sökülmüş ağaca göre yazar, P4 belgeleri sonuca göre günceller.

---

## Kanıt (lider ölçümü, 2026-12-15, HEAD `e20583c5`)

| Konu | Yer | Ölçülen |
| --- | --- | --- |
| Yayın dosyaları | `apps/web/{netlify.toml,public/_headers,public/_redirects}` | Site Y0'da silindi. Masaüstü paketi ikisini zaten dışlar (`WEB_DISLANAN`), şema da sunmaz (`SUNULMAYANLAR`) |
| Paylaşım etiketleri | `apps/web/index.html` | 4 `og:*` + `twitter:card`; görsel adresi silinmiş siteyi gösterir. `og-image.png`i ayrıca iki README başlık görseli olarak kullanır |
| `check:*` çağıranları | `saas-ci.yml` (3 yer), `saas-deploy.yml` (2 yer), README'ler, CLAUDE.md | `saas-deploy.yml` GitHub'da devre dışı, Y8'de kalkar |
| CI derlemesi | `saas-ci.yml` | İki derleme adımı, 9 sahte `VITE_*` satırı; istemci Y7-7'den beri ortam değişkeni okumaz. İkinci derleme yalnız bütçe ölçmek içindir |
| Sunucu programı izni | `supabase/functions/_shared/cors.ts` | Kabul edilen kaynak hâlâ silinmiş canlı site. Masaüstü ağ geçidi bu başlığı zaten düşürüp kendisininkini yazar; `CORS_EK_ORIGIN`i masaüstü hiç vermez |
| Ürün kodundaki dış adresler (yorum dışı) | `apps/web/src`, `packages/shared/src`, `supabase/functions`, `apps/desktop/src` | `api.drand.sh`, `drand.cloudflare.com` (kura rastgeleliği; meşru), `127.0.0.1`, `www.w3.org` (SVG ad alanı; ağ adresi değil); kalkacak: canlı site ve `localhost:5173` (yalnız `cors.ts`) |
| Realtime kullanımı | ürün ve `supabase/tests` | `.channel(`, `removeChannel`, `postgres_changes` 0; pgTAP'te realtime 0; yayındaki tablo 0 |
| Realtime'a bağlı migration | `20260805103000`, `20260924100000`, Y3 sigortaları | Yayın adı ve `realtime.messages` + `realtime.topic()` oluşturma anında GEREKLİ; `realtime.send` gerekmez (işlev gövdesi çalışmadan denetlenmez) |
| Deney 1 | realtime tümüyle yok | HATA: `20260924100000` düşer ("schema "realtime" does not exist") |
| Deney 2 | üç satırlık yer tutucu (A1) | OK: 293 migration, 26,8 sn; kalan 1 tablo + 1 işlev, politika 0, `supabase_realtime_admin` bağımlılığı 0 |
| Deney 3 | bugünkü hâl | OK: 293 migration, 27,0 sn; 13 nesne + 18 işlev |
| Gizli bağ 1 | `tests/satir-atif-bekcisi.test.ts`, `tests/rol-kalinti-bekcisi.test.ts` | `apps/web/scripts` klasörünü ister (`toContain`, taban 2); klasör boşalınca kırmızı |
| Gizli bağ 2 | `tests/platform-kimlik-kalinti-bekcisi.test.ts` | `saas-ci.yml` izin girdisi en az bir eşleşme ister; `VITE_GOOGLE_GIRIS` kalkınca "bayat izin" kırmızısı |
| Gizli bağ 3 | `tests/abonelik-kalinti-bekcisi.test.ts`, `satir-atif` | Dosya sayısı tabanları (398 ve 1 249) ölçülen değere eşit; test ve betik silinince düşer |
| Gizli bağ 4 | `apps/desktop/tests/e2e/yardimci/sablon.ts` | `apps/web/dist`, `apps/web/src`ten eskiyse e2e düşer: P1 yorum düzeltirken P2 e2e koşamaz |
| Yaşayan iş | `tests/https-guard.test.ts` | Ürün kodunda düz `http://` / `ws://` adres taraması hâlâ değerli; HSTS ve CSP bölümü silinen `_headers`i okur |
| Tabanlar (Y7-7 kapanışı) | — | web vitest 395 dosya / 7 223 · masaüstü vitest 78 / 1 237 · masaüstü e2e 158 · pgTAP 116 / 4 957 · parite 0 / 0 / 0 |

---

## Kullanıcı kararları (2026-12-15: hepsinde (a))

Onay, paketlerdeki "Silinen" listelerini de kapsar.

- **K-Y7-32 — Dar bekçilerin kaderi.** Bekçi: kaldırılan bir şeyin geri gelmesini yakalayan otomatik test.
  **(a) önerilen:** üçü yeni bulut bekçisine taşınır ve silinir (`firebase-guard`, `sentry-import-bekcisi`,
  `https-guard`; aradıkları her şey yeni dosyada aranmaya devam eder), ikisi kalır (`platform-kimlik-kalinti-bekcisi`
  ve `tarayici-kipi-kalinti-bekcisi`: veritabanı testlerini ve giriş ekranı izlerini tararlar, konuları ayrı).
  Tek fark: eski iki bekçi yorum satırlarına da bakıyordu, yenisi yalnız çalışan koda bakar. (b) Hepsi ayrı kalır,
  bulut bekçisi yanlarına eklenir (aynı şeyi arayan iki yer olur).
- **K-Y7-33 — README başlık görseli.** `og-image.png` sosyal medya paylaşımı için yapılmıştı, web sitesiyle işlevi
  bitti; README onu başlıkta gösteriyor. **(a) önerilen:** görsel silinir, README başlığında uygulamanın simgesi
  (`favicon.svg`) durur. (b) Görsel `docs/` altına taşınır, README aynı görünür (görselde "PORTAL" yazar; teslimde ad
  "İLK ADIM" olacağı için yine değişecek).
- **K-Y7-34 — CI'daki derleme adımları.** K-Y7-10 yalnız silinen komutu çağıran adımın kalkmasına izin veriyordu.
  İkinci derleme yalnız silinen bütçe komutu için var, sahte `VITE_*` değerlerini de artık kod okumuyor.
  **(a) önerilen:** tek ve sade bir `npm run build` adımı kalır, sahte değerler ve ikinci derleme kalkar. (b) Yalnız üç
  `check:*` çağrısı kalkar; işe yaramayan sahte değerler Y8'e dek durur.

**Ekranda değişecekler:** yok.

---

## Lider kararları

- **G1 — Realtime taklidi.** `03b-realtime.sql` silinir; A1 yer tutucusu `01-semalar.sql`e girer. `00`, `04` ve `05`
  dosyalarından realtime satırları, `taklit-uret.ts`ten 03b üretimi ve günlük bölüm ayıklaması kalkar. Yer tutucu
  kurulumdan sonra düşürülmez: ek bir adım gerektirir, boş ve erişimsiz bir şema zarar vermez. Yeni migration YOK
  (Docker yığınında şema servise aittir). Kurulu okul yok; eski veri kökü dönüştürülmez.
- **G2 — Parite.** `nesneHaklari` sorgusundan `realtime` çıkar, gerekçesi yorumda yazılır. Aşama planı "bilinen fark
  listesi" diyordu; sorgudan çıkarmak 31 satırlık sabit fark listesinden sadedir. Öbür kümeler değişmez, fark 0 kalır.
- **G3 — Masaüstündeki yayın dosyası kuralları** (`WEB_DISLANAN`, `webDosyasiAlinirMi`, `SUNULMAYANLAR`) kalkar:
  koruduğu dosyalar artık yok. Dosyaların geri gelmediğini bulut bekçisi ölçer (A3). Yol kaçışı, aygıt adı, sondaki
  nokta / boşluk ve 8.3 kısa ad kuralları AYNEN kalır.
- **G4 — İçerik güvenlik kuralının tek kaynağı.** `kural-icerik-guvenligi.test.ts`e iddia eklenir: `apps/desktop/src`
  içinde `content-security-policy` başlığını yalnız `ana/uygulama-semasi.ts` yazar; `apps/web/index.html` ve
  `acilis.html` içinde `http-equiv` yoktur. Gerçek penceredeki ölçüm (`kabuk.spec.ts`) zaten var.
- **G5 — `cors.ts`.** Tek kabul edilen kaynak `app://ilkadim` sabitidir; izin listesi, `localhost:5173` ve
  `CORS_EK_ORIGIN` kalkar. `corsUygula(yanit, istek)` imzası değişmez (15 program çağırır). Yanıtı yeniden kurma kalıbı
  ve `Vary` kalır. `ef-cors-guard` sabitin masaüstündeki `UYGULAMA_KOKENI` ile aynı olduğunu ölçer.
- **G6 — Bütçe kapısının yerine kapı konmaz.** Dosyalar yerel diskten okunur, indirme süresi yok. Tembel yükleme
  bekçileri (`legal-lazy-guard`, `appshell-lazy-guard`) kalır; açılış süresi Y7-10'da sanal makinede ölçülür.
- **G7 — `index.html`.** Paylaşım etiketleriyle birlikte arama motoru açıklaması (`description`) da kalkar; kapı
  sayfasında da yoktur. Başlık ve ürün adı değişmez (Y10).
- **G8 — `saas-deploy.yml` değişmez.** Devre dışıdır, silinen iki komutu çağırır hâlde kalır; Y8'de dosya kalkar.
- **G9 — `app.css`teki `ilkadim.netlify.app` yorumu** renklerin kaynağını anlatan tarihçedir, kalır.
- **G10 — README.en.md.** K-Y7-13 yalnız "Status" paragrafına izin verir; buna yalnız kırılacak satırlar eklenir:
  başlık görseli, ölü canlı site bağlantısı, silinen iki komut.
- **G11 — Sayım izni.** Kabul komutlarında adı geçen test dosyalarında, yalnız bu kartın sökümünden doğan sayım / liste
  güncellemesi onaylıdır; iddia gevşetilmez, gerekçe satırı yazılır.

## Arayüzler (önceden sabit)

### A1 — `01-semalar.sql`e girecek yer tutucu (P2; yayın bloğunun hemen ardına)

```sql
-- Anlık ileti (realtime) servisi gömülüde YOKTUR. Bu küçük yer tutucu yalnız 20260924100000 migration'ının
-- `realtime.messages` üzerinde politika kurabilmesi içindir; politikayı Y3 migration'ı düşürür, tablo boş kalır.
create schema realtime;
create table realtime.messages (topic text not null, extension text not null, payload jsonb, event text, private boolean);
create function realtime.topic() returns text language sql stable as $$ select null::text $$;
```

Üç komut deney 2'de bu hâliyle ölçüldü. Şemada hiçbir role hak verilmez; uygulama rolleri tabloya ulaşamaz.

### A2 — `cors.ts` (P3)

`const UYGULAMA_KOKENI = 'app://ilkadim';` · `export function corsBasliklari(): Record<string, string>` ·
`export function corsUygula(yanit: Response, _istek: Request): Response`.

### A3 — `apps/web/tests/bulut-bekcisi.test.ts` (P3)

Ortak `kalinti-tarama.ts` yardımcısıyla; yorumlar muaf. **Kapsam:** `apps/web/src` (ts, tsx, css), `apps/web/tests`,
`apps/web/{index,acilis}.html`, `apps/web/public/*.js`, `apps/web/{package.json,vite.config.ts,eslint.config.js}`,
`packages/shared/src`, `supabase/functions`, `supabase/config.toml`, `.github/workflows`, `apps/desktop/{src,arac,tests}`,
`apps/desktop/{package.json,electron-builder.yml}`. `supabase/migrations` ve `apps/desktop/taklit` taranmaz (tarihçe ve A1).

**Desenler** (büyük / küçük harf duyarsız): `netlify` · `@sentry/`, `sentry\.io`, `SENTRY_`, `sentryVitePlugin`,
`initSentry`, `_shared/sentry`, `\breportError\(` · `netgsm`, `send-sms` · `firebase`, `firestore` · `turnstile`,
`captchaToken`, `challenges\.cloudflare` · `signInWithOAuth`, `GOOGLE_GIRIS`, `google ile giriş` · `supabase\.co\b` ·
`Strict-Transport-Security`, `\bHSTS\b` · `\bVITE_` · `\.channel\(`, `removeChannel`, `postgres_changes`.
Giriş rotası burada aranmaz: `tarayici-kipi-kalinti-bekcisi` zaten ölçer.

**İzin listesi** (6; her girdi en az bir eşleşme taşır, yoksa kırmızı): `apps/web/src/features/legal/metinler.ts`
(Y10) · `supabase/config.toml` (Y8) · `.github/workflows/saas-deploy.yml` (Y8) · `apps/web/package.json` (hata
gönderimi paketleri; Y7-9 siler ve girdiyi çıkarır) · `platform-kimlik-kalinti-bekcisi.test.ts` ve
`tarayici-kipi-kalinti-bekcisi.test.ts` (kendi desen örnekleri).

**Dış adres kuralı:** ürün kodunda (`apps/web/src`, iki HTML, `public/*.js`, `packages/shared/src`,
`supabase/functions`, `apps/desktop/src`) yorum dışı her `http(s)://` ve `ws(s)://` adresinin sunucu adı şu listede TAM
eşleşir: `api.drand.sh` ve `drand.cloudflare.com` (yalnız `https`), `127.0.0.1` (yalnız `http`), `www.w3.org` (yalnız
`/2000/svg` ve `/1999/xlink` ad alanları). Sunucu adı değişkenden kurulan adres (`https://${…}`) ihlaldir; tek istisna
`apps/desktop/src` içindeki `http://${HOST}`dir (5 yer; `HOST` = `127.0.0.1`, `surec/ortak.ts`) ve bekçi bu sabitin
değerini de ölçer.

**Dosya yokluğu:** `apps/web/{netlify.toml,public/_headers,public/_redirects}` ve `apps/web/scripts/` yoktur.

---

## Ortak kurallar (her brief'e birebir girer)

- Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın. Yalnız paketinin dosya listesine dokun;
  başka dosya gerekiyorsa ya da kart belirsizse tahmin yürütme — dur ve lidere sor.
- Depo dosyalarını yalnız Edit / Write aracıyla değiştir; scratchpad serbest. Depo dosyası için Bash heredoc ile
  taslak YAZMA, `sed -i` KULLANMA. Commit, dal değişimi, push, `npm install`, `supabase` komutları, `electron-builder`
  ve `graphify update` KOŞMA. `apps/web` içinde `npm run build` yalnız paketin açıkça izin veriyorsa koşulur. Alt ajan
  ya da yeni oturum başlatma. `.claude/` altına yazma.
- Dosya silmek yalnız paketinin "Silinen" listesindeki dosyalar için serbesttir.
- Kod sorusunda ilk `grep`'ten önce `graphify query "<soru>"` koş (depo kökünden); ham dosyayı yalnız grafiğin ya da
  kartın işaret ettiği yer için oku.
- `apps/desktop` kuralları: TypeScript, göreli ithaller `.ts` uzantısıyla; `enum`, `namespace`, kurucu parametre
  özelliği yok; yeni npm paketi yok. Electron yalnız `node arac/electron-kos.ts` ya da test yardımcısıyla ve
  `ILKADIM_VERI` (mutlak, yalnız ASCII, boş ya da o koşuya ait geçici klasör) verilerek açılır; paketlenmiş
  `IlkAdim.exe` ASLA çalıştırılmaz.
- Tam e2e, tam vitest ve `supabase test db` lidere aittir. Başka paketin süreçlerini öldürme.
- Yalnız gereken satıra dokun: komşu yorumu ya da biçimi iyileştirme. Ürün kusuru bulursan düzeltme; adımları ve
  ölçümü yazıp lidere bildir.
- Belirteç, anahtar, parola, imzalı adres ve kişisel değer günlüğe, test çıktısına ve rapora YAZILMAZ.
- Yoruma, belgeye ve test başlığına satır numarası yazılmaz; simge adı yazılır.
- Geçici dosyalar yalnız `os.tmpdir()` altındaki kendi klasöründe; `C:\ProgramData` altına hiçbir şey yazma.
  Bilgisayarın saatini ve disk şifrelemesi durumunu değiştiren komut KOŞMA. `.env` dosyasını okuma, silme.
- Başlattığın her süreci kapat; koşu sonunda `tasklist` ile sana ait `electron.exe`, `postgres.exe`, `postgrest.exe`
  kalmadığını göster. Bir test yalnız zaman aşımıyla düşerse bir kez yeniden koş ve rapora yaz.
- Satır atıf aracını depo KÖKÜNDEN koş: `node .claude/araclar/satir-atif-tara.js --ozet`, `--basliklar --ozet`,
  `--belgeler --ozet` → `"isaretsiz":0`.
- Rapor: değişen / eklenen / silinen dosyaların tam listesi · kabul tablosundaki her satır için komut + çıktı özeti ·
  karttan sapma (gerekçesiyle) · kapsam dışı bulgular.

---

# EVRE A — söküm

## P1 — Barındırma dosyaları, betikler, CI (efor `medium`)

**İş.** Yayın dosyaları, iki denetim betiği, iki `check:*` komutu ve paylaşım etiketleri kalkar (G7). `saas-ci.yml`
K-Y7-34 (a)'ya göre sadeleşir: bütçe, başlık ve ikinci derleme adımı ile `VITE_*` satırları ve onları anlatan yorumlar
kalkar; derleme adımı `- run: npm run build` olur; öbür adımlar ve sıraları değişmez. `theme-init.js` yorumundaki
gerekçe masaüstünün içerik güvenlik kuralına çevrilir (çalışan kod değişmez). ESLint'in `scripts/**/*.mjs` bloğu kalkar.
Yorumlarda silinen dosya ve testi anan satırlar düzeltilir. `apps/web` içinde `npm run build` serbesttir.

**Dosyalar**

*Silinen (6):* `apps/web/netlify.toml`, `apps/web/public/{_headers,_redirects,og-image.png}`,
`apps/web/scripts/{check-bundle-budget,check-security-headers}.mjs`.

*Değişen:* `apps/web/{index.html,package.json,eslint.config.js,vite.config.ts}` (`package.json`da yalnız iki betik;
`vite.config.ts`te yalnız `firebase-guard` anan yorum), `apps/web/public/theme-init.js`,
`.github/workflows/saas-ci.yml`, `.gitignore` (yalnız `!.env.example`).

*Değişen — yalnız yorum:* `apps/web/src/` altında `routes/router.tsx`, `features/analytics/components/grafikler.tsx`,
`features/{analytics,children,data-export,guardians,academic-year,registration-forms,help}/messages.ts`,
`features/data-export/uret.ts`, `components/layout/hizli-eylemler-katalog.ts`; `packages/shared/src/` altında
`{children-sabitler,children-import-sabitler,children-import,children,csv,komut-arama}.ts`. "Yaprak modül" kuralının
kendisi (başka paket ithal etmemek) bir gerekçeye dayanıyorsa kural kalır, yalnız silinen bekçi ve ağaç anılmaz.

**Kabul**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P1-1 | Tip, biçem, derleme | `apps/web`: `npm run typecheck && npm run lint && npm run build` | 0 hata |
| P1-2 | Derleme çıktısı temiz | `ls dist` · `grep -rlE "netlify\|og:image\|VITE_" dist` (harfe duyarlı; 2026-12-16 düzeltmesi) | `_headers`, `_redirects`, `og-image.png` yok · 0 dosya (supabase-js hata metnindeki "Netlify Edge" istisnadır) |
| P1-3 | Kalıntı yok | `git grep -nE "check:bundle\|check:headers\|check-bundle\|check-security\|e2e-import-zinciri\|e2e yaprak" -- apps/web/src apps/web/package.json apps/web/eslint.config.js apps/web/vite.config.ts packages .github/workflows/saas-ci.yml` | 0 satır |
| P1-4 | CI dosyası geçerli ve sade | scratchpad'de YAML ayrıştırma + adım listesi; `grep -cE "VITE_\|SENTRY\|netlify" .github/workflows/saas-ci.yml` | adımlar: `npm ci`, lint, typecheck, deno kurulumu, deno check, test, rapor, build, pgTAP · 0 |
| P1-5 | Davranış değişmedi | `npx vitest run tests/tokens.test.ts tests/lib/theme.test.ts tests/legal-lazy-guard.test.ts tests/appshell-lazy-guard.test.ts` | geçti |
| P1-6 | Yorum dosyalarında kod değişmedi | `node .claude/araclar/yorum-disi-fark.mjs` (kullanımı dosya başında), "yalnız yorum" listesi | yorum dışı fark 0 |

Evre B'ye dek `https-guard`, `satir-atif`, `rol-kalinti` ve `platform-kimlik` bekçilerinin kırmızı olması beklenir; P1
onlara dokunmaz, raporda sayar.

## P2 — Realtime taklidi ve masaüstü kalıntıları (efor `high`)

**İş.** G1, G2, G3, G4 ve A1. Sıra: önce testler yeni hâle getirilir ve KIRMIZI görülür (beş dosyalık liste; `01` içinde
A1; `00`, `04`, `05` içinde "realtime" 0), sonra SQL ve kod. `05-acl.sql`de realtime'ın 21 hedef satırı ve günlük bölüm
`union all` bloğu kalkar; "hedef nesne gömülü kümede yok" sigortası kalır. `taklit-uret.ts`te bölüm ayıklama kodu ve
`bolumler` parametresi kalkar, son satır `TAKLIT_URET_OK auth_storage=<n>/<n>` olur; `03-auth-storage.sql` BAYT BAYT aynı
kalmalıdır. `ilk-acilis.spec.ts`te yalnız `/auth/hukuki-onay` olumsuz iddiası kalkar. Docker'daki yığın yalnız OKUNUR
(`parite.ts`, `taklit-uret.ts --denetle`).

**Dosyalar**

*Silinen (1):* `apps/desktop/taklit/03b-realtime.sql`.

*Değişen:* `apps/desktop/taklit/{00-roller,01-semalar,04-sahiplik,05-acl}.sql`,
`apps/desktop/src/cekirdek/taklit.ts`, `apps/desktop/src/ana/kurallar/sema.ts`,
`apps/desktop/arac/{taklit-uret,parite,paket-hazirla,paket-kurallari}.ts`,
`apps/desktop/tests/{taklit,taklit-uret,goc-kurtarma,goc-tam,kural-sema,paket-kurallari,kural-icerik-guvenligi}.test.ts`,
`apps/desktop/tests/e2e/{kabuk,ilk-acilis}.spec.ts` (`kabuk`ta yalnız `ayar` ölçümü), `apps/desktop/README.md`.

**Kabul**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P2-1 | Tip, biçem | `apps/desktop`: `npm run typecheck && npm run lint` | 0 hata |
| P2-2 | Birim testler (önce kırmızı) | `npx vitest run tests/taklit.test.ts tests/taklit-uret.test.ts tests/goc-kurtarma.test.ts tests/kural-sema.test.ts tests/paket-kurallari.test.ts tests/kural-icerik-guvenligi.test.ts tests/parite*.test.ts` | geçti; kırmızı çıktının özeti raporda |
| P2-3 | Realtime izi | `git grep -niE "realtime" -- apps/desktop/taklit apps/desktop/src apps/desktop/arac` | yalnız `01-semalar.sql` (yayın + A1) ve `parite.ts`teki gerekçe yorumu |
| P2-4 | Gerçek kurulum (293 migration) | `npx vitest run tests/goc-tam.test.ts` (yeni iddia bu dosyada) | `realtime` şemasında tam 1 tablo, 1 işlev, 0 politika; `supabase_realtime_admin` rolü yok |
| P2-5 | Üretici kararlı | `node arac/taklit-uret.ts --denetle` | fark yok; `git diff --stat -- apps/desktop/taklit/03-auth-storage.sql` boş |
| P2-6 | Parite | `node arac/parite.ts` (`ILKADIM_VERI` geçici klasör) | `PARITE_OK` 0 / 0 / 0 |
| P2-7 | Gömülü pgTAP | `node arac/pgtap-kos.ts --beklenen-dosya 116 --beklenen-iddia 4957` (`ILKADIM_VERI` geçici klasör) | `PGTAP dosya=116 kirilan=0 toplam=4957` |
| P2-8 | Duman | `npm run duman` (`ILKADIM_VERI` geçici klasör) | `DUMAN_OK` |

E2e'yi P2 KOŞMAZ (gizli bağ 4); `kabuk` ve `ilk-acilis`i lider Evre A kapısında koşar.

### Evre A kapısı (lider)

Değişiklikler okunur; sahiplik `git diff --name-only` ile ölçülür; web `build`; masaüstü `npm run derle` ve
`npx playwright test tests/e2e/kabuk.spec.ts tests/e2e/ilk-acilis.spec.ts` → geçti. P1-2, P1-3, P2-3 … P2-6 yeniden ölçülür.

---

# EVRE B — bekçi ve belgeler

## P3 — Bulut bekçisi, dar bekçiler, `cors.ts` (efor `high`)

**İş.** A3'ü yaz. Önce kırmızı: bekçi `cors.ts` değişmeden koşulur ve canlı site adresini hem desenle hem dış adres
kuralıyla yakalar; sonra A2 (G5) ve yeşil. K-Y7-32 (a): üç dar bekçi ancak yeni bekçi onların HER desenini ve öz-test
örneğini taşıdıktan sonra silinir; rapor eski → yeni eşleme tablosu taşır. `satir-atif`te `apps/web/scripts` tarama ve
çözüm listesinden çıkar (lider aynı değişikliği araçta yapar), `rol-kalinti`de betik kapsamı ve öz-test satırı,
`platform-kimlik`te `saas-ci.yml` izni kalkar. Tabanlar ölçülen değere iner, gerekçe satırı yazılır.

**Dosyalar**

*Silinen (3):* `apps/web/tests/{firebase-guard,sentry-import-bekcisi,https-guard}.test.ts`.

*Yeni (1):* `apps/web/tests/bulut-bekcisi.test.ts`.

*Değişen:* `supabase/functions/_shared/cors.ts`,
`apps/web/tests/{ef-cors-guard,satir-atif-bekcisi,rol-kalinti-bekcisi,platform-kimlik-kalinti-bekcisi,abonelik-kalinti-bekcisi}.test.ts`,
`apps/web/tests/node-globals.d.ts` (yalnız kullanılmayan bildirim kalırsa).

*Değişen — yalnız yorum* (silinen bekçi ya da betik adı): `apps/web/tests/` altında
`{appshell-lazy-guard,legal-lazy-guard,dekont-bucket-guard}.test.ts`, `features/hukuki-metin.test.tsx`,
`shared/{attendance-alerts,audit-actions,inter-font-bekcisi,use-locations-mock-bekcisi}.test.ts`.

**Kabul**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P3-1 | Yeni bekçi (önce kırmızı) | `npx vitest run tests/bulut-bekcisi.test.ts` | geçti; `cors.ts` eski hâlindeyken kırmızı çıktı raporda; izin listesi tam 6 |
| P3-2 | Öz-test | aynı | her desen kendi örneğini yakalar; yaşayan komşular (`girisEntry`, `canAccessEntry`, `invite_token`, `drand.cloudflare.com`, `mapReportError(`) yakalanmaz; dış adres kuralı `https://${sunucu}`, `http://localhost.evil.example`, `http://api.drand.sh` örneklerini yakalar |
| P3-3 | Bozma sınaması | geçici olarak `apps/web/src`te bir dosyaya `https://ornek.supabase.co` ve boş `apps/web/public/_headers` eklenir | iki ayrı test kırmızı; geri alınır, `git status` temiz |
| P3-4 | Eski kapsam korunur | rapordaki eşleme tablosu | üç dosyanın bütün desenleri ve öz-test örnekleri yeni dosyada; taşınmayan yalnız HSTS / CSP iddiaları ve yorum taraması |
| P3-5 | `cors.ts` | `npx vitest run tests/ef-cors-guard.test.ts` · `supabase/functions` içinde `npx -y deno@2.9.6 check */index.ts` · `apps/desktop`: `npm run derle && npx vitest run tests/ef-kabuk.test.ts tests/gecit.test.ts tests/pdf-programlari.test.ts` | geçti · 0 hata · geçti |
| P3-6 | Bekçiler ve tip | `npm run typecheck && npm run lint && npx vitest run tests/satir-atif-bekcisi.test.ts tests/rol-kalinti-bekcisi.test.ts tests/platform-kimlik-kalinti-bekcisi.test.ts tests/abonelik-kalinti-bekcisi.test.ts tests/tarayici-kipi-kalinti-bekcisi.test.ts` | geçti; `platform-kimlik` izin 7 → 6; taban farkları tek tek gerekçeli |
| P3-7 | Web birim testlerinin tamamı (bu pakete izinli, arka planda) | `npx vitest run` | 0 kaldı; dosya 395 − 3 + 1 = 393; test sayısı farkı dosya dosya açıklanır |

## P4 — Belgeler (efor `medium`)

**İş.** Bugünkü koddan ve Y7 kartlarının "Koşu kaydı" bölümlerinden yaz; yazılan her simge, dosya ve sayı depoda
doğrulanır. Tarihli kayıt, §13, §19 ve hukuki metin değişmez. Düz Türkçe; teknik terim ilk geçişte tek cümleyle açıklanır.

- **`teknik-mimari.md`:** başlık ve §0 madde 3 (geçişin bugünkü durumu) · §8 başındaki not ve §8.2 (yerel yığın yalnız
  pgTAP, parite ve taklit üretimi içindir), §8.8 (bekçinin yeni adı) · §10.4b başına "kapı kalktı (Y7-8), bölüm
  tarihçedir" notu · §12.1 (bugünkü CI adımları, Node satırı), §12.2 ve §12.4 başına "devre dışı / kaldırıldı" notu ·
  §21.2 – §21.9 içinde yayın dosyası anan satırlar (`_headers`, `webDosyasiAlinirMi`) · yeni alt bölümler: **21.12**
  Dosya saklama (Y7-1), **21.13** Zamanlayıcı ve bekleyen imha (Y7-3), **21.14** Kura: Sahne penceresi ve tutanak (Y7-4),
  **21.15** Tanılama dosyası (Y7-5), **21.16** Barındırma sökümü, realtime yer tutucusu ve bulut bekçisi (Y7-8). Her
  alt bölüm en çok 30 satır: ne yapar, hangi dosyada, hangi kural bağlar, hangi test korur.
- **`README.md`:** başlık görseli (K-Y7-33 (a): `apps/web/public/favicon.svg`, genişlik 96), geçiş durumu kutusu, mimari
  bölümü (Netlify ve Realtime'sız; şema masaüstünü çizer), kurulum ve kalite kapıları (silinen komutlar yok), CI ve
  yayın bölümü, "Durum". "Web dönemi — Y7 / Y8'de yeniden yazılır" kutusu yalnız hâlâ eski düzeni anlatan bölümde kalır.
- **`README.en.md`:** yalnız G10 satırları ve "Status" paragrafı.
- **`docs/README.md`:** belge haritası (masaüstü README'si, Y7 kartları, `legal/`). **`docs/runbooks/restore.md`:**
  yalnız `CORS_EK_ORIGIN` satırları.

**Dosyalar.** Değişen: `teknik-mimari.md`, `README.md`, `README.en.md`, `docs/README.md`, `docs/runbooks/restore.md`.

**Kabul**

| No | Ölçüt | Komut | Beklenen |
| --- | --- | --- | --- |
| P4-1 | Satır atfı | `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` | `"isaretsiz":0` |
| P4-2 | Bağlantılar | `node .claude/araclar/baglanti-tara.js` (kullanımı dosya başında) | değişen beş dosyada yeni kırık bağlantı 0 |
| P4-3 | Kalıntı | `git grep -nE "check:bundle\|check:headers\|og-image\|ilkadimportal\.netlify" -- README.md README.en.md docs/README.md docs/runbooks` | 0 satır ya da "kaldırıldı" anlatımı |
| P4-4 | Yeni bölümler | `grep -nE "^### 21\.1[2-6]" teknik-mimari.md` + bölüm başına satır sayısı | 5 başlık, her biri ≤ 30 satır |
| P4-5 | Simge doğruluğu | 21.12 – 21.16'da geçen her dosya yolu ve simge için `git ls-files` / `git grep` | raporda tablo; bulunamayan 0 |
| P4-6 | Katalog paritesi | `apps/web`: `npx vitest run tests/shared/audit-katalog-dokuman-paritesi.test.ts` | geçti |

---

## Review Focus (gözden geçirme odağı)

1. **Kuruluma giden sessiz kırılma (P2).** Yer tutucu geliştirme kümesinde çalışıp tam kurulumda düşerse program ilk
   açılışta kurulamaz. Karşılık: P2-4, P2-7, P2-8 ve liderin tam e2e'si (kurulum sihirbazı testleri).
2. **Kör bekçi (P3).** Boş glob ya da yanlış muafiyet "temiz" der. Karşılık: kapsam tabanları, bayat izin kuralı, P3-3.
3. **Silinen bekçiyle kaybolan kapsam (P3).** Karşılık: P3-4 eşleme tablosunu lider satır satır okur.
4. **Yol kaçışı savunması (P2).** `sema.ts`ten iki ad çıkarken komşu kurallar gevşemesin. Karşılık: `kural-sema`nın öbür
   bütün olumsuz örnekleri değişmeden geçer.
5. **İlk push'ta kırmızı CI (P1).** CI yerelde koşulamaz. Karşılık: P1-4; gerçek doğrulama Y7 kapanış push'unda
   (K-Y7-10), düzeltme deneme-yanılmayla yapılmaz.

## Lider adımları

1. Onaydan sonra: DURUM satırı ve kararlar karta; `git status` yalnız belge değişikliği taşır; Docker yığınının
   çalıştığı doğrulanır (parite için).
2. Evre A: P1 ve P2 açılır, `get_session` ile model ve efor doğrulanır; kapı yukarıda.
3. Evre B: P3 ve P4 açılır. `.claude/araclar/{satir-atif-tara,yorum-kalinti-tara}.js` dizin listelerinden
   `apps/web/scripts`, `baglanti-tara.js` yorumundan `og-image.png` çıkarılır (bekçiyle aynı liste).
4. Kapanış kapıları: web `typecheck`, `lint`, tam `vitest` (393 dosya), `build` · masaüstü `typecheck`, `lint`, tam
   `vitest` (78 dosya), `e2e` (158), `duman`, `paket-hazirla` (`PAKET_OK … disBagimlilik=0`) · Docker `db reset` +
   `test db` (116 / 4 957) · parite 0 / 0 / 0 · gömülü pgTAP · satır atıf üç kip 0.
5. CLAUDE.md: geçiş takvimine Y7-8 satırı; "Ürün" maddesindeki `firebase-guard` adı → `bulut-bekcisi`; "Bağımlılık
   koşusu"ndan `check:bundle` / `check:headers`. `graphify update .`
6. Kart "Koşu kaydı", aşama planı satırı, hafıza. 5 satırlık özet ve commit onayı. Push Y7 kapanışında.

Sanal makine turu bu koşuda YOK: paketli program davranışı değişmez; tam tur Y7-10'dadır.

## Bilinçli olarak kapsam dışı

- `@sentry/*`, web `@playwright/test` ve öbür paketler → Y7-9 (bulut bekçisinin `package.json` iznini o koşu kaldırır).
- `saas-deploy.yml`, CI'nın masaüstüne taşınması, `supabase/config.toml`, Docker ve CLI pini → Y8.
- Hukuki metinlerdeki bulut hizmeti anlatımı, ürün adı, `README.en.md`in tamamı, `restore.md`in tamamı → Y10.
- `supabase/migrations` içindeki realtime satırları: geçmiş migration değişmez.
- CLAUDE.md "Hesap/altyapı durumu" bölümü → Y7 kapanışı (Y7-10).

## Koşu kaydı

**Evre A (2026-12-15).** P1 (`medium`) ve P2 (`high`) paralel koştu; model ve efor `get_session` ile doğrulandı.

- **P1:** 6 dosya silindi, 24 dosya değişti. Bir geri gönderim: `package.json`da `scripts` bloğunun kapanışı önceki satıra
  yapışmıştı, düzeldi. P1-1, P1-3 … P1-6 geçti. "Yaprak modül" kuralının cümlesi kod düzeni olarak kaldı; yalnız
  Playwright gerekçesi ve silinen bekçi anılmıyor.
- **P1-2 ölçüt hatası (liderin):** büyük / küçük harf ayırmayan arama 16 sahte eşleşme verdi (15 `__vite__mapDeps`,
  1 supabase-js hata metni "Netlify Edge"). Gerçek ölçüm: `VITE_` 0, `og:image` 0. Ölçüt
  düzeltmesini kullanıcı onayladı (2026-12-16: "Onaylıyorum"); düzeltilmiş komut 0 dosya verdi, P1 kabul edildi.
- **P2:** 1 dosya silindi, 20 dosya değişti; önce 7 test kırmızı görüldü. P2-1 … P2-8 geçti: 293 migration, realtime
  şeması 1 / 1 / 0, `TAKLIT_URET_OK auth_storage=287/14`, parite 0 / 0 / 0, gömülü pgTAP 116 / 4 957, `DUMAN_OK`.
- **Kapı (lider):** web tip, biçem, derleme 0 hata, 4 hedefli test dosyası 180 / 180 · masaüstü tip, biçem 0 hata, 8 test
  dosyası 144 / 144, üretici ve parite yeniden ölçüldü · e2e `kabuk` + `ilk-acilis` 24 / 24.

**Evre B (2026-12-16).** P3 (`high`) ve P4 (`medium`) paralel koştu; model ve efor `get_session` ile doğrulandı. Geri gönderim
yok.

- **P3:** 3 test dosyası silindi, 1 eklendi, 14 değişti (8'i yalnız yorum; yorum dışı fark 0). Önce kırmızı: eski `cors.ts`
  ile iki test düştü (desen `netlify`; dış adres: canlı site ve `http://localhost`). Bozma sınamasında üç test kırmızı
  (desen, dış adres, dosya yokluğu). Tabanlar: `satir-atif` 1 249 → 1 245, `abonelik` 398 → 396, `platform-kimlik` izni 7 → 6.
  Test sayısı 7 223 → 7 217: silinen bekçiler −23, `bulut-bekcisi` +18, `platform-kimlik` −1.
- **P3 sapmaları (lider kabul etti):** `platform-kimlik` bekçisi yeni bekçinin üç örneğini yakaladığı için örnekler parça
  birleştirmeyle yazıldı (izin girdisi eklenmedi). Sunucu adı taşımayan engelleme kalıbı (`http://*/*`) adres sayılmaz. Dış
  adres kuralı eskisinden sıkıdır: `localhost`, `kong`, `https` / `wss` bulut adresi ve IPv6 artık ihlaldir.
- **P4:** beş belge güncellendi; 21.12 – 21.16 bölümleri 30 / 26 / 26 / 25 / 28 satır. Lider, işçinin bildirdiği bayat satırları
  aynı dosyalarda tamamlattı (dosya listesi ve ölçütler değişmedi): §2 ve §20'de eski bekçi adı, §8.8, §21.6 köprü tablosu
  (21 üye, kodla fark 0), §21.7 olay tablosu (37 olay eklendi, 69 olay, kodla fark 0), README'de yardım konusu sayısı (52) ve
  halka açık kura sayfası.
- **Lider araçları:** `satir-atif-tara.js` (v8.6) ve `yorum-kalinti-tara.js` listelerinden `apps/web/scripts` çıktı.
- **Kapsam dışı bulgular (düzeltilmedi):** `apps/web/tests/kalinti-tarama.ts` başlığı "yalnız iki bekçi içe aktarır" der, bayat ·
  README KVKK tablosunun kalan web dönemi satırları ve `README.en.md`in tamamı → Y10.

**Kapanış kapıları (lider, 2026-12-16; hepsi geçti).** Web: tip ve biçem 0 hata, 393 dosya / 7 217 test, derleme · Docker
`db reset` + `test db` 116 / 4 957 · masaüstü: tip ve biçem 0 hata, 78 dosya / 1 235 test, e2e 158 / 158 (25,9 dk), `DUMAN_OK`,
`PAKET_OK dosya=1574 mb=142.5 disBagimlilik=0`, parite 0 / 0 / 0, gömülü pgTAP 116 / 4 957, `TAKLIT_URET_OK 287/14` · satır
atıf üç kip 0 · derleme çıktısında kalıntı 0 · açık kalan süreç 0. CI yerelde koşulamaz; gerçek doğrulama Y7 kapanış push'unda.
Sanal makine turu yapılmadı (Y7-10).
