# 55 — Ayarlar Yeniden Tasarımı Kapanış Raporu

**Tarih:** 2026-09-08 · **Dal:** `dev` (feature dalı AÇILMADI; 7 yerel commit, push YOK).
**Spec:** `docs/superpowers/specs/2026-09-06-g55-ayarlar-yeniden-tasarim-design.md` (KARAR-016..023)
**Plan:** `docs/superpowers/plans/2026-09-08-g55-ayarlar-yeniden-tasarim.md` (5 dalga, 18 görev)
**Dağıtım:** her dalga bir `fable-opus-sonnet` iş akışı koşusu (Opus böler → Sonnet-A ‖ Sonnet-B →
Opus denetler). Beş dalganın beşi de **tur 0'da kabul** aldı; düzeltme turu gerekmedi.
**Kanıt kaynakları:** Opus denetim raporları (komut + çıktı), Fable'ın kendi koşuları (tsc, lint,
vitest, build, bundle, pgTAP), Playwright tarayıcı turu (yerel preview, açık/koyu × 1280/375).

## §1 Kapsam ve kararlar

Owner için 11 sekmelik tek yatay şerit olan Ayarlar sayfası, beş gruplu iki seviyeli rota
ağacına dönüştürüldü (`/settings/<grup>/<sayfa>`, Türkçe dizinler). Gruplar: Okul · Kayıt ve
Onaylar · Günlük İşleyiş · Abonelik ve Destek · Hesabım. H1 = grup adı; grup tavanı 5 (kalıcı
kural, teknik-mimari.md §9.4 md.12).

Kullanıcı kararları (spec sonundaki "Alınan kararlar"): yaklaşım B (grup rotaları; A önerilmişti,
B seçildi ve bedeli bilinerek kabul edildi), 12 URL değişiminin veriden üretilmesi (KARAR-023),
`org.privacy` = owner + admin (KARAR-019), denetim izi ve KVKK kısıtlı fatura/tahsilat
görünürlüğünün yeni dar `org.audit` anahtarına taşınıp yalnız owner'da kalması (KARAR-022),
teslimin 5 dalgada ve güvenlik yüzeyinin (Dalga 4) ayrı onayla yapılması.

Plan onayı 2026-09-08 ("Onaylıyorum", D-1..D-7 dahil); Dalga 4 onayı aynı gün ayrıca alındı
("Dalga 4'ü onaylıyorum").

## §2 Teslim

| Dalga | Commit | İçerik | Dosya |
|---|---|---|---|
| Plan | `c137539c` | Uygulama planı | 1 |
| 0 | `b1515ddd` | Rota sözleşmesi `ayar-rotalari.ts` (metinsiz, eager) + `ayar-gruplari.ts` (metinli, lazy); bekçi testleri (a)-(g); kart-basligi globu `**` ve eşik yeniden ölçümü | 7 |
| 1 | `2c9ed59d` | 12 sayfa yeni adreslerde (`routes/settings/<grup>/`), 12 eski adres kalıcı yönlendirme (`search`+`hash`+`:id` korunur), grup kökü yönlendirmesi, guards.tsx muafiyet listesi veriden, 7 derin bağlantı `sayfaRotasi(...)`, e2e duman | 57 |
| 2 | `c4e41778` | Kabuk: breadcrumb (mobil "‹ Ayarlar"), H1 = grup adı, grup şeridi (≤5 pill) + sayfa şeridi (≤3 alt çizgi), `/settings` ana sayfası (`AyarHub`), öğretmen/muhasebe doğrudan Hesabım | 20 |
| — | `0fcd8d6a` | İş akışı betiği: sahiplik eşleşmesi mutlak yol ve açıklama ekine dayanıklı (11 yanlış-pozitif bulgu kapandı) | 1 |
| 3 | `6002564e` | `KatlanirBolum` ui bileşeni + showcase; "Bu sayfada" listesi; KVKK/Profil/Evrak sayfa içi kompaktlık; çıpa ile gelince katlı bölüm otomatik açılır; Evrak satırları varsayılan kapalı | 29 |
| 4 | `2b113386` | Migration `20260908100000_g55_org_audit.sql`; pgTAP 43/70/72/73/74; permissions.ts; KVKK ekranında erişim kayıtları bölümü yalnız `org.audit`; belgeler | 16 |

Toplam (plan ve docs hariç): 88 dosya, +4025 / −1875 satır.

Guard ağacı değişmezi (spec §6.2) korundu: `/settings/hesabim/profil` ve eski `/settings/profile`
`RequireStaff` DIŞINDA (veli + muhasebe erişimi sürüyor); `/settings` ana sayfası
`RequireStaff` içinde, `RequireNotAccounting` dışında; diğer 10 sayfa + destek detay + grup
kökleri + 11 eski yol `RequireNotAccounting` içinde. Tek `Outlet` layout rotasına geçilmedi.

## §3 Ölçümler

| Ölçüm | Önce (G55 öncesi) | Sonra (Dalga 4) |
|---|---|---|
| İlk yükleme JS (gzip, `check:bundle`) | 242.22 KB | 243.87 KB (+1.65; `ayar-rotalari.ts` eager — router/guards/topbar/zil tüketiyor) · bütçe 260 KB |
| vitest | — | 287 dosya / 5502 test yeşil |
| pgTAP (`supabase test db`) | 107 dosya / 5380 test | 107 dosya / 5385 test (+5, `43_role_can.sql`) |
| kart-basligi-paritesi öz-test eşiği | 77 (tek seviyeli glob) | 80 (`**` glob; 12 taşınan dosya + 3 yeni) |
| `tsc --noEmit` / `eslint` | — | 0 hata / temiz |
| Ayar arama dizini | 38 kayıt | 39 kayıt (evrak 3 kaydı 3 ayrı çıpaya bağlandı) |

Bundle artışı tek kalemde açıklanır ve bütçenin yüzde 94'ünde kalır; Ayarlar sayfaları hâlâ
tamamı lazy.

## §4 Doğrulama

**Yönlendirmeler (Dalga 1):** 12 eski adres + `/settings/okul` grup kökü gerçek tarayıcıda
(Playwright MCP, owner oturumu) gezildi; hepsi yeni adrese düştü, `?arama=x#cipa` korundu.
Playwright e2e dosyası (`e2e/ayarlar-yonlendirme.spec.ts`) yazıldı; koşulması için yerel
Edge Functions'ın ayrıca başlatılması gerekti (`functions serve`), ayrıntı §6.

**Görsel tur (Dalga 2-3):** açık/koyu × 1280/375 — 5 grup, 11 sayfa, ana sayfa. Sayfa
şeridinde 1 px dikey kaydırma çubuğu bulundu ve Dalga 3'te kapatıldı (`overflow-y-hidden`).
Çıpa ile gelince katlı bölümün açılıp kaydırılması gerçek tarayıcıda doğrulandı.

**Dalga 4 (güvenlik yüzeyi):**
- Yerel DB'de üç kapı doğrulandı: `role_can('admin','org.privacy')=t`, `role_can('admin',
  'org.audit')=f`, `role_can('owner','org.audit')=t`; `invoices_kisit_kapisi` ve
  `payments_kisit_kapisi` `qual`'ı `'org.audit'`; `get_audit_entries` gövdesi `org.audit` içeriyor.
- Opus, migration'daki `role_can` gövdesini `20260816100000` ile ve `get_audit_entries`
  gövdesini `20260822120000` ile `diff` aldı: role_can'de tek hunk (org.privacy satırı + yeni
  org.audit satırı), get_audit_entries'te yalnız KAPI 4 ve bir yorum satırı.
- pgTAP: 73 C12 (#28) / C16 (#32) ve 74 #58 admin negatifleri kaynakta AYNEN negatif (`git diff`
  ile doğrulandı) — bunlar artık `org.audit`'in kalıcı bekçisidir. 70 admin `save_legal_text`
  pozitife döndü (dosya sonuna taşındı, final sigorta 6 → 7); 72 admin `retention_policies`
  görür (0 → 2), `save_retention_policy`/`get_retention_summary` `lives_ok`, plan(184) sabit.
- Tarayıcı: owner `/settings/kayit/kvkk` — "İşlem ve Erişim Kayıtları" VAR, `#ayar-erisim-
  kayitlari` ile gelince otomatik açılır, RPC boş-durum döner. Admin (yerel demo hesabın rolü
  geçici olarak `admin` yapıldı, sonra `owner`'a döndürüldü): sayfa açılır, yetkisiz durumu YOK,
  hukuki metin düzenleyici yazılabilir, erişim kayıtları bölümü ve "Bu sayfada" girdisi YOK,
  `ayar-erisim-kayitlari` DOM'da yok. Bildirim zilindeki KVKK bağlantısı yönetici için artık ölü
  uç değil.
- Admin turunda görülen `get_pending_counts` 400 (`gecersiz_girdi`) Dalga 4'e ait DEĞİL:
  elle rol değiştirilen hesabın lokasyon ataması yoktu (`current_location_ids` boş), RPC'nin
  KAPI 4 girdi denetimi bunu reddediyor. Gerçek admin hesapları davet akışında lokasyon alır.

## §5 Kalıcı bekçiler (bu görevle eklenen/güçlendirilen)

- `tests/features/ayar-rotalari-bekci.test.ts` (a)-(g): sözleşme bütünlüğü, grup tavanı 5,
  izin/herkes kuralı, eski literal taraması (blok-yorum durum makinesi ile), arama dizini ↔
  sözleşme ↔ DOM çıpası (dar izin dahil), e2e duman senkronu.
- `tests/features/kart-basligi-paritesi.test.ts`: `**` glob + "en az 80 dosya" öz-testi
  (boş-glob sahte-yeşili G35'te yaşanmıştı).
- `tests/features/ayar-gruplari.test.ts`: rol bazında görünür grup/sayfa (admin 10 sayfa).
- `tests/routes/settings-privacy.test.tsx`: admin (bölüm YOK, `fetchAuditEntries` çağrılmaz) ve
  owner (bölüm VAR) ayrı `it`ler.
- pgTAP 43 (+5), 73 C12/C16, 74 #58 — `org.audit`'in DB bekçileri; 95 G40 grant paritesi yeşil.
- `e2e/ayarlar-yonlendirme.spec.ts` — 12 çift + grup kökü (CI e2e manuel tetikli).

## §6 Kapsam dışı bulgular (DÜZELTİLMEDİ — ayrı iş)

1. **Tüm e2e spec'lerinde şifre alanı bulucusu kırık.** `getByLabel('Şifre', { exact: true })`
   mevcut Playwright ile eşleşmiyor (erişilebilir ad "Şifre (zorunlu)"). CI e2e yalnız
   `workflow_dispatch` ile koştuğundan fark edilmemiş. G55 yalnız kendi spec'inde
   `getByRole('textbox', { name: /^Şifre/ })` kullandı; `davet-giris`, `iletisim`, `muhasebe` vb.
   dosyalar dokunulmadı. Öneri: ortak `girisYap()` yardımcısı + tek düzeltme commit'i.
2. **Destek sayfası mobilde** "Yeni destek talebi" düğme metni taşıyor (G37 kökenli).
3. `apps/web/src/components/layout/nav-items.ts:172` bayat `SettingsTabs` yorumu (bileşen
   Dalga 2'de silindi; dosya G55 kapsamında yasaklıydı).
4. `apps/web/src/features/privacy/api.ts:673` ve `features/privacy/messages.ts:338` bayat
   "yalnız owner, org.privacy" yorumları (`get_audit_entries` kapısı artık `org.audit`).
5. `settings-privacy.test.tsx` ve `attendance-alerts` testlerinde `configure({ defaultHidden:
   true })` Testing Library sıkılığını düşürüyor.
6. `components/ui/katlanir-bolum.tsx` başlık yorumu localStorage'dan söz ediyor; bileşen
   localStorage kullanmıyor (yalnız yorum).
7. `supabase/tests/database/43_role_can.sql` yeni 5 assert'in mesaj biçemi karışık (`GECER`
   ASCII, diğerleri Türkçe karakterli) — kozmetik.
8. KVKK sayfasında "Bu sayfada" listesi `ayar-riza-tarihcesi` çıpasını çocuk seçilmemişken de
   gösteriyor; bölüm yalnız çocuk seçiliyken render edildiğinden tıklama o durumda boşa düşer.
   Öneri: liste `childId`'ye göre süzülsün (Dalga 3 D-4 kalıbı).

## §7 Açık kalemler ve 🔒 kullanıcı adımları

- 🔒 **Push kararı:** toplu-push politikası gereği 7 commit yerelde. Kullanıcı "şimdi push et"
  derse `dev`'e push; `main` merge (dev → main PR, merge commit) yalnız kullanıcı onayıyla.
- 🔒 **Prod migration:** `20260908100000_g55_org_audit.sql` prod'a yalnız Actions ile
  (dev → main merge'inde) uygulanır; elle uygulanmaz. Uygulandığında yöneticiler KVKK sayfasına
  girebilir, hukuki metin yayımlayabilir, saklama süresi yazabilir; denetim izi ve kısıtlı
  fatura/tahsilat görünürlüğü owner'da kalır.
- Canlıya çıkınca 3 oturumlu duman: owner (`/settings` ana sayfa, 5 grup), admin (`/settings/
  kayit/kvkk` açılır, erişim kayıtları yok), muhasebe (`/settings` → Hesabım'a düşer).
- §6'daki 8 bulgu için ayrı görev(ler).

## §8 Dersler

- **`as const satisfies` + döngü:** `as const` daraltılmış kayıt dizisi üzerinde isteğe bağlı
  alanlara döngüyle erişmek tsc hatası verir; sözleşmenin yanına genişletilmiş
  `const ROTALAR: readonly AyarRotasi[] = AYAR_ROTALARI` kopyası tutmak çözüm (Dalga 0).
- **Literal taraması yorumlara takılır:** eski rota literali bekçisi çok satırlı JSX yorumunda
  yanlış pozitif verdi; blok-yorum durum makinesi eklendi (Dalga 1).
- **İş akışı betiği yol normalizasyonu:** Sonnet raporları mutlak Windows yolu ve " (git rm —
  silindi)" eki döndürebiliyor; sahiplik denetimi buna dayanıklı olmalı (`0fcd8d6a`).
- **Yerel e2e için Edge Functions ayrı süreç:** `supabase start` sonrası `functions serve`
  başlatılmadan `create-organization` 503 döner; e2e koşusundan önce kontrol listesine alınmalı.
- **DB reset oturumu düşürür:** `db reset` sonrası tarayıcıdaki oturum geçersiz; tur öncesi
  yeniden giriş gerekir. Elle rol değiştirilen hesaplarda lokasyon ataması olmadığı için
  lokasyon-kapılı RPC'ler `gecersiz_girdi` verir — bu, ürün hatası değildir.
- **Güvenlik yüzeyi en sonda, ayrı onayla:** Dalga 0-3 tamamen davranış-nötr kaldı (izin
  matrisi değişmedi), Dalga 4 tek migration'da ve kendi bekçileriyle geldi; geri alma SQL'i
  başlıkta.
