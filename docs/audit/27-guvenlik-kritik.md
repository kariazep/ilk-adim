# G27 · Güvenlik Düzeltmeleri — Tur 1: KRİTİK — Kapanış Raporu

> **KAPANIŞ ŞERHİ 2026-08-21:** §3c/§6'daki "prod'da kapandı DEĞİLDİR" durumu ARTIK GEÇERLİ
> DEĞİLDİR — bu turun düzeltmeleri 2026-08-18'de G29 toplu entegrasyonuyla canlıya çıktı
> (PR #97 → PR #98, `main` = `e23707b`, "G11–G28 serisi canlıya"; saas-deploy SUCCESS).
> §3c'nin dört `has_function_privilege` sorgusu bugün yeniden koşulursa beklenen sonuç
> "hepsi kapalı"dır. Gövde tarihsel kayıt olarak DEĞİŞMEDİ.

**Tarih:** 2026-08-18 · **Dal:** `feat/g27-guvenlik-duzeltmeleri` (taban `2924780`, uç `5ce2ea9`, 4+1 commit)
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md` · **Plan:** `docs/plans/27-guvenlik-kritik.md`
**Kapsam (kullanıcı talimatı):** yalnız KRİTİK bulgular + K2 kararıyla kapsama alınan #5.

---

## 1. Sır sızıntısı kontrolü — SIZINTI YOK

Kartın "önce bunu yap" adımı gereği ilk iş kontrol edildi. 09 raporu Alan 1 (Sır yönetimi)
birinci elden kanıtlı temizdir: git geçmişinde `.env` yok, üretim paketinde `service_role`
sıfır, Gemini anahtarı yalnız sunucuda. Bulgu #15'teki değer Supabase CLI'nin herkeste aynı
olan belgelenmiş yerel demo anahtarıdır — gerçek sır değildir. **Anahtar iptali/yenilemesi
gerekmemiştir.** Bu turda ayrıca doğrulandı: build sonrası `apps/web/dist` içinde
`service_role` araması 0 eşleşme (aşağıda §4).

## 2. Kapatılan bulgular

| Bulgu | Önem | Çözüm | Commit |
|-------|------|-------|--------|
| #1 — `finalize_media_row` + `delete_media_row` `anon`'a açık (`SECURITY DEFINER`, RLS atlanır, iç yetki kontrolü yok) | KRİTİK | `revoke execute ... from anon;` ×2 — yeni migration `20260823100000_g27_medya_anon_revoke.sql` | `15902c4` |
| #5 — `invoice_status_recompute(uuid)` `anon`+`authenticated`'a açık (aynı kök neden) | ORTA (K2 kararıyla kapsamda) | `revoke execute ... from anon, authenticated;` — aynı migration | `15902c4` |

Migration içeriği, Opus onaylı hotfix `fix/g09-medya-anon@676052e`'nin **birebir kopyasıdır**
(başlık yorumu + iki revoke) + K2 eki. `create or replace` yok — fonksiyon gövdelerine
dokunulmadı; idempotent revoke her ortamda güvenle koşar. Kök neden yorumda belgelidir:
`PUBLIC` sözde-rolü ile `anon` ayrı grantee'lerdir; hosted Supabase default-privilege
mekanizması yeni fonksiyona `anon` grant'ı basar, `create or replace` bu ACL'i korur.

Bekçi testi: `supabase/tests/database/75_g27_medya_acl.sql` — 7 assert
(`has_function_privilege`: medya ×2 anon=false + service_role ×2 true; invoice anon=false,
authenticated=false, service_role=true). Amaç geçmişi kanıtlamak değil, yetkinin gelecekte
yeniden açılmasını yakalamaktır.

## 3. Doğrulama — her düzeltmenin kanıtı (kart ilkesi)

**a) Yerel pgTAP:** scratchpad kopyası yöntemiyle (Hyper-V port çözümü, 55xxx; depo
`config.toml`'una dokunulmadı, kopya iş sonunda silindi) `supabase db reset` yeni
migration'ı hatasız uyguladı; `supabase test db` → **Files=75, Tests=3386, PASS**
(taban 74/3379 + yeni 1/7).

**b) Yerel-yeşil ≠ prod-kapalı ayrımı (kritik nokta):** yerel imajda hosted
default-privilege mekanizması yoktur; revoke'lar yerelde no-op'tur. Yerel testin yeşil
olması prod'un kapandığını GÖSTERMEZ. Tek geçerli kanıt prod katalog sorgusudur:

**c) Prod salt-okunur katalog kanıtı (2026-08-18, `has_function_privilege`, dört kontrol):**

| Kontrol | Bugünkü sonuç |
|---------|---------------|
| `anon` → `finalize_media_row(...)` | **true — AÇIK** |
| `anon` → `delete_media_row(uuid,uuid,uuid)` | **true — AÇIK** |
| `anon` → `invoice_status_recompute(uuid)` | **true — AÇIK** |
| `authenticated` → `invoice_status_recompute(uuid)` | **true — AÇIK** |

(`service_role` yolları: her iki fonksiyonda true — EF/DEFINER yolları korunuyor.)

Bu beklenen tablodur: migration prod'a uygulanmadı (K1 gereği hotfix de bekletildi).
**Kapanış-sonrası doğrulama komutu:** aynı dört sorgu — merge+deploy sonrası hepsinin
`false` dönmesi gerekir. Sorgu metni migration dosyasının atıflarıyla plan §Faz 3'tedir.

**d) İşlev bozulmadı kanıtı:** depoda `invoice_status_recompute`'u çağıran tek yer
`record_payment` gövdesidir (son tanım `20260812120000_g20_lokasyon_rpc_damga.sql:1135`,
çağrı `:1271`) ve `security definer` olduğundan revoke'tan etkilenmez; `apps/web`'de
`.rpc('invoice_status_recompute')` çağrısı yoktur (Opus + Sonnet ayrı ayrı doğruladı).
Rapor #5'in "cancel_invoice da çağırır" ifadesi depoda doğrulanamadı — `cancel_invoice`'ın
4 tanımının hiçbiri bu fonksiyonu çağırmıyor; migration yorumu buna göre düzeltildi
(düzeltme turu 1, `5ce2ea9`).

**e) Frontend kapısı:** `npm run build` hatasız, lint temiz, bundle **259.42/260.00 KB**
(tabanla birebir — frontend'e dokunulmadı), `dist`'te `service_role` 0 eşleşme.

**f) Anti-kalıp taraması:** migration'da yorum-dışı `create` 0; `from public;` ile biten
revoke 0; toplam 3 revoke ifadesi; imzalar kaynak migration'larla karakter-karakter aynı.

## 4. İnceleme zinciri

Plan Fable'da yazıldı (kullanıcı onayı + K1/K2 kararları 2026-08-18). Opus görev kartını
üretti; Sonnet Faz 1+2'yi uyguladı; Opus 15 maddelik listeyle bizzat denetledi →
1 ÖNEMSİZ bulgu (yorumda kanıtlanmamış `cancel_invoice` çağrı iddiası) → düzeltme turu 1
(`5ce2ea9`, yalnız yorum/mesaj metni; SQL ve assert sayısı değişmediğinden yerel yığın
yeniden koşulmadı — 75/3386 geçerli) → **NİHAİ ONAY, açık madde yok**.

## 5. Kullanıcı kararları (2026-08-18)

- **K1 — hotfix push'u BEKLET:** `fix/g09-medya-anon@676052e` şimdi push edilmedi.
  Sonuç: **KRİTİK delik CANLIDA AÇIK kalmaya devam ediyor** — kapanma, G27 zinciri
  merge+deploy olduğunda (veya hotfix ileride push edildiğinde) gerçekleşir ve §3c
  sorgusuyla doğrulanır. Damga notu: hotfix ileride prod'a uygulanırsa g20-g26
  merge'ünde `supabase db push --include-all` gerekebilir (Aşama 16 dersi).
- **K2 — #5 kapsama alındı:** aynı migration'da üçüncü revoke olarak kapandı.

## 6. Durum ve sonraki adım

Bu tur "zincire düzeltme eklendi" durumundadır — **"prod'da kapandı" DEĞİLDİR** (§3c).
Push/PR yapılmadı (toplu push politikası). Kartın SIRA kuralı gereği durulmuştur:

- **YÜKSEK turu KULLANICI ONAYINDA:** #2+#7 (depolama kovalarına MIME beyaz listesi;
  `org-logos` public varyantı dahil), #3+#9+#16 (Sentry scrub — CSP düzeltmesinden ÖNCE,
  ikisi tek görevde), #4 (🔒 parola politikası + sızmış-parola koruması — panel adımı,
  kod değişikliği yok).
- Kalan ORTA (#6, #8, #10) ve DÜŞÜK (#11-#13) bulgular sonraki turlarda.

## Kapsam dışı bulgular

Yok — Sonnet ve Opus ayrı ayrı beyan etti; kapsam kilidi (`git diff --stat` = yalnız
izinli dosyalar) her iki turda da doğrulandı.
