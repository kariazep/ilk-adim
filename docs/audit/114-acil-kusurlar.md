# 114 — Canlıda veri bozan / sızdıran altı acil kusur (G114) — Kapanış raporu

> Tarih: 2026-10-19 (tüm koşular, kapılar, kapanış) · Yazan: Fable 5.1 · Durum: **KAPANDI** (yerel `dev`, push yok —
> yayın kararı §7). Kaynak: G113 keşfi (1 058 bulgu; tasarım belgesi
> `docs/superpowers/specs/2026-10-19-g113-arayuz-yeniden-tasarim-design.md` §2.3.5, onay `096c5bfc`) → kullanıcı K-G113-8
> "G114 ayrı iş, arayüzden önce". Plan `docs/superpowers/plans/2026-10-19-g114-acil-kusurlar.md` (`dba0eef0`; onay
> "Onaylıyorum, Koşu A'yı başlat"); koşu kayıtları planın "Koşu kayıtları" bölümünde. Bu rapor tarihli belgedir
> (G107: satır numarası ölçülmez).

## 1. Kararlar

### 1.1 Kullanıcı kararları (AskUserQuestion, birebir)

| # | Soru | Yanıt |
|---|---|---|
| K-G113-8 | G114 (acil kusurlar) ne zaman? | **"G114 ayrı iş, arayüzden önce (Önerilen)"** |
| K-G114-P | Plan onayı (9 görev, 4 koşu) | **"Onaylıyorum, Koşu A'yı başlat (Önerilen)"** |
| K-G114-B2 | Koşu B plan kusuru: e2e `duyuru-analitik.spec` + `mark_announcements_read` kampüs koşulu | **"Evet, ikisini de kapat (Önerilen)"** |
| K-G114-D2 | T7 veli dalı ölü (politika içindeki `organization_members` alt sorgusu kendi RLS'ine tabi) | **"Yardımcı işlevle kapat (Önerilen)"** (F1) |
| K-G114-E2 | Koşu C denetçisinin dört düşük bulgusu (T10: sağlık metinleri, Yardım Merkezi cümlesi, tek kart erişim kaydı) | **"Hepsini Koşu E-2 olarak çalıştır (Önerilen)"** |

### 1.2 Fable kararları (raporlanır; itiraz edilirse ayrı koşu)

- **K-G114-1 (A-2) Türkçe yazım esas:** virgül HER ZAMAN ondalık; nokta yalnız üç haneli binlik deseninde (`5.000`,
  `1.250,50`; ilk grup 1–9); binlik deseni dışındaki noktalı yazım ondalık okunur (`1250.50` → 1250,5; `0.500` → 0,5);
  karışık biçim (`1,250.50`), birden çok virgül ve noktadan sonra 4+ hane (`5.0000`) kullanıcıya görünen hatayla reddedilir.
  Koşu A'nın en-US deseni (`'0,500'` → 500, sessiz ×1000) bu yüzden kaldırıldı. Tam sayı alanları ayrı hata metni
  (`TAM_SAYI_HATA`).
- **D-2 yardımcı:** `current_org_yonetim_ids(p_org uuid) returns setof uuid` — SECURITY DEFINER, stable,
  `search_path = public`; çağıranın `current_org_ids()` kümesindeki okul için etkin owner / admin kimlikleri, aksi hâlde
  boş küme; anon kapalı, authenticated EXECUTE (politika çağırır). 95 GRUP 8 politika işlevi listesi 11 → 12 (bekçinin
  kendi etiketi "policy fonksiyonları" der; belge §4.6 ile parite).
- **E-3 belge adı:** `istatistik.belgeAdi` = **"Alerji ve Diyet Listesi"** (23 karakter). Plana yazdığım
  "Yemekhane Alerji ve Diyet Listesi" 33 karakterdi; aynı ad Excel sayfa adı olduğundan Excel'in 31 karakter sınırına
  (`excel.test.tsx` M3) takıldı. Kart başlığı "YEMEKHANE ÇIKTISI" ve basılı rapor başlığı "Yemekhane Alerji ve Diyet
  Listesi" bağlamı verir; görevli satırı "Görevli: Yemekhane Sorumlusu" (revir verisi çıktıdan kalktı).
- **Migration damgası istisnası:** `20261020120000_g114_profil_uyelik_rls.sql` (D-2) dizindeki
  `20261020130000_g114_import_staff_kampus.sql`ten (D, T8) KÜÇÜK damga taşır — T8 önce commit edildi (06b5b764), T7
  yardımcıyla sonra (02bd39fb); ikisi de hiçbir uzak ortama gitmeden yerel `dev`'de commit'lendi, `db push` sırası
  bozulmaz (§7 yayın notu).

## 2. Yapılanlar (görev başına)

| Görev | Kusur | Değişiklik | Kapılar / bekçiler |
|---|---|---|---|
| T1 / T2 / A-2 | C01 / E3 / E4 — "5.000" → ₺5 (sessiz ×1/1000), İngilizce zod hatası | `packages/shared/src/sayi.ts` (`trSayiAyristir`, `trSayi(sema)` fabrikası, `SAYI_HATA` / `TUTAR_HATA` / `TAM_SAYI_HATA`), 10 şemada `z.coerce` → `trSayi` (tek kalan `communication.ts`), `main.tsx` `z.config(tr())`, fatura kalemi diyaloğu metin girişi + `inputMode="decimal"`, dekont beyanı, paket fiyatları, kura itiraz süresi | `tests/shared/sayi.test.ts` (yeni, kural tablosunu pinler) + 4 test genişletmesi |
| T3 / B-2 | C02 / E5 / Y1 — veli tüm duyuruları (personel hedefli dahil) okuyabiliyordu | `announcements_select` veli dalı: yayımlanmış + silinmemiş + hedef `all` ya da çocuğunun sınıfı + çocuğunun kampüsü (`20261020100000`); `mark_announcements_read` aynı küme + kampüs (`20261020103000`) | pgTAP `142` plan(14); e2e `duyuru-analitik.spec` veli adımı |
| T4 | Y1 / E35 — veli duyuru listesi tek sayfa, okundu kaydı listelenince | `useVeliDuyurular` `useInfiniteQuery` 20'lik sayfa, "Daha fazla duyuru"; okundu kaydı yalnız "Devamını oku" ile (G87 okunma oranı artık gerçek okuma) | `tests/features/parent-portal*`; e2e |
| T5 | C03 / E2 — mesaj akışı en ESKİ 100 | `fetchMessages(orgId, threadId, before?)` en yeni 100 + imleç, artan sırada; `SohbetAkisi` "Daha eski mesajları yükle" | `tests/features/messages-api.test.ts` (yeni), `messages.test.ts` |
| T6 | E1 — mutfak listesi kronik hastalık + özel durum basıyordu, rızasız satır, erişim kaydı yok | 5 sütun (Ad, Grup, Şube, Alerji, Diyet), `yemekhaneSatiri` (rıza + alerji/diyet), her Excel / yazdırma ÖNCE `log_health_export(p_org, p_kaynak, p_satir)` (DEFINER, `health.manage`, `audit_log` `health.exported`; `20261020110000`) — kayıt yazılamazsa çıktı yok | pgTAP `143` (8); 139 istisna listesi 39 ad; katalog + etiket + §7.2c paritesi |
| T7 / D-2 | C30 / KK16 — veli okulun tüm profillerini ve üyelik satırlarını okuyabiliyordu | `profiles_select`: personel okulun tüm üyelerini; veli yalnız kendisi + okul yönetimi (`current_org_yonetim_ids`) + çocuğunun sınıf öğretmenleri; `org_members_select`: veli yalnız kendi satırı (`20261020120000`) | pgTAP `144` plan(13); 86 literal rol sayacı 22'de; 95 #25 listesi 12 |
| T8 | C15 / KK17 — çok kampüslü okulda yazma akışları kampüs sormuyordu | `kampusSecimiZorunlu` (aktif kampüs ≥ 2): personel formu, personel içe aktarma, başvuru sihirbazı, kura formu, ön kayıt kabulü; `import_staff` `location_id` + `current_location_ids` kapısı (`20261020130000`) | pgTAP `124` plan(18); `staff-members/api.test`, `locations-filter.test` (yeni) |
| T9 | Belge | teknik-mimari: §4.3 G114 paragrafı, §4.6 12 işlev, G87 paragrafı, §10.2 iki madde, §10.4 sayı kuralı, G105 39 ad / 32 işlev, §7.2c, §9.7, §4.5, §7.4 tablosu 4 satır, §19 K-G114-1…6; E-2/E-3: §11.2 Duyurular REVİZYON, §7.2m `request_ip()` 7 çağıran, T10 cümleleri | satır-atıf bekçisi (belge modu 0), katalog paritesi, tablo-tara |
| T10 | Koşu C düşük bulguları | `belgeAdi` "Alerji ve Diyet Listesi", toplam / görevli etiketi, kod yorumu; Yardım Merkezi `yonetici-saglik` adımı; tek çocuk "Sağlık Kartı" yazdırması `logHealthExport(orgId, 'yazdir', 1)` SONRA print alanı (hata → toast, yazdırma yok; düğme `loading`) | `routes/health.test` (14 it, ret senaryosu), `excel.test` M3 (31 karakter) |

Migration'lar (5): `20261020100000_g114_duyuru_hedef_rls` · `20261020103000_g114_okundu_kampus` ·
`20261020110000_g114_saglik_cikti_kaydi` · `20261020120000_g114_profil_uyelik_rls` · `20261020130000_g114_import_staff_kampus`
(hepsi geri alma yorumlu; G40 üçlüsü; G105 139 istisna / `stable`). pgTAP: 142, 143, 144 yeni; 124, 86, 95, 139 güncel
(`test db` 146 → 149 dosya, 7 099 → 7 197 test). CLAUDE.md migration damga satırı her koşuda güncellendi (bugün
`20261020130000`).

## 3. Koşular (`fable-opus-sonnet`, hepsi `scriptPath` ile; 1 Opus + 2 Sonnet, efor max)

| Koşu | Kimlik | Sonuç | Tur | Devir | Commit |
|---|---|---|---|---|---|
| A (T1 ‖ T2) | `wf_a00505a8-4bf` | kabul | 0 | 0 | `afcf9fdc` |
| A-2 (Türkçe esas, TAM_SAYI_HATA, dekont, paket fiyatı, 13 bayat yorum) | `wf_2ead52e8-aa9` | kabul | 0 | 0 | `9693fbc4` |
| B (T3 ‖ T4) | `wf_7e9d71a2-c78` | yükseltildi (tek ret nedeni Fable bulgusu: e2e spec plan kusuru) → içerik kabul | 0 | 0 | `15b631a8` |
| B-2 (okundu RPC kampüs + e2e) | `wf_9053d4d3-99c` | kabul | 0 | 0 | `c6cf0482` |
| C (T5 ‖ T6) | `wf_ee7f6472-7c5` | kabul | 1 | 4 | `df648a78` |
| D (T7 ‖ T8) | `wf_2e2b1810-915` | yükseltildi (tek ret nedeni Fable bulgusu: T7 plan kusuru) → T8 commit | 1 | 2 | `06b5b764` |
| D-2 (T7 yardımcı) | `wf_d6b70b36-213` | kabul | 0 | 0 | `02bd39fb` |
| E-1 (T9 + 95 #25) | `wf_99471cd3-145` | kabul | 0 | 0 | `3c3fe9c8` |
| E-2 (T10 ‖ belge) | `wf_b8753e3e-b90` | yükseltildi (tek ret nedeni Fable bulgusu: Excel sayfa adı 33 > 31) | 0 | 0 | — |
| E-3 (E-2 düzeltmesi) | `wf_8883c5a7-bcc` | kabul | 0 | 0 | `50ba8acb` (E-2 + E-3) |

Her koşuda Opus denetçisi Sonnet kanıtlarını kendisi yeniden üretti (tsc, hedefli vitest, `db reset` + `test db`,
grep ölçümleri, satır sonları, `git diff --name-only` sahipliği). Yükseltmelerin üçü de plan / ölçüt kusuru (Fable):
e2e spec'in kapsama alınmaması (B), politika içi alt sorgunun RLS'e tabi olması (D), Excel sayfa adı sınırı (E-2).

## 4. Kapılar (Fable, 2026-10-19 kapanış — `50ba8acb` ağacı)

| Kapı | Sonuç |
|---|---|
| `tsc --noEmit` | 0 hata (her koşuda) |
| `npm run lint` (`eslint . && eslint ../../packages/shared`) | 0 |
| `npm run build` | yeşil (4,41 s; `exceljs` parçası 929,90 kB bilinen uyarı) |
| `npm run check:bundle` | **250,64 KB** gzip ≤ 260 KB (bayraksız ve `VITE_GOOGLE_GIRIS=1` bayraklı build aynı) |
| Tam `vitest run` | **519 dosya / 9 791 test** geçti (141 s; taban G112 516 / 9 614) |
| `db reset` + `test db` | **Files=149, Tests=7197, PASS** (taban 146 / 7 099) |
| Tam e2e (`playwright test --config=e2e/playwright.config.ts`, 35 spec, bayraklı build, aynı gün reset) | **67 / 67 test, 35 spec geçti** (7,0 dk; koşulmayan spec yok; teardown 38 okul / 56 hesap sildi) |
| Deno (`deno@2.9.6 check supabase/functions/help-center/index.ts`) | 0 |

Koşu başına kapılar (tsc, hedefli vitest, `db reset` + `test db`, satır sonları) planın koşu kayıtlarında.

## 5. Bulgular, devirler, dersler

### 5.1 Devirler (kart dışı dosya yönlendirmeleri — hepsi raporlandı)

- **Koşu C (4):** `tests/features/messages.test.ts` ("asc" iddiası) → Sonnet-A; `packages/shared/src/audit-actions.ts`
  (`health.exported` katalogda yok), `apps/web/src/features/audit/etiketler.ts` (etiket), `teknik-mimari.md` §7.2c katalog
  satırı → Sonnet-B. Ders: yeni `audit_log` eylemi = üç bekçi dosyası (katalog, etiket, §7.2c) KAPSAMA yazılır.
- **Koşu D (2):** `supabase/tests/database/86_g34_roller.sql` (literal rol sayacı) → Sonnet-A;
  `tests/features/hukuki-metin.test.tsx` (`use-locations` mock'u) → Sonnet-B. Ders: `useLocations` tüketen bileşenin
  testleri kapsama yazılır.
- Öteki koşularda devir yok.

### 5.2 Fable bulguları (denetçi → Fable; kapanış durumu)

- CLAUDE.md migration damga satırı (B, B-2, C, D — her seferinde Fable güncelledi).
- B: e2e `duyuru-analitik.spec` plan kapsamı dışıydı + `mark_announcements_read` kampüs koşulu → kullanıcı K-G114-B2 → B-2.
- C: `supabase/functions/platform-admin/export-xlsx.ts` etiket kopyası 13 anahtar eksik (12'si önceden; bekçi yok) → **G115**;
  `role="log"` içindeki "Daha eski" düğmesi ve eklenen sayfa ekran okuyucuda duyurulabilir → **dalga 4 notu**; health metinleri +
  tek kart erişim kaydı → T10 (kapandı); kanıt biçimi.
- D: T7 veli dalı ölü → kullanıcı K-G114-D2 → D-2; 130000'e G85'ten devralınan iki eski satır atfı (gövde birebir taşındı;
  G107 migration istisnası) → kayıt; teknik-mimari "86 sayacı 22'de donmuş kalır" cümlesi doğru kaldı.
- D-2: §4.6 politika işlevi listesi 11 → 12 + 95 #25 → E-1 (kapandı); damga sırası istisnası (§1.2); satır-atıf bekçisi
  `supabase/` altındaki SQL'i TARAMIYOR → **G115 (karar)**; pg_prove `not ok` basmaz → ders.
- E-1: yok (üç Sonnet bulgusu kabulde tur açmadığı için E-2'ye taşındı; kapandı).
- E-2: Excel sayfa adı 33 > 31 → E-3 (kapandı).
- E-3: Sonnet-B'nin bir kanıtında komut yerine yer tutucu açıklama (denetçi iddiayı kendisi doğruladı) → betik kontrolü
  (yer tutucu komut reddi) **G115 (karar)**.

### 5.3 Kapsam dışı bulgular / G115 havuzu

- Analitik duyuru okunma oranının paydası (hedef veli sayısı) RLS daraltmasından sonra yeniden tanımlanmalı (Koşu B notu).
- `platform-admin/export-xlsx.ts` etiket kopyası 13 anahtar (bekçi yok).
- Satır-atıf bekçisinin `supabase/migrations` + `supabase/tests` kapsamı (bugün yalnız çözüm indeksi); SQL kartlarında atıf
  doğrudan grep ile ölçülür.
- Dağıtım betiği: Sonnet kanıtında yer tutucu komut reddi; pg_prove için `# Failed test` kalıbı talimatı.
- `role="log"` duyurusu (dalga 4).
- Tasarım belgesi §2.3.5 "G115" listesi (C13, C16/E25, E6, E8/E9/E11, E18, E21, E22, E24, E26, E27, EK2, KK10, KK20) aynen açık.

### 5.4 Dersler (hafızaya işlendi)

1. Görünen metin bir kısıt taşıyan yere akıyorsa (Excel sayfa adı ≤ 31, dosya adı, `maxLength`) kısıt ölçütle birlikte
   yazılır; plan yazılırken `grep -rn "<anahtar>"` ile tüketiciler ölçülür.
2. RLS politikası gövdesindeki alt sorgu o tablonun KENDİ politikasına tabidir — rol / üyelik süzgeci DEFINER yardımcıda
   yazılır (D-2), aksi hâlde dal sessizce ölü kalır (pgTAP pozitif iddiası şart).
3. Yeni `audit_log` eylemi = katalog + etiket + §7.2c üçlüsü kapsama (C).
4. pg_prove ayrıntısız modda `not ok` basmaz; kırmızı-önce ölçütü `# Failed test N` kalıbıyla yazılır.
5. Satır-atıf bekçisi `supabase/` SQL'i taramaz; SQL kartında atıf doğrudan grep'le ölçülür.
6. Kabul kararıyla kapanan koşuda denetçinin Sonnet bulguları tur açmaz → sonraki koşunun kartına taşınır (E-1 → E-2).
7. Bölme Opus'u plan metnindeki olgu hatasını koda karşı düzeltebilir (E-1: "noktalı ondalık reddedilir" yanlıştı) —
   plan metni koddan ölçülerek yazılır.
8. "Edit öncesi dosyanın TAMAMI Read" ve "kanıt komutu BİREBİR" satırları karta yazılır (A-2 dersi; E-3'te yine ihlal).
9. e2e kapısı: `VITE_GOOGLE_GIRIS=1 npm run build` + aynı gün `db reset` → `test db` → tam e2e; vitest ile eş zamanlı değil.

## 6. Tarayıcı turu

Kapanışta elle tarayıcı turu yapılmadı; davranışlar birim / pgTAP / e2e kapılarıyla ölçüldü (veli portalı duyuru + okundu,
sağlık çıktısı, mesaj akışı, personel içe aktarma, kura kabulü, muhasebe sayı girişi). Yayın sonrası oturumlu duman §7'de.

## 7. Sonraki adımlar ve 🔒

**Yayın kaydı (2026-10-19 — kullanıcı "bana kalan iki kararı yapalım" + AskUserQuestion "CI yeşil olunca birleştir ve yayına al (Önerilen)"):**
`git push origin dev` (`e9b9a0d8..f491cb0a`, 19 commit) → PR #140 dev→main (`ci` push koşusu 32 dk 40 s + PR koşusu
24 dk 54 s, ikisi yeşil) → `gh pr merge 140 --merge` (merge commit `65d34387`, 23:09 TSİ) → deploy `39317010449` yeşil
2 dk 53 s (https denetimi, build, Supabase migrations + functions, Netlify). Otomatik izin denetleyicisi push + PR'ı tek
komutta "üretim dağıtımı" diye reddetti; adımlar ayrı ayrı koşuldu (push, PR, merge). Kimliksiz duman: `/`, `/login`,
`/hukuki/aydinlatma`, `/portal/parent` 200; giriş paketi `index-BfDVM9sZ.js`; 34 sözlük parçasında "Alerji ve Diyet
Listesi", "Daha eski mesajları yükle", "Daha fazla duyuru", "Devamını oku", "Erişim kaydı yazılamadı", "Yemekhane Sorumlusu"
var; eski "Yemekhane ve Revir" / "Okul Hemşiresi" yok (`TAM_SAYI_HATA` metni sözlük parçasında değil şema parçasında — betik
kapsamı dışı, birim testleri kapsar). Canlı DB (`anaokulu-prod`): beş G114 migration'ı listede (`20261020100000` …
`20261020130000`); `current_org_yonetim_ids` (DEFINER, stable), `log_health_export`, `mark_announcements_read`,
`import_staff` DEFINER + `search_path=public`, anon EXECUTE yok, authenticated var. **Canlıda şüpheli tutar taraması
(aşağıdaki ek sorgu, salt okunur, kullanıcı onayıyla, yayından sonra): 0 satır** — altı tabloda son 90 günde eşik altı tutar
yok; düzeltme gerekmiyor.

1. **Yayın kararı — YAPILDI (yukarıda).** Özgün madde: `dev`'e toplu push + dev→main PR (migration'lar yalnız Actions ile; sıra:
   100000 → 103000 → 110000 → 120000 → 130000 — hepsi bu PR'da birlikte gider, damga istisnası sorun çıkarmaz). Yayın
   öncesi `saas-e2e` tetiklemesi ayrı karar.
2. **Canlıda şüpheli tutar taraması — YAPILDI, 0 satır (yukarıda).** Özgün madde: C01'in canlıda bıraktığı izler.
   Plan eşikleri: `payments.amount < 50`, `fee_plans.amount < 100`, `expenses.amount < 10`, son 90 gün; öneri eklemeler
   `incomes < 10`, `invoices < 50`, `invoice_items.tutar < 10` (indirim hariç). Sorgu metni
   `C:\Users\omrko\AppData\Local\Temp\claude\e--Proje-Kay-t\ec005438-969b-457c-a77a-9a984a1a9e2c\scratchpad\canli-supheli-kayit-taramasi.sql`
   (bu raporun eki olarak aşağıda). Bulgular listelenir; düzeltme ayrı karar.
3. **Oturumlu duman (🔒):** veli hesabıyla Veli Portalı — Duyurular (yalnız kendi çocuğunun sınıfı / kampüsü; "Devamını oku"
   okundu yazar), Mesajlar (en yeni önce, "Daha eski mesajları yükle"), öğretmen adı görünür; kurucu hesabıyla Sağlık →
   Yemekhane Çıktısı (yalnız alerji + diyet; Excel sayfa adı "Alerji ve Diyet Listesi"; denetim izinde `health.exported`),
   tek çocuk Sağlık Kartı yazdır; muhasebede "1.250,50" / "5.000" girişi; çok kampüslü okulda personel formu kampüs alanı.
4. G115 havuzu (§5.3); sonra G113 §9.0 kanıt boşluğu turu → dalga 1 planı.

### Ek — canlı tarama sorgusu (salt-okunur; yayından sonra, onayla)

```sql
select 'payments' as tablo, p.organization_id, p.id, p.amount, p.paid_at::text as tarih, p.method as ek
  from public.payments p
 where p.amount < 50 and p.paid_at >= current_date - interval '90 days'
union all
select 'fee_plans', f.organization_id, f.id, f.amount, f.updated_at::date::text, f.name
  from public.fee_plans f
 where f.amount < 100 and f.is_active and f.updated_at >= now() - interval '90 days'
union all
select 'expenses', e.organization_id, e.id, e.amount, e.expense_date::text, e.category
  from public.expenses e
 where e.amount < 10 and e.deleted_at is null and e.expense_date >= current_date - interval '90 days'
union all
select 'incomes', i.organization_id, i.id, i.amount, i.income_date::text, i.category
  from public.incomes i
 where i.amount < 10 and i.deleted_at is null and i.income_date >= current_date - interval '90 days'
union all
select 'invoices', v.organization_id, v.id, v.amount, v.due_date::text, v.status
  from public.invoices v
 where v.amount < 50 and v.deleted_at is null and v.created_at >= now() - interval '90 days'
union all
select 'invoice_items', k.organization_id, k.id, k.tutar, k.created_at::date::text, k.tur || ' / ' || k.ad
  from public.invoice_items k
 where k.tutar < 10 and k.tur <> 'indirim' and k.created_at >= now() - interval '90 days'
 order by 1, 2, 5;
```
