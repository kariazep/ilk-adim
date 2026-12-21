# Rapor 109 — Dışa aktarma standardı (G109): Excel / CSV / PDF raporu tek "Dışa aktar" menüsü

**Tarih:** 2026-10-14 (Koşu 0) → 2026-10-15 (kapanış) · **Dal:** `dev` (yerel, push yok) · **Spec:** `docs/superpowers/specs/2026-10-14-g109-disa-aktarma-standardi-design.md`
(`9bfa9ea8`) · **Plan:** `docs/superpowers/plans/2026-10-14-g109-disa-aktarma-standardi.md` (`7af1c24f`) · **Kullanıcı kararları:**
K-G109-1 Excel + CSV · K-G109-2 tarayıcı yazdırma · K-G109-3 çekirdek + 3 ekran · K-G109-4 başlıktakiler ortak menüye, karttakiler kalır ·
K-G109-5 spec onayı · K-G109-6 plan onayı ("Onayla, Koşu 0 ve A'yı başlat") · K-G109-7 para tipi + tam sayı/ondalık ayrımı.

## 1. Kapsam ve kararlar

**İstek (2026-10-14):** "CSV İndir / PDF Rapor kısımlarını uygulamadaki uygun yerlere profesyonel ve kusursuz bir şekilde yerleştir.
Çalışıp çalışmadığını kontrol et ve gerekli tüm düzeltmeleri yap." Uygulamada bu adla hazır bir parça yoktu; mevcut 16 dışa aktarma /
yazdırma noktası önce doğrulandı (§6), sonra tek bir standart kuruldu.

**Kullanıcı kararları (birebir):** K-G109-1 "Excel + CSV" · K-G109-2 "Tarayıcı yazdırma" · K-G109-3 "Çekirdek + 3 ekran" · K-G109-4
"Başlıktakiler ortak menüye, karttakiler kalır" · K-G109-5 spec onayı (eski `finance/components/excel-aktar-dugmesi.tsx` silme dahil) ·
K-G109-6 plan onayı ("Onayla, Koşu 0 ve A'yı başlat") · K-G109-7 "Para tipi + tam sayı/ondalık ayrımı" · **kapanış sonrası (2026-10-15):** K-G109-8 iptal faturalar özete girmez · K-G109-9 kapalı tetik olduğu gibi · K-G109-10 Gelir-Gider süzgeçleri başlıkta · K-G109-11 Fable kararları kalsın · K-G109-12 Öğrenciler boş arama durumu · K-G109-13 F2/F3 şimdi · K-G109-14 dev'e push + yayın PR'ı · K-G109-15 Excel defteri başlığına süzgeç satırı · K-G109-16 aidat özet etiketlerine "(iptal hariç)" (§7).

**Kapsam:** tek "Dışa aktar" menüsü (Excel dosyası (.xlsx) · CSV dosyası (.csv) · PDF raporu (yazdır)) 11 liste ekranında —
Aidatlar `/fees`, Yoklama Geçmişi `/attendance/history`, Öğrenciler `/children`, Personel `/staff`, Sınıf Listesi `/classes/:id`,
Servis Güzergâhları `/transport`, İzinler `/leave`, Takvim `/calendar`, Öğretmen Özeti `/ozet/ogretmen`, Veli Özeti `/ozet/veli`,
Veliler `/guardians` (yalnız kurucu) — ve iki taşıma: Gelir-Gider "Excel'e aktar" düğmesi (menünün Excel öğesi aynı iki sayfalı defteri
üretir) ve Öğrenciler "Acil Durum Listesi" (menünün ek öğesi). Kart içi 9 nokta (K-G109-4), Analitik blok Excel'leri, veri paketleri ve
resmî belgelerin sunucu PDF'i DEĞİŞMEDİ.

**Fable kararları (koşu sırasında, kullanıcıya raporlandı; geri alınabilir):** menü yerleşimi her ekranda primary'nin hemen solunda,
secondary'lerin sağında (spec §4.1; B'de sapan iki ekran C'de hizalandı) · yoklama giriş/çıkış saati dosyada cihaz saatiyle (ekranla aynı;
spec E2 düzeltildi) · Öğrenciler acil liste hata metni "… \"Dışa aktar\" menüsünden yeniden deneyin." · Sınıf Listesi süzgeç özeti sınıf
formunun sözcükleriyle "Grup: Sabah Grubu / Öğle Grubu" · sorgu hata verince kapalı tetik ipucu "Veriler yüklenemedi" · Veliler `mfa_gerekli`
yalnız toast (yönlendirme yok) · Gelir-Gider menü tablosunda Tutar başlığı ₺'siz (hücre `1.250,00 ₺`).

## 2. Yapılanlar

- **Ortak katman (Koşu A, B-0):** `lib/indir.ts` (`blobIndir`), `lib/csv.ts` (BOM + `;` + CRLF, RFC 4180 tırnaklama, formül enjeksiyonu
  öneki, ondalık virgül, İstanbul günü tarih), `lib/disa-aktarim.ts` (`DisaAktarimTanimi<T>`, `tumSayfalariOku` tavan 10 000, biçimleyiciler),
  `lib/excel.ts` (`ExcelKolon.tip` `'para'`: Excel `#,##0.00`, sayı tam `#,##0` / ondalık `#,##0.00`; sütun genişliği biçimlenmiş uzunlukla),
  `components/ui/disa-aktar-menusu.tsx` (Radix menü; kilit, hata toast'ı, portal'lı yazdırma alanı yalnız print anında + geçici
  `data-print-govde`; klavye odağı tetiğe döner), `components/ui/yazdirma-tablosu.tsx`, `UI_METIN.disaAktar`, showcase bölümü.
- **Ekran tanımları (Koşu B–D):** 13 `features/<x>/disa-aktarim.ts` (fees, attendance, children, staff-members, classes, transport, leave,
  calendar, summaries [öğretmen + veli], guardians, finance) — her biri saf (sütunlar + satır kaynağı + süzgeç özeti + özet) ve birim testli;
  rotalar yalnız `<DisaAktarMenusu tanim={…}/>` ekler; sayfalı ekranlar (Aidatlar, Öğrenciler, Sınıf Listesi, Veliler) tüm sayfaları
  imleçle okur; KVKK: öğrenci/personel/sınıf listelerinde telefon/e-posta YOK; Veliler yalnız `org.audit` + her çıktıdan ÖNCE
  `log_organization_export({paketler:['veliler']})` (fail-closed).
- **Taşımalar / kaldırmalar:** Gelir-Gider `ExcelAktarDugmesi` → menü (`excelIndir` devri; `features/finance/components/excel-aktar-dugmesi.tsx`,
  `FINANCE_METIN.excel.tetik/basarili/hata` silindi; başarı toast'ı yok — spec D8); Öğrenciler "Acil Durum Listesi" → menü ek öğesi
  (`ACIL_LISTESI_IPUCU_ID`, görünür boş-liste ipucu ve `bosAciklama` anahtarı kalktı).
- **Düzeltmeler:** manuel hatırlatma belge adı "Evrak Hatırlatması" → "Ödeme Hatırlatması" (Koşu 0 F1); Personel özeti izin verisi yokken
  "—"; Yoklama Geçmişi teslim alan adları çözülmeden menü kapalı; Veliler süzgeçli sayfalayıcıda boş sayfa atlanır.
- **Testler:** birim `tests/lib/{indir,csv,disa-aktarim}`, `tests/ui/{disa-aktar-menusu,yazdirma-tablosu}`, 13 `tests/features/*-disa-aktarim`,
  rota testlerinde "Dışa aktar menüsü (G109)" describe'ları (yerleşim `compareDocumentPosition`, kapalı tetik + `title`, Excel öğesi →
  `xlsxIndir` argümanı); e2e `e2e/disa-aktarim.spec.ts` (Excel geri okuma, CSV BOM/CRLF, yazdırma sondası, acil liste öğesi, Veliler
  denetim kaydı, öğretmen CSV) + `gelir-gider.spec.ts` menüye uyarlandı.
- **Yardım merkezi + belgeler (Koşu E):** 19 konuya "Dışa aktar" adımı/etiketi; `teknik-mimari.md` §9.3 · §9.4 md.16 · §7.2ae · §11.1 · §19;
  `CLAUDE.md` tasarım sistemi cümlesi; spec §10 değişiklik kaydı.
- **Commit'ler (`dev`, yerel):** spec `9bfa9ea8` · plan `7af1c24f` · Koşu 0 `c156d9a0` · A `25dd0e89` · B-0 `accf24d3` · B `516466cd` ·
  C `a0634e85` · D `be592ce7` · E `3e3cdeaa · E-1 `6dfeb63a`` · belgeler `3e8d8bfd`, `81e28113`, `164bc722`, `ffb006c8`, `5c6501db`, `d8e76cb3`,
  `bu belgenin commit'i`.

- **Koşu F (kullanıcı kararları, `5e6ef806`):** aidat özeti iptal faturaları saymaz; Gelir-Gider süzgeç özeti defter süzgeçlerini yazar; Öğrenciler arama/süzgeç boşken "Aramaya uyan öğrenci yok" + "Süzgeci temizle"; evrak Excel'inde "En Yakın Son Tarih" tarih tipi; veli paketi JSON adı `veri-paketi_<tarih>.json`.
- **Koşu G (Koşu F denetçisinin iki Fable bulgusu, `5a3d66dd`):** Gelir-Gider Excel defterinin başlığına dolu defter süzgeci varsa dördüncü satır (`FinansDefteriOpts.suzgecOzeti`, `defterSuzgecOzeti`; K-G109-15); aidat PDF özeti etiketleri "(iptal hariç)" (K-G109-16).

## 3. Koşular

| Koşu | Durum |
|---|---|
| 0 — Doğrulama turu | TAMAMLANDI 2026-10-14 (§6) |
| A — ortak katman | KABUL tur 0 (`wf_2b36557c-acb`, 4 ajan, ≈ 1,40 M, 75,5 dk); kapı tsc 0 · lint 0 · vitest 15/265 · build 0 · giriş paketi 248,91 KB · atıf 0; commit `25dd0e89`; 5 ret-dışı bulgu → B-0 |
| B-0 — Koşu A bulguları + K-G109-7 para tipi | KABUL tur 0 (`wf_d7905172-bfc`, 4 ajan, ≈ 1,03 M, 52,7 dk); kapı tsc 0 · lint 0 · vitest 15/287 · build 0 · paket 248,92 KB · atıf 0; commit `accf24d3`; 2 düşük bulgu → B (T3d, T5c); 1 Fable bulgusu (plan sayımı 8 → 13, düzeltildi) |
| B — Aidatlar · Yoklama Geçmişi · Öğrenciler · Personel | KABUL tur 1 (`wf_f76e1430-391`, 7 ajan, ≈ 2,29 M, 96,1 dk); kapı tsc 0 · lint 0 · vitest 22/502 · build 0 · paket 248,96 KB · atıf 0; commit `516466cd`; tur 0 reti: 3 kapsam dışı rota testi (`useProfile` → SessionProvider) → 3 devir (`fees-kart` A; `children-kart`, `staff-vurgu-tekrar` B); 8 Fable bulgusu → Koşu C kartları T7c/T8b/T9b, taban düzeltmeleri (C 5 → 11, D 11 → 13), spec notları (plan §5 sonuç kaydı) |
| C — Sınıf Listesi · Servis · İzinler · Takvim · Özetler (+ T7c/T8b/T9b) | KABUL tur 0 (`wf_2fe5e762-21d`, 4 ajan, ≈ 1,72 M, 66,1 dk); devir 0; kapı tsc 0 · lint 0 · vitest 26/555 · build 0 · paket 248,99 KB · atıf 0; commit `a0634e85`; 4 düşük Fable bulgusu → Koşu D kartları T5d ("Veriler yüklenemedi") / T10b ("Grup: Sabah Grubu"), spec E5/E8/E10 + §4.1 satırı, plan §6 sonuç kaydı; tarayıcı turu §6.5 |
| D — Veliler · Gelir-Gider taşıma (+ T5d/T10b) | KABUL tur 0 (`wf_0eb707c1-48a`, 4 ajan, ≈ 1,53 M, 66,7 dk); devir 0; kapı tsc 0 · lint 0 · vitest 28/689 · build 0 · paket 249,05 KB · atıf 0; commit `be592ce7`; eski `finance/components/excel-aktar-dugmesi.tsx` silindi (K-G109-5); 1 Sonnet (düşük, ret dışı) + 4 Fable bulgusu → Koşu E kartları T16b (ilk sayfa boş + devamı var) / T17b (PDF Tutar başlığı ₺'siz), spec D7/E11/§5/risk + §10; tarayıcı turu §6.6 |
| E — e2e · yardım merkezi · belgeler (+ T16b/T17b) | KABUL tur 0 (`wf_3d4c19ec-d8e`, 4 ajan, ≈ 1,62 M, 62,1 dk); devir 0; kapı tsc 0 · lint 0 · vitest 9/367 · build 0 · paket 249,02 KB · deno 0 · atıf 0; commit `3e3cdeaa`; e2e spec 32 → 33; 5 ret dışı denetim bulgusu (2 orta: teknik-mimari iddiaları; 3 düşük) + 2 Fable bulgusu → Koşu E-1 (T18b/T19b/T5e) |
| E-1 — E bulguları (e2e yorum/locator, Veliler kapalı dal testi, teknik-mimari düzeltmeleri, boş sonuç bildirimi) | KABUL tur 0 (`wf_ea977b66-b98`, 4 ajan, ≈ 0,91 M, 49,9 dk); devir 0; kapı tsc 0 · lint 0 · vitest 8/278 · build 0 · paket 249,03 KB · atıf 0; commit `6dfeb63a`; 1 düşük Sonnet bulgusu (kanıt aktarımı — Fable `git diff --check`i kendisi koştu) + 2 Fable bulgusu (boş ölçüt tabanı; §7.2ae Akış/D9 — kapanışta Fable tamamladı) |
| F — kullanıcı kararları K-G109-8/10/12/13 (TF1 aidat özeti · TF2 Gelir-Gider süzgeç özeti · TF3 Öğrenciler boş arama · TF4 F2/F3) | KABUL tur 1 (`wf_23916266-b59`, 7 ajan, ≈ 1,82 M, 85,3 dk); devir 2 (`tests/excel.test.tsx` → Sonnet-B yüksek: F2 tarih tipi iki `it`i kırdı; `teknik-mimari.md` §7.2ae iki hücre → Sonnet-A orta); kapı tsc 0 · lint 0 · vitest 13/501 · bayraklı build 0 · paket 249,04 KB · atıf 0; commit `5e6ef806`; 4 Fable bulgusu (Excel defteri başlığı → K-G109-15, aidat etiketi → K-G109-16, numstat ölçüt metni ×2 → ders) |
| G — K-G109-15/16 (TG1 Excel defteri başlığına süzgeç satırı · TG2 aidat özet etiketleri) | KABUL tur 0 (`wf_52495c3b-26f`, 4 ajan, ≈ 0,89 M, 43,3 dk); devir 0; kapı tsc 0 · lint 0 · TAM vitest 514/9 538 · bayraklı build 0 · paket 249,06 KB · atıf 0; commit `5a3d66dd`; 3 Fable bulgusu (teknik-mimari üç bayat cümle → belge commit'i) |

## 4. Kapılar

| Kapı | Sonuç |
|---|---|
| Koşu başına (A/B-0/B/C/D/E) | tsc 0 · lint 0 · hedefli vitest yeşil · build 0 · giriş paketi ≤ 249,1 KB (bütçe 260 KB; "Dışa aktar" giriş paketinde 0 — menü yalnız tembel rota parçalarında) · atıf bekçisi 0/0/0 (§3 tablosu) |
| Kapanış tam vitest (`npx vitest run`) | 513 dosya / 9 528 test yeşil, 118,6 s (2026-10-15, HEAD `6dfeb63a`) |
| Kapanış lint / build / `check:bundle` | lint 0 · build 0 · giriş paketi 249,03 KB (bayraklı build 249,04 KB; bütçe 260 KB; "Dışa aktar" giriş paketinde 0 — elle `grep`, otomatik bekçisi yok) |
| pgTAP (`db reset` → `test db`) | 145 dosya / 7 099 test PASS (15 s; `db reset` sonrası; edge runtime yeniden başlatıldı) |
| e2e (33 spec, `db reset` sonrası) | 33 spec / 61 test: 60 yeşil + `giris-google.spec.ts` (G108) 1 kırmızı — yerel build `VITE_GOOGLE_GIRIS` bayrağı olmadan alınmıştı (ortam; CI bayrağı `saas-e2e.yml` verir); `VITE_GOOGLE_GIRIS=1 npm run build` sonrası aynı spec 5/5 yeşil (6,3 dk + 17 s; `db reset` + pgTAP sonrası, edge runtime taze) |
| Atıf bekçisi (kod / başlık / belge) | 0 / 0 / 0 (`satir-atif-tara --ozet`, `--basliklar`, `--belgeler`) |
| Görsel tur | §6.2 (Koşu 0, 16 nokta) · §6.4–6.6 (B/C/D, 13 ekran) · §6.7 kapanış (koyu tema, 375 px, yazdırma emülasyonu) · §6.8 Koşu F + G turu |
| Koşu F + G sonrası (yayın öncesi) | tsc 0 · lint 0 · TAM vitest 514 dosya / 9 538 test (124 s) · bayraklı build 0 · giriş paketi 249,06 KB (≤ 260) · 'Dışa aktar' giriş paketinde 0 · atıf 0/0/0 · e2e 33 spec / 61 test yeşil (6,7 dk; `db reset` sonrası, `VITE_GOOGLE_GIRIS=1` build) · pgTAP: migration değişmedi, kapanıştaki 145 dosya / 7 099 test ölçümü geçerli |

## 5. Bulgular, devirler ve dersler

**Devirler (hepsi kullanıcıya raporlandı):** Koşu B tur 0 — `tests/routes/fees-kart.test.tsx` → Sonnet-A, `children-kart.test.tsx` ve
`staff-vurgu-tekrar.test.tsx` → Sonnet-B (rotalara eklenen `useProfile()` SessionProvider istedi; düz işlevli `use-profile` taklidi).
Koşu C/D/E: devir yok.

**Fable bulguları (koşu sonuçlarından; hepsi kapandı):** A/B-0: plan sayımı (8 → 13), ölçüt tabanları · B: yerleşim çelişkisi (→ C T7c/T8b),
taban 1 → 5, ölü `isPending` dalı (spec notu), saat dilimi (karar), bayat yorum (→ T7c), bayat metin + ölü anahtar (→ T8b), `toLocaleString`
maliyeti (kabul), "Bugün izinli" 0 (→ T9b) · C: plan blokları ↔ kod (sonuç kaydı), spec E8/E10, "Vardiya/Grup" (→ D T10b), hata durumu
satırı (→ D T5d) · D: taban 1 → 2, spec D7/E11/§5/risk, çift ₺ (→ E T17b), süzgeç özeti (kabul) · E: boş kabul ölçütü (T17b `'Tutar (₺)'` tabanı zaten 0) ve T16b ürün kenarı (süzgeç hiçbir sayfada eşleşmezken sessiz boş dosya) → E-1 T5e bilgi bildirimi · E-1: T19b ölçütünün tabanı satır kırılımı yüzünden 0 (bölme Opus'u boşluk-normalize ölçüme çevirdi), §7.2ae Akış/D9 cümleleri kapanışta Fable tamamladı.
**Sonnet bulguları (ret dışı):** D — Veliler tetiği ilk sayfa boş + devamı varken kapalı (→ E T16b).

**Dersler:** (1) rotaya hook ekleyen her kart, o rotayı render eden TÜM test dosyalarını (`grep -rl "routes/<x>" apps/web/tests`) kapsama
alır; `vi.resetAllMocks()` olan dosyada taklit DÜZ İŞLEV. (2) TanStack Query v5'te `enabled: false` sorgu `isPending: true` /
`isLoading: false` — bekleme koşulu `isLoading`. (3) Sayfa içi süzgeç uygulayan sayfalayıcı (`fetchGuardiansPage`) boş sayfa + dolu imleç
döndürebilir; `tumSayfalariOku` boş sayfada durur — ekran tanımı sarmalar. (4) Spec kuralı ile kart metni çelişirse kart kazanmaz; dört
ekranı tutarlı tutmak için spec'e dönüldü. (5) Çok bloklu heredoc Bash'te "unexpected EOF" verir; belge düzenlemeleri scratchpad blok
dosyaları + Node tam/aralık eşleşmesiyle (sayı ≠ 1 → hata). (6) Koşu sırasında belge commit'i yapılmaz (denetçi `git diff --name-only`
ile sahiplik ölçer); koşu temiz ağaçla başlar. (7) MCP tarayıcı oturumu önceki turdan kalır — `localStorage.clear()` + `clearCookies()`.
(8) Playwright `webServer` `reuseExistingServer` yerelde açık; yine de e2e koşusu öncesi elimizdeki 4173 sunucusu kapatılır. (9) 'para'
hücresi ₺ basar — başlıkta ₺ tekrarlanmaz. (10) Gerçek tarayıcı turu her koşudan sonra: iki yerleşim sapması, çift ₺ ve "Vardiya" sözcüğü
yalnız turda görüldü.

**Koşu F + G (kapanış sonrası kullanıcı kararları, 2026-10-15):** devirler — Koşu F tur 1: `tests/excel.test.tsx` → Sonnet-B (yüksek; F2 tarih tipi iki `it`i kırdı, `formatEvrakTarihi` ithali kaldırıldı, 36 `it` korundu), `teknik-mimari.md` §7.2ae Aidatlar "PDF özeti" ve Gelir-Gider "süzgeç özeti" hücreleri → Sonnet-A (orta); Koşu G: devir yok. Fable bulguları — Koşu F: Excel defterinin başlığında süzgeç satırı yok (orta → K-G109-15), aidat özet etiketleri iptali söylemiyor (düşük → K-G109-16), kabul ölçütündeki "numstat 13 yol" izlenmeyen yeni dosyayı sayamaz (düşük, ölçüt dersi); Koşu G: `teknik-mimari.md`de üç bayat cümle (§7.2ae Gelir-Gider hücresi, §9.7 G99 cümlesi, §7.2ae Aidatlar özet hücresi) — kartlar belgeleri yasakladığından Sonnet'ler engellere yazdı, Fable belge commit'inde düzeltti. Dersler: `git diff --numstat` yalnız izlenen yolları sayar — yeni dosya `git status --porcelain` `??` satırıyla, devirler numstat'a eklenerek ölçülür; "CSV'de süzgeç satırı" türünden çıktı iddiası `csvIndir` / `baslikSatirlariUret` çağrılarına karşı ölçülür (CSV hiçbir ekranda tablo dışında satır taşımaz, D4); tarih tipli Excel hücresine metin yazılamaz — eksik son tarih boş hücre, "Belirtilmemiş" yalnız ekran / PDF / kopya raporunda (K-G109-13 sonucu).

## 6. Koşu 0 — Doğrulama turu (Fable, 2026-10-14; "çalışıp çalışmadığını kontrol et")

**Ortam:** HEAD `7af1c24f` + plan onay kaydı; yerel Supabase 2.116.0 (`db reset` → seed), `docker restart supabase_edge_runtime_anaokulu`,
`npm run build` (tsc 0) → `vite preview` 4173; tarayıcı turu Playwright MCP (Chromium) ile; kurucu `demo-mudur@ornek.local`, veli
`demo-veli@ornek.local`. Yazdırma noktaları `window.print` yerine konan sayaçla ölçüldü: sayaç, o anda DOM'daki `[data-print-area]`
sayısı ve içeriği, `document.title`; ardından `afterprint` tetiklenip başlığın geri yüklendiği ve alanın kalktığı doğrulandı.
İndirilen dosyalar `.playwright-mcp/g109-kosu0/` altında (gitignore), Excel'ler ExcelJS ile geri okundu (sayfa adı, başlık satırları,
`numFmt`, hücre tipleri, Türkçe karakter).

### 6.1 e2e dışa aktarma spec'leri

`npx playwright test --config=e2e/playwright.config.ts e2e/analitik.spec.ts e2e/gelir-gider.spec.ts e2e/platform-export.spec.ts
e2e/veri-disa-aktarma.spec.ts e2e/ogrenci-ice-aktar.spec.ts e2e/personel-ice-aktar.spec.ts e2e/kayit-belgesi-pdf.spec.ts
e2e/aidat-kalemler.spec.ts` → **12 passed (1,5 dk)**; `e2e/kura-kabul.spec.ts` → **1 passed (13,5 s)**. Toplam 9 spec, 13 test, 13/13 yeşil.

### 6.2 Tarayıcı turu — spec §2.1'deki 16 nokta

| # | Ekran · düğme | Rol | Sonuç | Kanıt |
|---|---|---|---|---|
| 1 | `/reports/analytics` 4 blok "Excel'e aktar" | kurucu | ✓ 4 dosya indi; her sayfada başlık 2 satır (blok adı + dönem), tablo başlığı donmuş (`ySplit` 4), tarih hücresi `dd.mm.yyyy`, sayılar `#,##0.##`, Türkçe karakter temiz | `analitik-1…4-*.xlsx` |
| 2 | `/finance/analytics` "Excel'e aktar" | kurucu | ✓ `gelir-gider-defteri_2025-11-01_2026-10-14_2026-10-14.xlsx`, 3 sayfa (Gelir/Gider/…), başlık 3 satır (okul · dönem · kampüs), tarih/sayı tipli; başarı toast'ı "Defter indirildi." | `finans-*.xlsx` |
| 3 | `/documents` Evrak Özeti: "Raporu Yazdır" · "Excel İndir" · "Filtrelenenlerin Tümüne Eksik Evrak Yazısı (3)" · "Filtrelenenler için EK-1 yazdır (3)" · "… Öğrenci Bilgi Formu yazdır (3)" | kurucu | ✓ Excel `evrak-raporu_2026-10-14.xlsx` (başlık 4 satır: rapor adı · okul · filtre · tarih); 4 yazdırma: sayaç 1, tek alan, başlık "Evrak Raporu — 14.10.2026" / "Toplu Veli Tebligatı — …" / "Acil Durumlarda Başvuru Formu — Demo Anaokulu — …" / "Öğrenci Bilgi Formu — …"; `afterprint` sonrası başlık geri, alan 0 | tur dökümü |
| 4 | `/documents` satır "Eksik Evrak Yazısı" → tebligat modalı "Yazdır / PDF" | kurucu | ✓ sayaç 1, başlık "Veli Tebligatı — Elif Demir — 14.10.2026"; alan modal açıkken DOM'da kalır (modal-kapsamlı, `DialogContent` `print:hidden` — G19 A3), modal kapanınca kalkar | tur dökümü |
| 5 | `/health` "Listeyi Yazdır" · "Excel İndir" | kurucu | ✓ yazdırma başlık "Yemekhane ve Revir Listesi — 14.10.2026"; Excel `saglik-listesi_2026-10-14.xlsx` 7 kolon, Türkçe karakterler temiz | `saglik-*.xlsx` |
| 6 | `/health` satır "… sağlık kartını yazdır" (3 düğme) | kurucu | ✓ sayaç 1, başlık "Sağlık Kartı — Can Yılmaz — 14.10.2026", yalnız o öğrencinin kartı | tur dökümü |
| 7 | `/transport?sekme=soforler` "Excel İndir" | kurucu | ✓ `sofor-listesi_2026-10-14.xlsx` (10 kolon; şoför tarih alanları boş — seed) | `soforler-*.xlsx` |
| 8 | `/children` "Acil Durum Listesi" | kurucu | ✓ sayaç 1, başlık "Acil Durum İletişim Listesi — 14.10.2026", tablo 4 kolon (öğrenci/sınıf/kişi/telefon), alan sonrası 0 | tur dökümü |
| 9 | `/lottery/applications` Aday Kartı "Excel'e Aktar" · "Yazdır" | kurucu | ⏭ seed'de 2027-2028 döneminde kura/başvuru YOK — düğmeler render edilmez; akış `kura-kabul.spec.ts` ile (1/1 yeşil) kapsanır | §6.1 |
| 10 | `/lottery/results` "Tutanağı İndir" · "Denetim ekini indir" | kurucu | ⏭ aynı neden ("Bu dönemde kura yok"); tutanak üretimi (`lottery-report` EF) onay akışında `kura-kabul.spec.ts` ile | §6.1 |
| 11 | `/children/:id` Aidat → "Makbuz PDF" | kurucu | ✓ (yerel sınırla) EF makbuzu üretti, imzalı URL yeni sekmede açıldı; yerel yığında EF'in `SUPABASE_URL=http://kong:8000` olması nedeniyle sekme `chrome-error://` (ana makine "kong" tarayıcıdan çözülmez — `aidat-kalemler.spec.ts`/`kayit-belgesi-pdf.spec.ts` dosya başı yorumlarında belgeli, spec'ler adresi düzelterek indirmeyi 12/12 içinde kanıtlıyor; canlıda EF'in URL'si herkese açık adrestir) | tur dökümü |
| 12 | `/children/:id` Evraklar → "Formu hazırla" → "Yazdır" · "PDF üret ve kaydet" → "Üretilen belgeler → İndir" | kurucu | ✓ form yazdırma sayaç 1, başlık "Acil Durumlarda Başvuru Formu — Elif Demir — 14.10.2026"; "PDF üret ve kaydet" sonrası listede 2 "İndir" düğmesi; indirme #11'deki yerel sınırla aynı (e2e `kayit-belgesi-pdf` ile kanıtlı) | tur dökümü |
| 13 | `/announcements` Pano → "İncele / Yazdır" → İncele "Yazdır" (seed'de duyuru yoktu; şablondan bir duyuru yayınlandı) | kurucu | ✓ sayaç 1, başlık "Duyuru — Aylık Aidat ve Eğitim Ücreti Ödeme Hatırlatması — 14.10.2026"; İncele sekmesi açıkken alan DOM'da kalır (önizleme = çıktı, bilinçli) | tur dökümü |
| 14 | `/reminders/manual` kayıt seç → taslak → "Yazdır / PDF" | kurucu | ✓ sayaç 1; **belge adı "Evrak Hatırlatması — Elif Demir"** — ekran ödeme (aidat) hatırlatması: **bulgu F1** | tur dökümü |
| 15 | Resmî Yazı modalı (`/health` satır) "Yazdır / PDF" | kurucu | ✓ sayaç 1, başlık "Sağlık Bilgi Formu — Can Yılmaz — 14.10.2026"; alan modal açıkken kalır (modal-kapsamlı) | tur dökümü |
| 16a | `/settings/kayit/kvkk` "Okul Veri Paketi" → "Paketi indir" | kurucu | ✓ `okul-veri-paketi_demo-anaokulu_2026-10-14.xlsx` 35 sayfa (Kapak + 34), toast "Okul veri paketi indirildi." | `okul-veri-paketi_*.xlsx` |
| 16b | `/settings/hesabim` "Verilerim" | kurucu | ⏭ kart görünmez — demo kurucunun `staff_members` kaydı yok (tasarım: yalnız `staff_members.user_id = auth.uid()`); `settings-profile.test.tsx` + `veri-disa-aktarma.spec.ts` kapsar | — |
| 16c | `/staff` satır "Veri paketini indir" → ConfirmDialog "İndir" | kurucu | ✓ `personel-veri-paketi_demo-ogretmen_2026-10-14.xlsx` (+ JSON), toast "Personel veri paketi indirildi." | `personel-veri-paketi_*.xlsx` |
| 16d | `/children/import` · `/staff/import` "Şablonu indir" | kurucu | ✓ `ogrenci-sablonu_2026-10-14.xlsx`, `personel-sablonu_2026-10-14.xlsx` | dosyalar |
| 16e | Veli portalı `/portal/parent/onaylar` "Excel olarak indir" · "JSON olarak indir" | veli | ✓ `veri-paketi_2026-10-14.xlsx` + `veri-paketi-2026-10-14.json` (dosya adı ayracı farklı — **not F3**) | dosyalar |
| 16f | Veli portalı `/portal/parent/gelisim` "… gelişim raporunu yazdır" | veli | ✓ ayrı pencere açıldı, pencere içinde `print` 1 kez, başlık "Gelişim Raporu — 01.09.2026 – 30.09.2026 — 14.10.2026", gövde rapor metni | tur dökümü |
| 16g | MFA kurtarma kodları "Yazdır" | — | ⏭ MFA kurulumu gerektirir; `tests/features/kurtarma-kodlari.test.tsx` kapsar | — |
| P | Platform Okullar / Talepler / Denetim "Excel'e aktar" | platform | ✓ `platform-export.spec.ts` (1/1) | §6.1 |

Konsol: tur boyunca hata/uyarı 0 (`.playwright-mcp/console-*.log` 1 satır, bilgi).

### 6.3 Bulgular

| # | Önem | Bulgu | Karar |
|---|---|---|---|
| F1 | düşük (metin) | `features/reminders/messages.ts` `taslak.belgeAdi` → "Evrak Hatırlatması — {isim}"; `/reminders/manual` gecikmiş **aidat** hatırlatmasıdır — hem `document.title` (PDF dosya adı) hem çıktının antet satırı yanlış belge adı taşıyor | **Koşu B'ye kart (T7b, Sonnet-A):** "Ödeme Hatırlatması — {isim}"; `reminders-manual.test.tsx` anahtarı kullandığından iddia değişmez; dosya CRLF |
| F2 | düşük (bilgi) | `evrak-ozet.tsx` Excel'inde "En Yakın Son Tarih" sütunu metin (`'13.11.2026'`), tarih tipi değil (sıralama/filtre Excel'de metin gibi davranır) | K-G109-4 (kart içi düğmeler değişmez) — rapora not; ayrı iş |
| F3 | düşük (bilgi) | Veli veri paketi: Excel `veri-paketi_<tarih>.xlsx`, JSON `veri-paketi-<tarih>.json` (ayraç tutarsız; `parent-portal/api.ts`) | ayrı küçük iş; G109 kapsamı dışı |
| F4 | yerel sınır | İmzalı depolama URL'leri yerel EF'te `http://kong:8000` ana makinesiyle üretilir (tarayıcıdan çözülmez) — canlıda yok; e2e spec'leri adresi düzeltir | değişiklik yok |
| F5 | bilgi | Analitik İletişim/Finans Excel'lerinde hesaplanamayan ölçütler (bülten/duyuru okunma oranı, başvuru/kontenjan) boş hücre | tasarım gereği (null → boş) |
| F6 | ölçüm notu | Giriş formunda `getByLabel('Şifre')` tutmadı; `getByRole('textbox', { name: 'Şifre (zorunlu)' })` / `helpers/giris.ts` `sifreAlani` gerekir — Koşu E e2e kartına not | — |

**Sonuç:** var olan dışa aktarma / yazdırma noktalarının tamamı çalışıyor; yalnız F1 düzeltme gerektiriyor (metin). Plan dosya
listesi ve kabul ölçütleri değişmedi (F1 yeni küçük kart; kullanıcıya raporlandı).

### 6.4 Koşu B tarayıcı turu (Fable, 2026-10-15; önizleme 4173 + yerel Supabase, kurucu; `window.print` sondası + `afterprint`; dosyalar `.playwright-mcp/g109-kosu-b/`)

| Ekran | Yerleşim (ölçülen) | Menü | Excel / CSV | PDF sondası | Kapalı tetik |
|---|---|---|---|---|---|
| `/fees` | [Planlar][Dışa aktar][Fatura Üret] ✓ | 3 öğe | `aidat-listesi_2026-10-15.xlsx`: 4 başlık satırı, donmuş sütun başlığı (`ySplit` 6), Vade `dd.mm.yyyy`, Tutar/Ödenen/Kalan `#,##0.00`; CSV BOM `ef bb bf` + `;` + CRLF, `5000,00` | "Aidat Listesi — 15.10.2026"; özet Toplam 15.000,00 ₺ · Ödenen 5.000,00 ₺ · Kalan 10.000,00 ₺; 9 sütun; sonra alan 0, başlık geri, **odak tetiğe döndü (T5c)** | — |
| `/attendance/history` | [Dışa aktar][Bugünkü Yoklama] — spec'e aykırı → T7c (Koşu C'de düzeltildi) | 3 öğe | `yoklama-cizelgesi_2026-10-15.xlsx` (Lale; giriş/çıkış boş — seed) | "Yoklama Çizelgesi — 15.10.2026", "Sınıf: Lale · Tarih: 15.10.2026", 5 durum sayısı | sınıf seçilmeden disabled + "Önce bir sınıf seçin" ✓ |
| `/children` | [Öğrenci Ekle][Excel'den içe aktar][Dışa aktar] — spec'e aykırı → T8b (Koşu C'de düzeltildi) | 4 öğe (ayraç + "Acil Durum Listesi (yazdır)") | `ogrenci-listesi_2026-10-15.xlsx`: Ad Soyad · Doğum Tarihi · Yaş `#,##0` · Sınıf · Birincil Veli · Durum · Fotoğraf Rızası — **telefon/e-posta yok** | "Öğrenci Listesi — 15.10.2026", Toplam öğrenci 3; acil öğe "Acil Durum İletişim Listesi — 15.10.2026" (ekranın kendi alanı, 4 sütun) | arama "zzz…" → disabled + "Dışa aktarılacak kayıt yok" ✓ |
| `/staff` | [İçe aktar][Dışa aktar][Personel Ekle] ✓ | 3 öğe | `personel-listesi_2026-10-15.xlsx`: Ad Soyad · Görev · Varsayılan Vardiya · Pzt…Cuma · Durum — **telefon/e-posta yok** (grep `@`/telefon 0) | "Personel Listesi — 15.10.2026", Toplam personel 3 · Bugün izinli 0 | — |

Görsel: `fees-menu-acik.png`, `children-menu-acik.png`, `staff-menu-koyu.png` (koyu tema `.dark`). Toast yok. Kapsam dışı bulgu
(G109 öncesi): `/children` arama sonucu boşken genel boş-durum metni ("Henüz öğrenci kaydı yok…") gösteriliyor — süzgeç sonucu boş
durumu için ayrı metin ayrı iş.

### 6.5 Koşu C tarayıcı turu (Fable, 2026-10-15; aynı sonda; dosyalar `.playwright-mcp/g109-kosu-c/`)

| Ekran | Yerleşim (ölçülen) | Excel | PDF sondası | Not |
|---|---|---|---|---|
| `/attendance/history` (T7c) | [Bugünkü Yoklama][Dışa aktar] ✓ | ✓ | "Yoklama Çizelgesi — 15.10.2026" ✓ | — |
| `/children` (T8b) | [Excel'den içe aktar][Dışa aktar][Öğrenci Ekle] ✓ | ✓ | "Öğrenci Listesi — 15.10.2026" ✓ | — |
| `/classes/:id` (Lale) | [Düzenle][Sınıfı Sil][Dışa aktar] ✓ | `sinif-listesi-lale_2026-10-15.xlsx` + CSV; "Filtre: Eğitim yılı: 2026-2027 · Vardiya: Öğle" | "Sınıf Listesi — Lale — 15.10.2026", Mevcut 1 / Kapasite 20 | 'Vardiya' → 'Grup' (Koşu D T10b) |
| `/transport` | [Dışa aktar][Güzergah Ekle] ✓; Şoförler sekmesinde tetik 0 ✓ | `servis-listesi_2026-10-15.xlsx` (şoför telefonu dosyada — spec D7 izinli, ekranda maskesiz) | "Servis Listesi — 15.10.2026", Güzergâh 1 / Taşınan 1 | — |
| `/leave` | [Dışa aktar][İzin Talebi Oluştur] ✓ | `izin-listesi_2026-10-15.xlsx` (10 sütun; tarihler `dd.mm.yyyy`, Gün `#,##0`) | "İzin Listesi — 15.10.2026", Bekleyen 1 | — |
| `/calendar` | [Dışa aktar][Yeni Etkinlik] ✓ | `etkinlik-listesi_2026-10-15.xlsx` | 4 etkinlik, Kaynak Okul/MEB; "Tür: Veli Toplantısı" süzgeci → 1 kayıt; Resmi Tatil sekmesi boş → disabled + "Dışa aktarılacak kayıt yok" | ilk ziyarette 20 s'de tetik görünmedi, ikincide 4 s'de hazırdı (MEB paneli sorguları) — not |
| `/ozet/ogretmen` | tek eylem ✓ | `ogretmen-ozeti_2026-10-15.xlsx` | "Öğretmen Özeti — 15.10.2026", "Tarih: 15.10.2026"; 'Atanmamış' satırı; Görevde 1 / Bekleyen mazeret 1 | — |
| `/ozet/veli` | tek eylem ✓ | `veli-ozeti_2026-10-15.xlsx` (6 satır; "%67"; "—") | "Veli Özeti — 15.10.2026" | — |

Görsel: `classes-menu-acik.png`, `calendar-menu-acik.png`, `veli-ozeti-menu-acik.png`. Toast yok.

### 6.6 Koşu D tarayıcı turu (Fable, 2026-10-15; aynı sonda; dosyalar `.playwright-mcp/g109-kosu-d/`)

| Ekran | Yerleşim (ölçülen) | Excel / CSV | PDF sondası | Not |
|---|---|---|---|---|
| `/guardians` (kurucu) | tek eylem ✓; Kişiler sekmesinde tetik 0 ✓ | `veli-listesi_2026-10-15.xlsx` + CSV (telefon/e-posta/adres bilinçli — yalnız kurucu, denetim kaydı önce) | "Veli Listesi — 15.10.2026", 7 sütun, Toplam veli 2; portal etiketi "Davet yok" / "Portalda" | denetim kaydı `data.exported` Koşu E T18 e2e'de ölçülür; ilk sayfa boş + devamı varken tetik → T16b |
| `/finance/analytics` | [Gelir Ekle][Gider Ekle][Dışa aktar][Kalemler] ✓ (eski düğmenin konumu) | Excel `gelir-gider-defteri_2025-11-01_2026-10-15_2026-10-15.xlsx` (eski iki sayfalı defter, ad aynı); CSV `gelir-gider-defteri_2026-10-15.csv` | "Gelir-Gider Defteri — 15.10.2026", antet 'Merkez', Filtre '01.11.2025 – 15.10.2026', özet Gelir 7.700,00 ₺ · Gider 11.810,00 ₺ · Net -4.110,00 ₺; 12 sütun | başlık 'Tutar (₺)' + hücre '1.800,00 ₺' → ₺ iki kez → T17b |
| `/classes/:id` (T10b) | — | — | "Filtre: Eğitim yılı: 2026-2027 · Grup: Öğle Grubu" ✓ | — |

Görsel: `guardians-menu-acik.png`, `finance-menu-acik.png`. Toast yok. Not: `e2e/gelir-gider.spec.ts` bu koşudan sonra kırmızı
(`excel-aktar` tetiği ve 'Defter indirildi.' bildirimi kalktı) — Koşu E T18 günceller; kapanış e2e'si E sonrası koşulur.

### 6.7 Kapanış turu (Fable, 2026-10-15; `VITE_GOOGLE_GIRIS=1` bayraklı build, önizleme 4173, kurucu)

koyu tema `.dark` (fees / guardians / finance: tetik ve menü token renkleri tutarlı; `*-koyu-menu.png`) · 375 px (fees / children / staff: başlık eylemleri iki satıra sarar, yatay kaydırma yok — içerik 366 px; menü öğeleri ekran içinde; `*-375-menu.png`) · yazdırma: alan yalnız `window.print()` çağrısı sürerken DOM'da (çağrı dönünce kalkar, başlık `afterprint` ile geri gelir) — emülasyon ekran görüntüsü bu yüzden alınamaz; sonda içinde alan + başlık ("Aidat Listesi — 15.10.2026") doğrulandı, çağrı sonrası alan 0 / gövde işareti 0 / başlık geri; dosyalar `.playwright-mcp/g109-kapanis/`.

### 6.8 Koşu F + G turu (Fable, 2026-10-15; `VITE_GOOGLE_GIRIS=1` bayraklı build, önizleme 4173, kurucu)

Öğrenciler `/children`: 3 satırlık listede uymayan arama → "Aramaya uyan öğrenci yok" + "Arama ya da süzgeçleri değiştirin." + "Süzgeci temizle"; başlıkta "Öğrenci Ekle" kaldı, genel boş metin yok, Dışa aktar tetiği kapalı ("Dışa aktarılacak kayıt yok"); temizleyince 3 satır ve boş arama kutusu (`children-bos-arama.png`) · Aidatlar `/fees` yazdırma sondası: alan 1, gövde işareti 1 → 0, belge adı "Aidat Listesi — 15.10.2026", özet "Toplam tutar (iptal hariç) 15.000,00 ₺ · Ödenen (iptal hariç) 5.000,00 ₺ · Kalan (iptal hariç) 10.000,00 ₺" (3 fatura), eski etiket yok; canlı iptal sınaması: bekleyen 5.000 ₺ fatura "Faturayı iptal et" ile iptal edilince özet 10.000 / 5.000 / 5.000 ₺, tablo 3 kayıt + "İptal" durumu (K-G109-8/16); `afterprint` başlığı geri getirdi · Gelir-Gider `/finance/analytics`: gider araması 'kırtasiye' (7 → 1 satır) → PDF anteti "Filtre: 01.11.2025 – 15.10.2026 · Gider süzgeci: Arama: 'kırtasiye'"; Excel geri okuma (ExcelJS): süzgeçli dosyada iki sayfada da dördüncü başlık satırı "Gider süzgeci: Arama: 'kırtasiye'", tablo başlığı altıncı satırda, dondurma altıncı satırın altında; süzgeçsiz dosyada üç başlık satırı, tablo beşinci satırda; dosya adı `gelir-gider-defteri_2025-11-01_2026-10-15_2026-10-15.xlsx` (`defter-suzgecli.xlsx`, `defter-suzgecsiz.xlsx`) · Evrak `/documents` "Excel İndir": "En Yakın Son Tarih" hücresi tarih (`dd.mm.yyyy`, 2026-11-14; `evrak-raporu.xlsx`) · Veli paketi JSON adı tarayıcıda ölçülmedi (birim testi `veri-paketi_2026-10-02.json` pinler); dosyalar `.playwright-mcp/g109-kosu-fg/`.

## 7. Açık kalemler ve 🔒 kullanıcı adımları

**Kullanıcı kararları (2026-10-15, AskUserQuestion; uygulama Koşu F `5e6ef806` ve Koşu G `5a3d66dd`):**
1. Aidat PDF özeti iptal edilmiş faturaları saymaz → **K-G109-8** "İptal faturalar özete girmesin" (TF1; satır düzeyi ekranla aynı) ve etiketler bunu söyler → **K-G109-16** "Etiketlere not eklensin" (TG2: "Toplam tutar (iptal hariç)" · "Ödenen (iptal hariç)" · "Kalan (iptal hariç)").
2. Boş listede kapalı tetiğin nedeni yalnız `title` ipucunda → **K-G109-9** "Olduğu gibi kalsın" (ekranın boş-durum mesajı bağlamı veriyor; değişiklik yok).
3. Gelir-Gider süzgeç özeti dönem + dolu defter süzgeçleri (gelir / gider ayrı: grup, kalem, arama) → **K-G109-10** "Süzgeçler de başlıkta yazılsın" (TF2; PDF anteti) ve Excel defterinin başlığına da aynı satır → **K-G109-15** "Evet, Excel başlığına da eklensin" (TG1; süzgeç yoksa satır yok). CSV hiçbir ekranda tablo dışında satır taşımaz (D4).
4. Fable'ın beş kararı (cihaz saati, "Grup: Sabah Grubu", "Veriler yüklenemedi", `mfa_gerekli` yönlendirmesiz, Öğrenciler hata metni) → **K-G109-11** "Hepsi kalsın".
5. `/children` arama/süzgeç sonucu boşken ayrı boş durum ("Aramaya uyan öğrenci yok" + "Süzgeci temizle") → **K-G109-12** "Şimdi düzeltelim" (TF3).
6. Koşu 0 notları F2 (evrak Excel'inde "En Yakın Son Tarih" tarih tipi) ve F3 (veli paketi JSON adı `veri-paketi_<tarih>.json`) → **K-G109-13** "Şimdi düzeltelim" (TF4). Sonuç: son tarihi olmayan öğrencide Excel hücresi boş tarih hücresidir — eski G45 P4 "Belirtilmemiş" metni ekran / PDF / kopya raporunda kalır, tarih hücresine metin yazılamaz.
7. Yayın → **K-G109-14** "Koşular bitince dev'e push + yayın PR'ı": yerel `dev` 22 commit ile `origin/dev`e push edildi (`b533e113..5a3d66dd`, 2026-10-15); yayın PR'ı **#138** (dev→main) açıldı, bu belge commit'i de aynı PR'dadır; CI koşusu `38762011341` (push) + PR koşusu PR sayfasında; birleştirme KULLANICI ONAYIYLA, deploy Actions (`saas-deploy.yml`) ile → **BİRLEŞTİ ve CANLIDA 2026-10-15:** PR CI koşusu `38762156391` yeşil (31 dk 53 s), merge commit `deba999c` (kullanıcı kararı "CI yeşil olunca birleştir ve yayına al"), deploy `38766943498` yeşil 12/12 adım (3 dk 11 s); kimliksiz duman: `/`, `/login`, `/hukuki/gizlilik` 200 ve canlı tembel parçalarda sürüm metinleri ("Aramaya uyan öğrenci yok", "(iptal hariç)", "Gider süzgeci", menü öğeleri) doğrulandı; 🔒 kimlikli duman kullanıcıda

**🔒 Kullanıcı adımları (yayın ve sonrası):**
- Yayın PR'ının birleştirilmesi (dev→main) kullanıcı onayıyla; deploy Actions ile; yayın sonrası kimlikli duman: bir liste ekranından Excel / CSV / PDF raporu.
- Gerçek yazıcı ve iOS Safari ile PDF raporu dumanı (bir liste ekranından "PDF raporu (yazdır)": antet, tablo, altbilgi, sayfa kesmeleri).
- MFA'lı (TOTP) kurucu hesabıyla Veliler dışa aktarımı: aal1 oturumda `mfa_gerekli` uyarısı, doğrulama sonrası dosya + `audit_log` `data.exported` kaydı.
- Türkçe yerelli Excel'de bir CSV'nin tek tıkla açıldığının teyidi (`;` ayraç + BOM), bir Excel dosyasında para hücrelerinin `#,##0.00` göründüğü ve Gelir-Gider Excel'inde süzgeçli indirmede dördüncü başlık satırı.
