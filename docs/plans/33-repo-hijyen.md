# Plan 33 — Repo Hijyeni ve Doküman Onarımı (G33)

- **Durum:** KAPANDI (2026-08-24) — P-1..P-8 tamam; kapanış raporu docs/audit/33-repo-hijyen.md
  (onay 2026-08-21; K1–K6 kararları önerilen seçeneklerle aynen onaylanmıştı: sil / taşı /
  sil+5 bağla / seed v2.0 + tüm paketler)
- **Dal:** `dev` (dal politikası — feature dalı açılmaz; her paket ayrı commit)
- **Keşif:** 2026-08-21, 7 boyut × (1 keşif + 1 şüpheci doğrulayıcı) = 14 Opus ajanı, 737 araç
  çağrısı. 117 bulgu → 109 doğrulandı, 8 çürütüldü (çürütülenler aşağıda "Yapılmayacaklar").
  Ham çıktı: oturum scratchpad'i `kesif-confirmed.txt` / `kesif-summaries.txt`.
- **Baseline (değişiklik öncesi):** typecheck 0 hata · lint 0 · vitest 4010/4010
  (tam süitte 1 test yük altında 5 sn timeout'a takıldı, izole 2/2 yeşil — P-4.10) · build ✓.
- **Yürütme modeli:** CLAUDE.md orkestrasyonu — Fable plan/rapor, Opus görev kartı + inceleme,
  Sonnet kod. En fazla 3 ajan eş zamanlı. Her paket sonunda kapılar: `typecheck + lint +
  vitest + build + check:bundle`; SQL/EF değişen paketlerde ek olarak `supabase start` +
  `supabase test db` (yerel stack ayağa kalkmıyorsa açıkça raporlanır, sessiz atlanmaz).
- **Bozulmayacaklar:** uygulanmış migration dosyaları DÜZENLENMEZ (içlerindeki ölü doküman
  atıfları bilinçli olarak kalır ve §P-3'te not edilir); davranış değişikliği yalnız
  P-4.4/P-4.6'daki (kullanıcı onaylı) küçük bağlamalarla sınırlı; `.superpowers/` dizinine
  DOKUNULMAZ; prod'a hiçbir şey uygulanmaz (yalnız `dev`'e commit).

---

## Karar özeti (kullanıcıdan istenen)

| # | Karar | Öneri |
|---|---|---|
| K1 | Git dışı disk artıkları silinsin mi? (kök `dist/` 5.6 MB, `firestore-debug.log` 0.4 MB, kök `node_modules/` **733 MB** öksüz, kök `test-results/`, `.playwright-mcp/`) | **SİL** — hiçbiri izlenmiyor, hepsi eski uygulama artığı |
| K2 | Kökteki 6 eski-uygulama dokümanı + `docs/STYLE_GUIDE.md` → `docs/arsiv/eski-uygulama/` taşınsın mı? (teknik-mimari.md §20'de "korunan" listesinde; 8 atıf aynı commit'te güncellenir) | **TAŞI** — kök temizlenir, içerik + atıflar korunur |
| K3 | `design_handoff_tema_v2/` → `docs/arsiv/design-handoff-tema-v2/` taşınsın mı? (15 atıf güncellenir; 1 migration yorumu bilinçli kalır) + `CLAUDE_CODE_PROMPT.md` silinsin mi? | **TAŞI + PROMPT'U SİL**; prototip html/js ve logo varlıkları arşivde KALIR |
| K4 | DEV-only tasarım bileşenleri (`DataTable`, `Pagination`, `ChildCard` + `@tanstack/react-table` paketi) silinsin mi? Ürün ekranı kullanmıyor, prod bundle'a girmiyor | **SİL** — ölü 360 satır + 1 prod bağımlılığı; §9.3/§9.4 envanteri güncellenir |
| K5 | 18 ölü metin anahtarı: 5'i ekrana BAĞLANSIN (kullanıcıya görünür küçük iyileştirme), 13'ü silinsin mi? | **BAĞLA 5 + SİL 13** |
| K6 | Yerel demo seed KVKK metni `v0-taslak` → G31 `upgrade_legal_texts_v2` RPC'siyle v2.0'a çekilsin mi? (yalnız yerel `db reset` etkilenir) | **EVET** |

Geri kalan paketler (P-1, P-3 kısmen, P-5'in çoğu, P-6, P-7, P-8) karar gerektirmez — doküman
düzeltmesi ve tekilleştirmedir; "planı onaylıyorum" ile birlikte yürür.

---

## Paketler (her biri = 1 commit, sıra = uygulama sırası)

### P-1 · Disk temizliği (K1) — commit YOK (git dışı)
Silinecek (hepsi `.gitignore` kapsamında, `git status` değişmez): `dist/`, `firestore-debug.log`,
`node_modules/` (kök; kökte package.json yok, 781 eski paket: firebase/express), `test-results/`
(kök), `.playwright-mcp/`. DOKUNULMAYACAK: `.superpowers/` (71 MB — 73 izlenen dosya bu ağaca
kanıt atfı yapıyor, git'te kopyası yok; **öneri:** kullanıcı repo dışına yedeklesin),
`apps/web/dist|playwright-report|test-results` (canlı e2e çıktıları), `supabase/.temp` (CLI).

### P-2 · Arşiv taşımaları (K2 + K3) — `docs: eski uygulama belgeleri ve tema v2 teslim paketi docs/arsiv altına`
- `git mv` → `docs/arsiv/eski-uygulama/`: POSITIONING.md, PRELAUNCH_AUDIT.md, PRODUCT_UX_AUDIT.md,
  ROADMAP.md, ROLE_GRANULARITY.md, SECURITY_AUDIT.md, docs/STYLE_GUIDE.md. Her birinin başına
  `> ⛔ ARŞİV — 2026-08-04'te sökülen Firestore/Express uygulamasına aittir; bugünkü SaaS için
  bağlayıcı değildir. Güncel kaynak: teknik-mimari.md` şeridi; ROADMAP.md "Durum: Aktif" → "ARŞİV".
- Atıf güncellemeleri (aynı commit): teknik-mimari.md :2731 (STYLE_GUIDE satır-no atfı),
  :4324, :4424, :4452, :4479-4481; docs/superpowers/plans/2026-07-24-devamsizlik-modulu.md:1290;
  2026-07-25-acil-durum-kisileri.md:370. Altı belge birbirine göreli atıf verdiğinden birlikte
  taşınır (bağlar bozulmaz).
- `git mv design_handoff_tema_v2/ docs/arsiv/design-handoff-tema-v2/`; `CLAUDE_CODE_PROMPT.md`
  silinir (tek kullanımlık istem). 15 atıf güncellenir: `apps/web/src/styles/app.css` (5 yorum
  satırı: 7, 365, 439, 447, 486), teknik-mimari.md :2723, :2734, docs/plans/30-tema-v2.md,
  docs/audit/30-tema-v2.md vb. `supabase/migrations/20260825110000_g30_gelir_sema.sql:3`
  atfı uygulanmış migration olduğu için DEĞİŞTİRİLMEZ (arşiv README'sine not düşülür).
- `docs/audit/.gitkeep` silinir (dizin dolu). `docs/README.md` (dizin haritası) ve
  `docs/superpowers/README.md` (Aşama 0-16 arşiv başlığı) eklenir.

### P-3 · Yaşayan doküman onarımı — `docs: yaşayan dokümanlar kodla hizalandı (teknik-mimari §0/§6.4/§7/§8.3/§9.3/§10/§11.1/§12/§14, CLAUDE.md, README, runbook, emails, legal)`
teknik-mimari.md: §12 git akışı → dal politikası (feature dalı yok, dev→main PR); §0 CLAUDE.md
eşlemesi; §6.4 yol `packages/shared/src/features.ts`; eksik `## 7. Veri Modeli` üst başlığı;
§7/§7.4/§19 G30 Faz 5 (4 tablo, 2 EF, RPC'ler) + G27 + G31 kayıtları; §8.3 Turnstile gerçek
kapsamı; §9.3 FileTrigger/UnauthorizedState/RadioGroup + SekmeCubugu gerçeği (ChildCard K4'e
göre düşer); §10 ağaç (eski `src/, server.ts` satırı çıkar; emails/, legal/, arşiv girer);
§11.1 eksik 11 rota + veli alt-rotaları; §12.1 timeout 30 dk + "kökte package.json yok";
§12.4 kök netlify.toml cümlesi + apps/web/netlify.toml notu; §14.1 revizyon notu; §1'e Durum
sütunu + §14 altına "MVP sonrası G serisi (G11-G33)" özet tablosu; :1272 seed sürüm yorumu.
CLAUDE.md: Actions kotası "her ayın 1'i"; Domain+Resend "canlı sonrası açık 🔒"; Ürün başlığı
tarih; migration damga kuralı ("yeni damga dizindeki en büyüğünden BÜYÜK olmalı — bugün
20260826100000'den sonra"). README.md: başlık "İLK ADIM PORTAL — Okul Yönetim Sistemi"; Yapı
tablosuna docs/audit, plans, gorev-kartlari, runbooks, arsiv, .github. docs/runbooks/restore.md:
EF secret listesi 3→12 (her biri "yoksa ne bozulur" notuyla), VITE env 2→5, PITR atfı
checklist'e 7. madde olarak eklenir, marka ×2. docs/route-redirects.md: `/settings/locations`
dalı + `ESKI_CIPA_HARITASI`. emails/*.html: marka 12 satır → İLK ADIM PORTAL, sürüm etiketi
v2.0-2026-08 + README sürüm geçmişi ve yanlış iki iddia. legal/kvkk-basvuru.md: 3 ölü atıf →
`legal_texts` v2.0; legal/incident.md: marka ×4 (:81 bildirim konusu dahil). Workflow
yorumları: saas-deploy/saas-e2e "kök package.json dondurulmuş" → "kökte yok"; saas-ci sayımlar
(142 migration / 85 pgTAP / 4010 test, ölçüm tarihi). `apps/web/netlify.toml`: "BU BLOK PROD'DA
UYGULANMAZ, tek kaynak public/_redirects" yorumu (dosya kalır — `netlify dev` için).
docs/superpowers/checklists/2026-07-27-asama0-kullanici-adimlari.md: madde bazlı durum (1,2,4,6
✓; 3 ✓ + ilgili 🔒 açık; **5 GEÇERSİZ** — dal politikası) + "AÇIK KALEMLER" bölümü.

### P-4 · apps/web + packages/shared ölü kod (K4 + K5) — `refactor(web): ölü bileşen/export/metin temizliği + eksik boyut ve şema kapıları`
1. K4: `ui/data-table.tsx`, `ui/pagination.tsx`, `ui/child-card.tsx` + testleri
   (`tests/ui/data-table.test.tsx`, group3a Pagination blokları, domain ChildCard bloğu) +
   showcase bölümleri; `npm uninstall @tanstack/react-table`; teknik-mimari §9.3/§9.4.
2. `npm uninstall -D js-yaml` (hiç kullanılmıyor).
3. Ölü export'lar: `signReceiptViewVeli` (parent-portal/api.ts:610-616), `DropdownMenuGroup`
   (dropdown-menu.tsx:13), `SheetClose` (sheet.tsx:15).
4. Eksik istemci boyut kontrolü: `requestAbsenceDocumentUpload` ve `requestDocumentUpload`
   başına `file.size > *_MAX_BYTES → 'gecersiz_girdi'` (drivers/api.ts:427 kalıbı) + test.
5. K5 BAĞLA (5): `dekont.beyanIpucu` → dekont-yukle.tsx beyan alanı yardım metni;
   `meb.hepsiAktarildi` → meb-paneli.tsx boş-durum; `compose.noDataWarning` → gelisim-sekmesi
   veri yokken uyarı; `form.kendiKaydiEtiketi` → izin-formu.tsx:161-170'teki SABİT metin
   yerine (hardcoded-string ihlali kapanır); `sablon.yerTutucuIpucu` → sablon-kutuphanesi.
   Her biri için route testi.
6. K5 SİL (13): children ×3 (enAzBirYasalTemsilci, mukerrerTelefon, mukerrerVeli + gerekçe
   yorumu), bulletins ×3, lottery ×2, reports ×2, fees `faturalar.filtre.ayTumu`, health
   `yazdirRapor.pencereBasligi`, staff `davetler.yeniDavet`.
7. `packages/shared/src/medication.ts`: `ilacKaydiSchema` ilac-sekmesi.tsx formuna zodResolver
   olarak bağlanır (silinmez — migration yorumları ona atıf yapıyor); başlıktaki yanlış cümle
   düzeltilir.
8. `packages/shared/src/mask.ts`: `maskeleIBAN/maskeleAdres` KALIR, başlığa "bugün tüketicisi
   yok — G26 KVKK altyapısı, ileriye dönük" notu.
9. `packages/shared/eslint.config.js` (apps/web config'ini yeniden dışa verir) + lint script'i
   shared'ı da tarar — 42 dosya ilk kez lint kapsamına girer (çıkan uyarılar düzeltilir).
10. `tests/routes/children-form.test.tsx:564` testine `{ timeout: 15_000 }` (yük altında
    kırılganlık; kod hatası değil).

### P-5 · supabase tekilleştirme + seed (K6) — `refactor(supabase): Inter font tek kaynağa, seed v2.0 hukuki metin, config/gitignore notları`
- `inter-base64.ts` (550 KB ×2) ve `Inter-OFL.txt` (×2) → `functions/_shared/`; iki index.ts
  import'u `../_shared/...`; `lottery-report/Inter-Regular.ttf` (412 KB, base64'ten bayt-bayt
  yeniden üretilebilir — doğrulandı) silinir; index.ts:64-65 yorumu güncellenir. Kapı: `deno
  check` / `supabase functions serve` dumanı (lottery-report + manage-attendance-alerts).
- seed.sql: :600-833 gömülü v0-taslak bloğu → `select public.upgrade_legal_texts_v2(<demo org>,
  <aktör>)`; consents `text_version 'v1.0-2026-09'` (×3) → `'v2.0-2026-08'`; :604-609 ölü
  atıflar (acik-riza.md, ACTIVE_TEXT_VERSION) temizlenir. pgTAP 22_consents/18_kura_islem
  beklentileri kontrol edilir (seed org'una bağlı değiller — doğrulandı). Kapı: `supabase db
  reset` + `supabase test db`.
- config.toml: e-posta şablon yollarının depo köküne göreli olduğu uyarısı (iki denetimde
  `supabase start` bu yüzden patlamıştı). Kök .gitignore:19-20 tekrar satırları kaldırılır
  (supabase/.gitignore kapsıyor — `git check-ignore` ile teyit).

### P-6 · Tarihsel doküman şerhleri — `docs: kapanmış iş kayıtlarına durum şerhleri (G09/G25/G26/G27/G29/G30 + indeks)`
Şerh = başlığın altına tek `> **KAPANIŞ/REVİZYON ŞERHİ <tarih>:**` bloğu; gövde DEĞİŞMEZ.
- **docs/audit/27-guvenlik-kritik.md** (YÜKSEK — "canlıda açık" KRİTİK delik 2026-08-18'de
  prod'da kapandı); 09-guvenlik-denetimi.md; 08-kvkk-envanteri.md (bayatlık şerhi + 46 ölü
  migration adı → yeni damgalar: 20260804220414→20260805102000, 20260805060341→20260805103000,
  20260805061642→20260805104000, 20260804194630→20260805101000); 25-iki-asamali-dogrulama
  (audit + plan, G32 şerhi); 26-maskeleme tarih 08-18→08-17.
- docs/plans/30-tema-v2.md ve 29-toplu-entegrasyon-push.md durum satırları (KAPANDI + PR
  zinciri); docs/audit/30-tema-v2.md "GÜNCELLEME: PR #103/#105, canlıda"; 30-merge-gunu-duman
  ile çelişki giderilir; planlar 15/18/19/29'a "TARİHSEL — `git checkout -b` adımları dal
  politikasıyla yürürlükten kalktı" şerhi; 00-INDEX.md durum bloğu (G00-G28 kapandı, 9 karar
  verildi, test altyapısı var); G00-calisma-kurallari.md:41 dal kuralı CLAUDE.md'ye hizalanır;
  muhasebe serisi plan/spec (4 dosya) "(G03/G04 kart numaralarıyla İLGİSİZ)" notu.
- `.superpowers/` atıfları (docs'ta 29, 18 dosya): yanına `(yerel SDD defteri — repoya dahil
  değildir)` ibaresi; üç raporda (26-erisim-logu/-haklar/-saklama) "TEK gereksinim kaynağı"
  → "oturum artefaktı; izlenen kaynak: docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md".
- `git mv docs/audit/30-kvkk-metin-hammadde.md → 31-kvkk-metin-hammadde.md` + H1 (G31);
  hafıza dosyası güncellenir. 30-merge-gunu-duman.md adı KALIR (H1'e "(G30 kodu, G31
  turunda)" notu).

### P-7 · Eksik kapanış raporları — `docs(audit): G29 ve G32 kapanış raporları`
- `docs/audit/29-toplu-entegrasyon-push.md` (planın Faz 7'sinin istediği rapor; PR #97→#99,
  squash-sonrası-çakışma dersi) ve `docs/audit/32-mfa-istege-bagli.md` (G32 docs'ta hiç yok:
  silinen kapılar, migration SIFIR, düşen 20 test). G13 marka raporu isteğe bağlı — bu turda
  yazılmaz (kart + 3 commit yeterli kayıt).

### P-8 · Kapanış — `docs(audit): 33-repo-hijyen kapanış raporu`
Opus nihai inceleme (0 KRİTİK / 0 ÖNEMLİ hedefi) → `docs/audit/33-repo-hijyen.md` → bu planın
Durum satırı KAPANDI → hafıza. Push `dev`'e yalnız kullanıcı "push et" derse.

---

## Yapılmayacaklar (çürütülen/ertelenen bulgular — gerekçeleriyle)
- `.superpowers/` silme/taşıma — 73 izlenen dosya + teknik-mimari.md 7 yerde kanıt atfı;
  git'te kopyası yok. Yalnız repo dışına YEDEK önerilir (kullanıcı adımı).
- `supabase/tests/veli_portali.sql` taşıma — sayımlar onu zaten içeriyor; 08-kvkk-envanteri
  satır-numarasıyla atıf yapıyor; getiri kozmetik.
- `docs/plans/G14-rol-bazli-giris-plan.md` yeniden adlandırma — kapanış raporu bağı kırılır.
- `supabase/functions/.env.example` — 14 env anahtarı, sözleşme zaten izlenen spec'te; kısmi
  örnek dosya yeni bir "yarım doğru kaynak" üretir.
- Prototip `Anaokulu Uygulama v2.dc.html` + `support.js` silme — TOKENS.css/app.css köken
  atfı; arşivde kalır (pack boyutunu zaten değiştirmez).
- design_handoff `assets/logo` silme — kullanıcının marka varlığı olabilir; arşivde kalır.
- `git checkout -b` komut satırlarını planlardan silme — tarihsel kayıt; şerh yeter.
- 337 boş onay kutusunu geriye dönük işaretleme — kör düzenleme; durum satırı yeter.

## Kapsam dışı bulgular (bilgi)
- Uygulanmış migration/pgTAP/EF dosyalarında `.superpowers/` ve `design_handoff` atıfları (49
  adet) — düzenlenmez; arşiv README'sinde "eski yol → yeni yol" eşleme tablosu verilir.
- Migration damgaları takvimin ~5 gün önünde (son: 20260826100000) — kural CLAUDE.md'ye
  giriyor (P-3); dosyalar yeniden adlandırılmaz.
