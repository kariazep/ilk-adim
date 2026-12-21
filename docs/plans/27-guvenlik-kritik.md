# G27 Plan — Güvenlik Düzeltmeleri · Tur 1: KRİTİK

**Tarih:** 2026-08-18 · **Kart:** `docs/gorev-kartlari/G27-guvenlik-duzeltmeleri.md`
**Kaynak rapor:** `docs/audit/09-guvenlik-denetimi.md`
**Oturum kapsamı (kullanıcı talimatı):** YALNIZ KRİTİK bulgular. Bitince dur, raporla, onay bekle.

---

## Sır sızıntısı kontrolü — SONUÇ: SIZINTI YOK

Kartın "önce bunu yap" adımı gereği ilk kontrol edildi. Rapor Alan 1 (Sır yönetimi)
birinci elden kanıtlı temiz:

- Git geçmişinde `.env` yok (yalnız iki `.env.example` izlenmiş).
- Üretim paketinde (`dist/`) `service_role` metni sıfır kez; gömülü tek JWT rolü `anon`.
- Gemini anahtarı yalnız sunucuda (`Deno.env.get`); fonksiyon kodlarında sabit sır yok.
- Bulgu #15 (e2e yardımcısındaki anahtar) Supabase CLI'nin herkeste aynı olan
  belgelenmiş yerel demo anahtarıdır — gerçek sır değil, rapor "değişiklik önerilmiyor" der.

**Anahtar iptali/yenilemesi GEREKMİYOR.** `.gitignore` ve ortam değişkeni yapısı zaten doğru.

---

## KRİTİK bulgu envanteri — tek madde

| # | Bulgu | Durum |
|---|-------|-------|
| 1 | `finalize_media_row` + `delete_media_row` fonksiyonları `anon` rolüne açık — `SECURITY DEFINER` oldukları için RLS'i atlar, içlerinde hiçbir kimlik/rol kontrolü yok. Kimliksiz istemci sahte medya satırı yazabilir/silebilir, `audit_log`'a istenen kişi adına sahte kayıt düşürebilir. | **CANLIDA AÇIK** (prod `pg_proc.proacl` ile 2026-08-12'de yeniden doğrulandı) |

Raporda başka KRİTİK yok. **KULLANICI KARARI (2026-08-18, K2):** #5
`invoice_status_recompute` (ORTA, aynı kök neden) bu oturumun kapsamına ALINDI —
rapor §4'ün "aynı migration'da doğal" önerisi uygulanır. İmza: `public.
invoice_status_recompute(uuid)`; tanım `20260801110000_payments_overdue.sql:28`,
aynı desen hatası `:65-66` (yalnız `from public` revoke, `anon`/`authenticated` açık
kalmış). Çözüm: `revoke execute ... from anon, authenticated;` — çağıran RPC'ler
(`record_payment`, `cancel_invoice` vb.) `SECURITY DEFINER` olduğundan etkilenmez
(rapor #5 çözüm sütunu).

---

## Faz 0 — Belge keşfi (TAMAMLANDI, konsolide bulgular)

**Kaynaklar (okundu):**
- `docs/audit/09-guvenlik-denetimi.md` §1 bulgu #1, §4, §5 (kök neden), §3 madde 2 (doğrulama yöntemi)
- Hotfix commit `676052e` (`fix/g09-medya-anon` dalı, main=4695810 tabanlı, **Opus onaylı**):
  - `supabase/migrations/20260812180000_g09_medya_anon_revoke.sql` — 2 revoke ifadesi,
    idempotent, fonksiyon gövdesine dokunmaz, ayrıntılı kök-neden başlık yorumu
  - `supabase/tests/database/53_medya_acl.sql` — 4 assert'lik pgTAP katalog bekçisi
    (`has_function_privilege`: anon=false ×2, service_role=true ×2)
- Migration konvansiyonu: tarih öneki + başta "GERİ ALMA" yorumu
  (örnek: `20260816110000_g24_uyari_tarama.sql:68-72`)
- pgTAP konvansiyonu: `NN_gNN_ad.sql`, son dosya `74_g26_erisim_logu.sql` → sıradaki **75**
- Zincir durumu: `feat/g26-kvkk-duzeltmeleri` ucu `2924780`, son migration
  `20260822130000_g26_erisim_log_saklama.sql` → yeni damga **20260823100000**

**İzinli API'ler / kalıplar:**
- `revoke execute on function public.<ad>(<imza>) from anon;` — hotfix'teki birebir imzalarla
- pgTAP: `has_function_privilege(rol, 'imza', 'execute')` + `is(..., false/true, 'mesaj')`

**Anti-kalıplar (YASAK):**
- `create or replace function` KULLANMA — ACL'i korur, gereksiz; hotfix bilinçli olarak
  yalnız revoke yazar. Fonksiyon gövdesine dokunulmaz.
- Yalnız `revoke from public` YETMEZ — kök neden budur: `PUBLIC` sözde-rolü ile `anon`
  ayrı grantee'dir. Revoke her zaman `anon` (ve gerekiyorsa `authenticated`) adıyla açık yazılır.
- Yerel şema durumuna bakıp "prod kapandı" HÜKMÜ VERME — yerel imajda hosted
  default-privilege mekanizması yok, revoke yerelde zaten no-op. Tek kanıt prod katalog sorgusu.
- Prod'a migration'ı elden UYGULAMA — yalnız Actions (CLAUDE.md kuralı). Salt-okunur
  katalog sorgusu serbest.
- Raporda olmayan konuda refactor YOK (kart kuralı).

---

## Faz 1 — Dal + taşıma (Sonnet)

**Ne yapılacak:**
1. `feat/g27-guvenlik-duzeltmeleri` dalını `feat/g26-kvkk-duzeltmeleri` ucundan (2924780) aç.
2. Bu plan dosyasını (`docs/plans/27-guvenlik-kritik.md`) ilk commit olarak işle.
3. Migration: `676052e`'deki `20260812180000_g09_medya_anon_revoke.sql` içeriğini
   **`supabase/migrations/20260823100000_g27_medya_anon_revoke.sql`** adıyla KOPYALA.
   - İçerik birebir korunur (2 revoke + başlık yorumu); başlığa tek not eklenir:
     "Bu dosya `fix/g09-medya-anon@676052e` hotfix'inin g27 zinciri ikizidir;
     idempotent olduğundan hotfix prod'a ayrıca uygulanmış olsa bile güvenle koşar."
4. K2 eki — aynı migration dosyasının SONUNA (ayrı yorum bloğuyla, rapor #5 atfıyla):
   `revoke execute on function public.invoice_status_recompute(uuid) from anon, authenticated;`
   GERİ ALMA yorumuna karşılığı eklenir (grant satırları). `create or replace` YOK.
5. Test: `676052e`'deki `53_medya_acl.sql` içeriğini
   **`supabase/tests/database/75_g27_medya_acl.sql`** adıyla KOPYALA (4 assert) ve
   K2 için 3 assert EKLE: `invoice_status_recompute(uuid)` → anon=false,
   authenticated=false, service_role=true. `plan(7)` olarak güncellenir.

**KAPSAM:** yalnız bu iki yeni dosya + plan dosyası. Başka dosyaya dokunulmaz.

**Doğrulama listesi:**
- [ ] `git diff --stat` yalnız 3 dosya gösteriyor (plan + migration + test)
- [ ] Migration'da `create` ifadesi YOK, yalnız `revoke` (grep ile kanıtla)
- [ ] Fonksiyon imzaları `20260807140000_media_db_cifti.sql`'dekiyle birebir aynı

---

## Faz 2 — Yerel doğrulama (Sonnet koşar, Opus denetler)

**Ne yapılacak:**
1. Yerel Supabase yığınında migration + tam pgTAP süiti
   (Hyper-V port çözümü: scratchpad kopyası 55xxx portları — G26 Bölüm 1 devri).
2. `apps/web` içinde `npm run build` (+ varsa lint) — frontend'e dokunulmadı ama
   kartın kabul kriteri gereği koşulur, çıktı gösterilir.
3. Build sonrası `dist/` içinde `service_role` araması → sıfır eşleşme (kart kabul kriteri).

**Doğrulama listesi:**
- [ ] pgTAP: 75 dosya, 3379+7 = 3386 assert yeşil (medya 4 + K2 invoice 3)
- [ ] `npm run build` hatasız; bundle bütçesi aşılmadı (260 KB sınırı)
- [ ] `dist/` içinde `service_role` = 0 eşleşme

---

## Faz 3 — Prod kanıtı + kapanış raporu (Opus denetim, Fable rapor)

**Ne yapılacak:**
1. Salt-okunur prod katalog sorgusu (Supabase MCP `execute_sql`, SELECT-only):
   `select has_function_privilege('anon', 'public.finalize_media_row(uuid,uuid,uuid,text,text,uuid,text,text,boolean,boolean)', 'execute'), has_function_privilege('anon', 'public.delete_media_row(uuid,uuid,uuid)', 'execute');`
   → Beklenen: migration prod'a HENÜZ uygulanmadığı için `true,true` (açık hâlâ canlıda).
   Bu sonuç rapora "kapanış prod'a uygulanınca bu sorgu `false,false` dönmeli —
   doğrulama komutu budur" notuyla yazılır.
2. Kapanış raporu: `docs/audit/27-guvenlik-kritik.md` —
   bulgu, çözüm, doğrulama yöntemi (kart ilkesi: "her düzeltme için doğrulama yaz"),
   sır-sızıntısı-yok tespiti, kullanıcı karar noktaları, YÜKSEK turunun bekleme durumu.
3. Yerel commit'ler (Türkçe, Conventional: `fix(guvenlik): ...` + `docs(guvenlik): ...`,
   Claude trailer). Push YOK (toplu push politikası).
4. DUR — kullanıcıya raporla, YÜKSEK turu için onay bekle (kart SIRA kuralı).

**Doğrulama listesi (nihai):**
- [ ] Prod sorgu sonucu rapora işlendi (kapanış-sonrası doğrulama komutuyla birlikte)
- [ ] Rapor docs/audit/ altında, kartın KRİTİK maddesi "kapatıldı (zincirde)" olarak işaretli
- [ ] Anti-kalıp taraması: yeni migration'da `create or replace` yok,
      `from public`-yalnız revoke yok (grep kanıtı raporda)

---

## Kullanıcı kararları (2026-08-18 — ONAYLANDI)

**K1 — Hotfix push'u: BEKLET.** Kullanıcı kararı: `fix/g09-medya-anon@676052e` şimdi
push EDİLMEYECEK, ileride yapılacak. Sonuç: canlıdaki delik G27 zinciri merge+deploy
olana (veya hotfix ileride push edilene) dek AÇIK kalır — kapanış raporuna bu durum
açıkça yazılır. ⚠ Damga notu geçerliliğini korur: hotfix ileride prod'a uygulanırsa
g20-g26 merge'ünde `supabase db push --include-all` gerekebilir (Aşama 16 dersi).

**K2 — #5 `invoice_status_recompute`: KAPSAMA ALINDI.** Faz 1 madde 4-5'e işlendi
(aynı migration'da üçüncü revoke + 3 pgTAP assert'i).

---

## Roller (üç katmanlı protokol)

Fable: bu plan + nihai rapor. Opus: görev kartı dağıtımı, Faz 2-3 denetimi.
Sonnet: Faz 1-2 dosya işleri. Eş zamanlı en çok 3 ajan.
