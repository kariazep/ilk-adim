# İLK ADIM yerel Windows geçişi — ana yol haritası (Y0–Y10)

> **For agentic workers:** Bu yol haritası CLAUDE.md "Orkestrasyon" bölümüne göre yürütülür: Fable aşama planlarını ve
> görev kartlarını yazar, kabul kapılarını koşar, commit atar; kod yalnız `fable-opus-sonnet` iş akışındaki Sonnet'lerde
> yazılır (`Workflow({scriptPath: "<depo kökü>/.claude/workflows/fable-opus-sonnet.js", args})`). Her aşamanın görev
> düzeyindeki planı o aşama başlarken `writing-plans` ile yazılır ve kullanıcı onayına sunulur (ilk ikisi: Y0 ve Y2 planları
> bu belgeyle birlikte). Adımlar `- [ ]` ile izlenir.

**Goal:** Çok kiracılı web SaaS İLK ADIM PORTAL'ı, tek okulun tek bilgisayarında çalışan, verisi yerelde kalan, tek tıkla
güncellenen Windows masaüstü uygulaması "İLK ADIM"a tek seferde tam sürüm olarak dönüştürmek.

**Architecture:** Mimari 1 — "aynı motor, masaüstü gövde": SQL iş kuralları + RLS + pgTAP güvenlik ağı korunur; Electron
kabuğu, gömülü PostgreSQL 17 + PostgREST, yerel ağ geçidi ve Supabase taklit katmanı (deneme temeli, K-YW-44). Sıra: önce
kırmadan kalkanlar (abonelik, platform, web yüzeyleri), sonra tek yönetici dönüşümü (ekranlar, sonra veritabanı), sonra
masaüstü çekirdeği ve yerel karşılıklar, en son dağıtım/yedek, görünüm, pilot.

**Tech Stack:** React 19 + Vite + Tailwind v4 (korunur) · Electron 45.2.3 · electron-builder 26.18.1 + electron-updater
6.8.12 · theseus PostgreSQL 17.11.1 (kırpılmış) · PostgREST 16.5 · pgTAP 1.3.3 (test) · pdf-lib 1.17.1 + fontkit ·
drand-client 1.4.2 · Node `crypto` (AES-256-GCM, scrypt) · NSIS kullanıcı başına · GitHub Actions (Windows koşucusu, taslak
sürüm) — paket onayları ürün deposu için Y6'da yeniden alınır (K-YW-19 onayı yalnız `spike/` içindi).

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` (K-YW-1…54; kullanıcı onayı 2026-11-11).
Kaynaklar: sentez `docs/superpowers/specs/2026-11-08-yerel-windows-arastirma/g-sentez-final.md` (§4 söküm, §8 yol haritası),
envanter `…/b-web-bulut-abonelik-envanteri.md` (§7 abonelik dosya listesi), deneme raporu
`docs/superpowers/specs/2026-11-11-yerel-windows-deneme-raporu.md`.

## Global Constraints

- CLAUDE.md süreci değişmez: Fable proje kodu yazmaz; her görev `fable-opus-sonnet` ile dosya yoluyla; görev başına kabul
  ölçütü; yalnız `dev` + `main`; her ayrı iş kendi commit'i; push yalnız aşama kapanışında; silmeden ve yeni paket eklemeden
  önce sorulur (silme listeleri aşama planının onayında gösterilir); `.env`/anahtarlara dokunulmaz.
- Tasarım belgesi daraltmaları (Y0'da CLAUDE.md'ye işlenir): `main`'e birleştirme yalnız sürüm teslimi anında, yayım hattı
  K-YW-52 (Actions taslak sürüm, kullanıcı yayımlar); hukuki metin değişikliği kullanıcı onayı ister (K-YW-53, hukukçu yok);
  gerçek okul verisi ev bilgisayarında yalnız acil durum kipinde ve Claude oturumu kapalıyken açılır (K-YW-51).
- Veri göçü YOK (K-YW-2); canlı site ve Supabase prod Y0'da kapanır (K-YW-14); tek seferde tam sürüm (K-YW-16); yapay
  zekâ, SMS, otomatik hata gönderimi kalkar (K-YW-50); gelişim raporları modülü kalkar (K-YW-17); veli kanalı kalkar
  (K-YW-8); imzasız dağıtım (K-YW-7′); kullanıcı başına kurulum (K-YW-43); veri kökü `C:\ProgramData\IlkAdim` (K-YW-20).
- Söküm ilkeleri (sentez §4.2) bağlayıcı: "önce karşılığını kur, sonra sök"; her söküm kendi commit'inde yeşil (bekçiler
  ve `plan()` aynı işte, eşikler gerekçeyle); sahte-yeşile dikkat (üyelik/veri fikstürleri korunur); söküm öncesi "çağıran
  son gövdeler" taraması kabul ölçütünde; `teknik-mimari.md` aynı commit'te.
- İşlev gövdeleri migration metninden DEĞİL yerel Docker yığınının kataloğundan (`pg_get_functiondef`; Y0 dökümü) alınır.
- Yeni migration damgası dizindeki en büyük damgadan (bugün `20261020130000`) büyük; başta geri alma yorumu; `not in`
  alt sorgu yasak (migration-not-in-guard); fonksiyon yaratan migration G40 üçlü revoke'u yazar.
- Satır numaralı atıf yasak (G107); arayüz metni i18n anahtarıyla; tasarım sistemi token'ları değişmez (K-YW-11).
- Web bağımlılıkları geçiş boyunca dondurulur (K-YW-12): yalnız güvenlik yaması ya da sökümün gerektirdiği değişiklik;
  masaüstü paketleri Y6'da, kalan web paketleri Y7 sonunda tek bağımlılık koşusuyla (`bagimlilikKosusu: true`).

## Review Focus

Tasarım belgesinin ima ettiği ama tek bir görevin testinin örtmediği beş başarısızlık biçimi; her biri sahibi aşamanın
kabul kapısına yazıldı:

1. **Güncelleme veriyi bozar** (eski sürüm → yeni sürüm, migration yarıda kalır) → Y8 kabul: eski → yeni güncelleme turu
   gerçek veri kümesiyle, öncesinde zorunlu yedek, sonrasında satır sayımı birebir.
2. **Yedek geri yüklenemez** (parola değişmiş, kurtarma anahtarı kaybolmuş, dosya bozuk) → Y8 kabul: üç kipte prova (yeni
   kurulum "Yedekten kur", yerinde geri yükle, acil durum kipi) + yanlış anahtar / bozuk dosya için anlaşılır hata.
3. **Disk şifrelemesi okunamaz ya da yanlış okunur** (sağlık ekranları yanlış yere kilitlenir ya da hiç kilitlenmez) → Y6
   ilk görevi: okuma yolu sanal makinede BitLocker açık / kapalı / okunamıyor üç durumda ölçülür; Y8 KVKK listesi.
4. **Bilgisayar kapanırken PostgreSQL bozuk kapanır** → Y6 kabul: Windows oturum kapatma / yeniden başlatma sırasında
   etkileşimli oturumdan kapanış (T8) ve sonraki açılışta kurtarma (DK-9 yeniden).
5. **Sahte yeşil** (söküm sırasında üyelik satırı silinir, negatif testler boş kümeden geçer; eşik bekçileri körlemesine
   düşürülür) → Y2–Y5 her koşu kabulünde: `insert into memberships` sayısı değişmez, `plan()` değişimleri gerekçeli,
   eşik değişikliği yorumla.

---

## 1. Aşama tablosu

"Koşu" = `fable-opus-sonnet` iş akışının bir çalıştırılması (Opus böler, iki Sonnet yazar, Opus denetler). Tahminler
sentez §8.1'den uyarlandı; Y1 gerçek: 19 koşu (tahmin 3–4'ün çok üstünde; sanal makine altyapısı beklenmiyordu). Y1
TAMAMLANDI; Y0 Y1'den sonra koşuyor (geçiş kararı denemeden sonra verildi).

| Aşama | Önce bitmesi gereken | Koşu (TAHMİN) | Kabul kapısı (tasarım §14) | Silme listesi (onayda gösterilir) | 🔒 / kural |
|---|---|---:|---|---|---|
| **Y0 Hazırlık** | — | 0 (Fable + kullanıcı) | planlar onaylı; §19 + §1 + CLAUDE.md geçiş notu; katalog dökümü; iş akışları kapalı, prod gizlileri silinmiş; G117 kapanış raporu | — | 🔒 K-YW-14 adım 1–5 (Y2 başlangıcı adım 1–2'ye bağlı); CLAUDE.md geçiş bloğu |
| **Y2 Abonelik sökümü** | Y0 (adım 1–2) | 5 | abonelik kalıbı kodda 0 (geçmiş migration'lar hariç; bekçi); 4 tablo yok; pgTAP + vitest + e2e yeşil; eşikler gerekçeli | `features/subscription` 12 dosya, 2 rota, 3 admin rotası, `trial-emails` EF + yml + 2 şablon, 7 pgTAP, ~14 vitest, 2 e2e, 23 işlev, 4 tablo | CLAUDE.md G105 kuralı kalkar; teknik-mimari §6 |
| **Y3 Platform ve web yüzeyleri** | Y2 | 6 (gerçek 11; ✅ 2026-11-17) | son-gövde taraması bilinen kalıntı listesi hariç boş; `/admin`, destek, platform duyuruları, kayıt/şifre/Google/Turnstile/MFA, halka açık sayfalar, hız sınırlayıcı, yapay zekâ ve SMS yok; testler yeşil | `/admin` 13 sayfa + `features/platform-admin` 51 dosya + 32 `admin_*` işlevi; destek 2 tablo; `ai-assistant`, `manage-support`, `manage-mfa`, `accept-invite`, `platform-admin`, `public-prereg`, `lottery-verify`, `health` EF'leri; `rate_limits`; pgTAP 20/66/133/134 + 16 platform dosyası (gerçekleşen: `accept-invite` Y4'e [K-Y3-2], `lottery-verify` kalır [K-Y3-1] — §2 Y3 kapanış notu) | CLAUDE.md G91, G110, çok kiracılılık — kalktı 2026-11-17; Sentry hesabı kapatıldı 2026-11-17 (🔒) |
| **Y4 Tek yönetici — ekranlar** | Y3 | 9 (gerçek 15; ✅ 2026-12-06) | `ui:tara` temiz; 21 öğeli menü, 12 blok pano, 15 eylem; Görüşme Notları; testler yeşil; `frontend-design` devrede | veli portalı, öğretmen portalı kabuğu, muhasebe dalları (8 dosya), davet akışları, mesaj merkezi, gelişim raporları (tablo + RPC + ekranlar), rol rozetleri; 14 rol bağımlı e2e | CLAUDE.md "4 durum" → "3 durum + kilitli"; rol listesi |
| **Y5 Tek yönetici — veritabanı** | Y4 | 5 (gerçek 10; ✅ 2026-12-08) | pgTAP yeşil; parite bekçileri; yalnız `owner` üyelik; satır içi MFA kapıları yeniden yazılmış ve `mfa_dogrulanmis_faktor_var()` yok | 20 veli + 18 öğretmen politikası, `current_teacher_*` / `current_guardian_child_ids` yardımcıları, `invitations` (gerçekleşen: 38 politika, 21 işlev, `invitations` + `user_locations`, beş kolon — §2 Y5 kapanış notu; MFA kapıları yeniden yazılmadı, silindi [K-Y5-8]) | teknik-mimari §4, §5; CLAUDE.md "Tek okul", "Tasarım sistemi", rol satırı — 2026-12-08 |
| **Y6 Masaüstü çekirdeği** | Y5, Y1 | 7 (gerçek 9; ✅ 2026-12-11) | temiz sanal makinede kur → aç → kapat (oturum kapatma dahil); Türkçe kullanıcı adlı hesapta kullanıcı başına kurulum; tüm yönetici ekranları açılır; pgTAP gömülüde ≥ %95; köprüler; 127.0.0.1; veri kökü ASCII | — (spike klasörü taşıma bitince, onayla) | paket onayları (bağımlılık koşusu); ev bilgisayarı BitLocker durumu 🔒 |
| **Y7 Yerel karşılıklar** | Y6 | 7 (gerçek 10; ✅ 2026-12-16) | "bulut bekçisi" 0 iz; seçili Electron uçtan uca akışları yeşil; realtime kodu yok; kalan web paketleri yükseltilmiş | `netlify.toml`, `_headers`, `_redirects`, HSTS, paket bütçesi, Sentry/Turnstile izleri, giriş ekranı, 8 kova kodu | CLAUDE.md hesap/altyapı |
| **Y8 Dağıtım ve veri güvenliği** | Y7 | 6 (gerçek 12; ✅ 2026-12-23) | kurulum/güncelleme turu (eski → yeni, veri korunur); geri yükleme provası (3 kip, K-YW-51); KVKK 2018/10 listesi; `saas-deploy.yml`/`trial-emails.yml` yok; CI masaüstüne | `saas-deploy.yml`, `saas-e2e.yml` (uyarlanır), Docker/CLI pini kararı | 🔒 dağıtım deposu (2FA), ev PC BitLocker; VC++ lisans notu |
| **Y9 Görünüm** | Y4 | 3 | tasarım/kontrast bekçileri temiz; token değerleri DEĞİŞMEZ | — | — |
| **Y10 Pilot ve geçiş** | Y8, Y9 | 3 | teslim kapısı 9 madde (§14) | spike klasörü, sanal makine + ISO (onayla) | 🔒 BitLocker (okul PC), kalan hesap kapatmaları, `main`'e birleştirme (onayla); CLAUDE.md + teknik-mimari + README son hâli |
| **Toplam** | | **≈ 51** (aralık 42–64) | | | |

Y3–Y10 tahminleri aşama planı yazılırken görev listesiyle yeniden verilir; ilerleme §6'da güncellenir.

## 2. Aşama içerikleri (koşu düzeyinde)

### Y0 — Hazırlık (plan: `docs/superpowers/plans/2026-11-11-y0-hazirlik-plani.md`)

Fable görevleri + 🔒 kullanıcı adımları; Sonnet koşusu yok. Çıktılar: bu yol haritası + Y0/Y2 planları; `teknik-mimari.md`
§19 karar satırı ve §1 aşama tablosu; CLAUDE.md geçiş bloğu; canlı kapatma 🔒 kontrol listesi; katalog dökümü
(`docs/superpowers/specs/2026-11-12-y0-katalog-dokumu/`); G117 kapanış raporu; G113 dalga 2 / G115 süzme (§5). Kapanış:
`dev`'e toplu push.

### Y2 — Abonelik sökümü (plan: `docs/superpowers/plans/2026-11-11-y2-abonelik-sokumu-plani.md`)

| Koşu | Kart özeti | Kabul özeti |
|---|---|---|
| Y2-1 Arayüz kapıları | `RequireActiveSubscription`, `/subscription-expired`, pano/üst bant, `orgFeaturesQueryOptions` tüketicileri (17 dosya) → özellikler daima açık; `features/subscription` + 2 rota silinir; `abonelikMuaf` türetmesi kalkar; ilgili vitest/e2e/scripts/docs | tsc 0, vitest yeşil, `ui:tara` temiz; sunucu kapıları yürürlükte kalır |
| Y2-2 SQL + EF kapıları | tek migration: 70 dönemli + 11 kapı-2 blok katalog döngüsüyle, 12 kanonik dışı + 3 sessiz `effective_feature` + plan sınırı taşıyan işlevler açık gövdeyle; 9 tetikleyici, 3 storage politikası, 4 yardımcı işlev düşer; 10 EF'ten tarih süzgeci; pgTAP 139/19/26 silinir; `ef-abonelik-kapisi` silinir | katalogda `abonelik_`/`effective_feature`/`ozellik_yok` çağıran işlev 0; pgTAP tam yeşil |
| Y2-3 Platform abonelik yüzeyi + deneme hattı | 15 `admin_*` + `create_subscription_request` + 3 deneme işlevi düşer; 7 platform okuyucusu sadeleşir; `/admin/plans`, `/admin/requests`, `/admin/emails`; `platform-admin` EF eylemleri; `trial-emails` EF + yml + şablonlar; cron `scan-trial-notifications`; pgTAP 88/120/138, 133/134 sayımları | `admin_*` sayımı 45 → 30; cron etiket paritesi; vitest yeşil |
| Y2-4 Fikstürler + tablolar | 85 pgTAP dosyasında 110 `insert into subscriptions`; `seed.sql`; e2e `helpers/kurulum.ts`; `supabase/perf` 4 dosya; migration: ön denetim (başvuran işlev 0) + 4 tablo + politikalar + indeks; audit kataloğu 12 anahtar; pgTAP 25; G40 bekçisi listeleri; fikstür bekçisi eşiği | `memberships` ekleme sayısı değişmez; pgTAP tam yeşil; tablo 90 → 86 |
| Y2-5 Ortak paket + sözlükler + belgeler + bekçi | `abonelik.ts`, `features.ts` silinir; `permissions.ts`; 32 `messages.ts`; README'ler; teknik-mimari §6/§7.1/§11/§19; CLAUDE.md G105; `docs/route-redirects.md`; yeni `abonelik-kalinti-bekcisi.test.ts` | bekçi 0 (kod düzeyi), tam vitest + pgTAP + e2e yeşil |

Fable: `.claude/araclar/buyuk-tohum.sql` ve `zengin-tohum.sql` abonelik satırları Y2-4'ten önce (Fable aracı).

### Y3 — Platform ve web yüzeyleri (plan Y2 kapanışında yazılır)

Koşu adayları (sentez İP-3.1…3.6 + K-YW-50): (1) `use-imlecli-liste.ts` ortak yere + `/admin` ağacı ve
`features/platform-admin` + `platform-admin` EF + kalan 32 `admin_*` + pgTAP 133/134 + 16 platform test dosyası;
(2) destek talepleri + destek oturumu (`destek_yazma_bekci` her tabloda) + platform duyuruları + canlı yayın kanalı +
`use-organization.tsx` sanal üyelik/askı dalları; (3) kayıt, e-posta doğrulama, şifre sıfırlama, Google, Turnstile, MFA
(`mfa_aal2_kapisi` her tabloda, pgTAP 66; satır içi 6 işlev kapısı Y5'e dek `mfa_dogrulanmis_faktor_var()` sabit-`false`
kalıntısıyla; giriş ekranı Y7'ye dek kalır); (4) halka açık sayfalar (`/kura/:kod/takip`, `/dogrula`, `/on-kayit`;
`lottery-verify`, `public-prereg`, `health` EF; `lottery_public_*` işlevleri); (5) hız sınırlayıcı (`rate_limits`,
`rate_limit_hit/peek`, `request_ip`, `cleanup_rate_limits`, `_shared/rate-limit.ts`, pgTAP 20) + aynı işte
`log_organization_export`, `export_organization_pii`, `log_staff_export` yeniden; (6) yapay zekâ (`ai-assistant` EF, Google
anahtarı ayarı, günlük sayaç, Yardım Merkezi soru akışı) + SMS (`manage-attendance-alerts` Netgsm kısmı, `sms-guard`) +
otomatik hata gönderimi (Sentry SDK; `sentry-*` bekçileri) → K-YW-50. Kabul: son-gövde taraması boş; `pgtap-fikstur-eposta-
bekcisi` kalkar; CLAUDE.md G91/G110 kuralları kalkar (onayla). `abonelik-kalinti-bekcisi` izin listesindeki
`tests/routes/admin-organizations.test.tsx` girdisi dosya silinirken kalkar (Y2-5a Fable bulgusu: bayat izin bekçiyi kırmızıya çevirir).

> **Y3 kapanışı (2026-11-17) — yukarıdaki koşu adayları planlama kaydıdır; gerçekleşen (Y3 planı, on bir koşu):** altı aday on bir koşuya
> bölündü (Y3-1 + 1b, Y3-2b, Y3-2a, Y3-3, Y3-4a, Y3-4b, Y3-5a, Y3-5b, Y3-6, Y3-7). Karar farkları: **K-Y3-1** `/kura/:kod` töreni,
> `lottery-verify` `public` / `status` dalları ve `lottery_public_payload` / `lottery_public_status` Y7'ye dek KALIR (yalnız takip dalı ve
> `/dogrula` kalktı); **K-Y3-2** davet akışı (`accept-invite`, `/invite/:token`, davet şablonu) Y4'e; **K-Y3-3** ön kayıt modülünün tamamı
> (form, kuyruk, ayar, tablolar) Y3-3'te kalktı; **K-Y3-5 / K-Y3-6** Yardım Merkezi konu rehberi istemciye taşındı ve Sentry kodu söküldü
> (Y7'den öne çekildi — Y7 listesinde yalnız `_headers` CSP satırı, paketler ve `.env.example` blokları kalır); `request_ip` KALIR (dört
> çağıranı yaşıyor). Kabul: son-gövde taraması "bilinen kalıntı listesi hariç boş" (liste: Y3 planı "Y3 sonu beklenen" tablosu).
> **Y4 planı girdileri:** "boş form yazdır + Excel içe aktarma" (tasarım §5 "Dönüşenler"), davet akışı sökümü, üye askısı
> (`set_member_status`), Hesaplar'da veli rolündeki üyenin boş rol seçicisi, `fetchVeliCocuklari` sırasız sorgu, Duyurular'daki
> "Toplu İletişim — Yakında" sekmesi, düğme karşılaştırıcısına rota-rol başına kontrol farkı dökümü; hazır şablon metinler Y7'de (K-Y3-4).

### Y4 — Tek yönetici, ekranlar (plan Y3 kapanışında)

> **Y4 KAPANDI 2026-12-06** (plan `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md`; 15 koşu, kartlar
> `plans/y4-kartlar/`; gerçekleşen ve ölçümler §6 ilerleme kaydında). Aşağıdaki "koşu adayları" o günün planıdır.
> **Y5 planı girdileri:** sayfa içi `can()` / yetkisiz dalları ve metinleri (50 dosya) · veli / öğretmen politikaları,
> `current_teacher_*`, `current_guardian_child_ids`, `guardian_sees_class_on` · `invitations` + davet işlevleri,
> `member.invite`, `create-organization` gövdesindeki `invitations` alanı, `@shared/onboarding` `invitationsStepSchema` ·
> `accounting_children_list` ve `reminders/api.ts` çağrısı · `get_pending_counts` öğretmen / muhasebe dalları,
> `search_komut_kutusu` rol kapısı · kişi talebi onay akışı · `class_teachers.user_id`, `set_member_status`,
> `user_locations`, üyeliklerin tek `owner`a inmesi, seed'deki demo hesaplar (`kapali-hesap.spec.ts` onlarla kalkar) ·
> "hazırlayan" alanı (envanter `specs/2026-11-30-y4-hazirlayan-envanteri.md`; 5 yer öneriliyor) ·
> `_shared/hukuki-surum.ts`, yaşayan işlev gövdelerindeki bayat yorumlar, ölü `createdBy` okumaları.
> **Y6:** "kilitli" çeşidinin sağlık ekranlarına bağlanması. **Y7:** giriş ekranı marka paneli, README kurulum bölümleri.
> **Y10:** hukuki metinlerde daveti ve veli portalını anan satırlar (K-YW-53), belgelerin tam yeniden yazımı.

Sıra: taşı → dönüştür → sil (tasarım §5). Koşu adayları: (1) taşınanlar (8; ilaç kayıtları listesi Öğretmen Odası
dağıtılmadan önce; `log_medication` kapısı); (2) Görüşme Notları (`guardian_meeting_notes` tablo + RLS + açık grant +
pgTAP + ekran + "Yeni" eylemi); (3) Mazeret kaydı, "Belge ekle", rıza formu yazdır + yönetici kaydı, KVKK talebi kaydı
(`set_own_consent`, `create_kvkk_request` yönetici karşılığı); (4) çıktı şablonları (A4 yazdır / PDF / kopyala / telefon
listesi / foto klasörü), "Yayınla" → "Taslak / Hazır", okundu izleri; (5) Öğretmen Odası dağıtılır + eski adresler
yönlendirilir + sınıf–öğretmen ataması personel kaydına (7 SQL işlevi + 10 arayüz dosyası + yıl devri); (6) menü 21 öğe,
pano 12 blok, "Yeni" 15 eylem, Ayarlar 8 sayfa, kampüs seçici gizli; (7) silinenler: veli portalı, öğretmen kabuğu,
muhasebe dalları (`isAccounting` 8 dosya), davet akışları, rol rozetleri (`RoleBadge` 5 dosya), mesaj merkezi, gelişim
raporları (tablo/RPC/EF aksiyonu/ekran/pgTAP/dışa aktarma/yardım); (8) `UnauthorizedState` → "kilitli" devri + CLAUDE.md
"4 durum" kuralı; (9) 14 rol bağımlı e2e + e2e altyapısı tek yöneticiye. "hazırlayan" alanının kayıt listesi envanterle
(Y4 planında). `frontend-design` devrede.

### Y5 — Tek yönetici, veritabanı (plan Y4 kapanışında)

> **Y5 KAPANDI 2026-12-08** (plan `docs/superpowers/plans/2026-12-06-y5-tek-yonetici-veritabani-plani.md`; 10 koşu, kartlar
> `plans/y5-kartlar/`; gerçekleşen ve ölçümler §6 ilerleme kaydında). Aşağıdaki "koşu adayları" o günün planıdır.
> Karar farkları: satır içi MFA kapıları yeniden yazılmadı, silindi ve yerine kapı konmadı (K-Y5-8; uygulama kilidi Y6) ·
> `user_locations` "sadeleşmedi", `locations.manager_id` ve varsayılan kampüs tetikleyicisiyle birlikte düştü (K-Y5-4) ·
> `g41_actor_role` ve `get_org_health_consent_status` değişmedi; `current_org_yonetim_ids` çağıranı kalmadığı için düştü ·
> arayüz izin katmanı ve "hazırlayan" alanı aynı aşamada yapıldı (Y5-5, Y5-5b, Y5-6) · rol CHECK kısıtı daraltılmadı.
> **Y6 planı girdileri:** "kilitli" durumunun sağlık ekranlarına bağlanması (K-Y4-6) · uygulama kilidi (MFA kalıntısının
> yerine kapı yazılmadı) · ilk açılış sihirbazı tek `owner` üyeliği yaratır; `admin` üyeliği yaratan yol yok (K-Y5-7) ·
> belgelenen olgu: rol kapısı taşımayan 7 politika ve `authenticated` rolüne açık 17 kapısız işlev duman dosyasında
> (`147_y5_yonetici_duman.sql`, (r) bloğu) sayıyla kilitli — yeni politika ya da işlev bu sayıları değiştirir (K-Y5-14) ·
> açık kalanlar: `ROLES` / `ROLLER` ve rol CHECK kısıtı (beş değer), test yardımcılarının rol parametresi, dört sabit
> rollü `*_staff_select` politikası.
> **Küçük işler (ilgili aşama planlanırken karta dağıtılır):** "Okul müdürü" alanının ayar aramasında çapası yok · resmî
> yazı önizlemesinde müdür adı boşken "Yetkili İmza" hizası · Y5-7 kapsam dışı bulguları (kartın koşu kaydı): üreten
> sunucu yolu kalmayan `zaten_bagli` / `davet_zaten_var` eşlemeleri, kimsenin geçirmediği `fetchAnnouncements` `before`
> parametresi, yalnız geçersizlenen `absenceKeys.mine`, `bulletins/messages.ts` `veli` bloğunda okunmayan üç anahtar,
> `kvkk.tsx`te abonelik dönemi anlatımı, `data-export/paketler.ts`te `received_by` anan yorum, `veliHataMetni` bağını
> ölçen testin yokluğu, `leave` ve `gallery` testlerinde ulaşılmayan `use-session` sahtesi, `veli_portali.sql`de
> kullanılmayan iki fikstür kullanıcısı.
> **Y7:** mazeret belgesi yolu — `absence_notices.document_path`, `create_absence_notice`in `p_document_path` parametresi
> ve ekrandaki belge bağlantısı (K-Y5-20). **Sonraki gerçek değişikliğinde:** 18 işlevin gövdesindeki rol dönemi yorumları
> (K-Y5-19; liste teknik-mimari §7 "Y5 sonu durumu"). **Y10:** `README.en.md` baştan sona web dönemi metni; belgelerin tam
> yeniden yazımı.

Koşu adayları: (1) üyelik yalnız `owner` (kısıt daraltılmaz), `invitations`, `user_locations` sadeleşir; (2) 20 veli +
18 öğretmen politikası silinir, karma politikaların dalları sadeleşir, `current_teacher_*` / `current_guardian_child_ids`
kalkar; paralel rol çözücüler (`g41_actor_role`, `g41_actor_location_ids`, `user_can_access_location`,
`current_org_yonetim_ids`, `get_org_health_consent_status`, `get_shared_distributions`) sadeleşir; yazar-rolü kapıları
(gövdeler katalogdan; `'owner'` sabitleri korunur); (3) satır içi MFA kapıları (6 işlev + `ef_rol_baglami`) yeniden,
`mfa_dogrulanmis_faktor_var()` / `hesap_dogrulanmis_faktor_var()` kalkar; (4) tohum ve pgTAP rol testleri yeniden (98_g41
akışları dahil) + "yönetici her şeyi yapar" duman testleri; (5) "hazırlayan" alanı. K-17 (b) koşullu paketi düştü
(K-YW-53).

### Y6 — Masaüstü çekirdeği (plan Y5 kapanışında; deneme temeli K-YW-44)

> **Y6 KAPANDI 2026-12-11** (plan `docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md`; 9 koşu, kartlar
> `plans/y6-kartlar/`; gerçekleşen ve ölçümler §6 ilerleme kaydında). Aşağıdaki "koşu adayları" o günün planıdır.
> Karar farkları: yedi aday dokuz koşu oldu (disk şifrelemesi okuma ölçümü ayrı koşu; ilk açılış ile uygulama kilidi ayrıldı) ·
> uygulama kilidi ağ geçidinde zorlanır (K-Y6-7) · askıdaki disk şifrelemesi de "kilitli" sayılır (Y6-0) · sanal makine
> turunda arayüz Windows'un erişilebilirlik arayüzüyle sürülür, üründe test kapısı yoktur (K-Y6-24) · **Review Focus 4
> ölçüldü ve kısmen açık kaldı (K-Y6-26):** Windows oturum kapanışında PostgreSQL temiz durmuyor (Windows süreçleri
> kendisi sonlandırıyor); sonraki açılışta kurtarma çalışıyor ve veri her ölçümde yerinde — temiz duruş Y7'ye.
> **Y7 planı girdileri:** oturum kapanışında temiz duruş (aday yollar ve hazır ölçüm aracı Y6-8 kartında) · aşama
> planının "Y7'ye ve sonrasına bırakılanlar" bölümü (dosya yolları, zamanlayıcı ve altı gece işi, kura, giriş ekranının
> sökümü ve tarayıcı kipinin kapanması, tanılama paketi, oturumu kendisi doğrulamayan beş sunucu programı, evrak
> taramalarının sağlık kilidi) · `README.en.md` Status, `docs/README.md` belge haritası, `teknik-mimari.md` §0 madde 3 ·
> eşzamanlı koşuda bir kez düşen `tests/surec-postgrest.test.ts` testi. **Y8 planı girdileri:** deneme klasöründeki
> sanal makine kurulum araçları ve güncelleme denemesi sunucusu ürüne taşınmadı (Y6-8 kartı "Deneme klasörünün
> dökümü"); paketli programın disk şifrelemesi AÇIK makinede ve gerçek donanımda ölçümü.

İlk görev: disk şifrelemesi yetkisiz okuma yolu (`System.Volume.BitLockerProtection`) sanal makinede üç durumda ölçülür.
Koşu adayları: (1) paket onayları + bağımlılık koşusu (Electron ailesi, pdf-lib + fontkit, drand-client, zamanlayıcı, pgTAP
test) + `electron/` iskeleti + tsc/lint/test düzeni; (2) Electron ana süreci (tek örnek, `app://`, CSP, pencere kuralları,
`will-prevent-unload`, `will-download`, `printToPDF`, `safeStorage` async, sigortalar, ana süreç mesaj dosyası);
(3) süreç denetçisi (initdb `-L` ASCII share, `pg_ctl`, PostgREST, portlar, sağlık, kapanış) + göç koşucusu + ilerleme
ekranı; (4) ağ geçidi + taklit katmanı + `lib/supabase.ts` dikişi + gömülü pgTAP koşucusu; (5) ilk açılış sihirbazı
(`create_organization_with_setup` yerel karşılığı) + uygulama kilidi (scrypt, 5 yanlış, boşta 10 dk, Windows kilidi,
kurtarma anahtarı) + sırların kurtarılması; (6) disk şifrelemesi denetimi + "kilitli" durum kapsamı (envanter);
(7) sanal makine kabul turu (kur → aç → kapat, oturum kapatma T8, Türkçe kullanıcı adı, DK-9 yeniden). Spike'tan taşınan
parçalar tasarım §6 "Deneme → ürün taşıma".

### Y7 — Yerel karşılıklar + web barındırma sökümü (plan Y6 kapanışında)

> **Y7 KAPANDI 2026-12-16** (plan `docs/superpowers/plans/2026-12-11-y7-yerel-karsiliklar-plani.md`; 10 koşu, kartlar
> `plans/y7-kartlar/`; gerçekleşen ve ölçümler §6 ilerleme kaydında). Aşağıdaki "koşu adayları" o günün planıdır.
> Karar farkları: yedi aday on koşu oldu (oturum kapanışında temiz duruş Y6'dan devretti; giriş ekranı ile barındırma
> sökümü ayrıldı; paketli kabul turu ayrı koşu) · giriş ekranı kilide dönüştürülmedi, söküldü · hazır metinler ve Yardım
> Merkezi yalnız çevrimiçi anlatımdan arındırıldı · gece işlerinden üçü sessiz, üç imha işi yalnız onayla koşar.
> **Y8 planı girdileri:** (gerçek veri girilmeden önce) öğrenci evrakı, sürücü belgesi ve fotoğrafı ile okul logosu
> "Değiştir" ile yenilenince eski dosyanın diskte kalması · imhadan önce kendiliğinden yedek (K-Y7-8, zorunlu ölçüt) ·
> açılış hata ekranında tanılama düğmesi · 24 saati geçen kura taslağının KVKK denetim listesine eklenmesi ·
> `ilkadim-nobetci.exe` derlemesinin yayım hattına girmesi · masaüstü testlerinin CI'ya alınması · deneme klasöründeki
> yedi aracın taşınması · on üç sanal makine senaryosunun güncelleme turunda (eski → yeni) kullanılması · tanılama
> dosyasında gece işi adının `[çıkarıldı]` görünmesi · kura tutanağında bölüm başlığının sayfa sonunda tek kalması ·
> paketli programın disk şifrelemesi AÇIK makinede ve gerçek donanımda ölçümü · `electron-builder` zincirindeki denetim
> bulguları. **Y10:** gerçek salonda, projeksiyonla tören denemesi.

Koşu adayları: (1) dosyalar: 8 kova → yerel klasör, `magic-bytes` + rıza kapıları, "varsayılan programla aç";
(2) PDF: `document-pdf`, `lottery-report`, makbuz, devamsızlık yazısı Node kabuğunda; (3) zamanlayıcı: 6 gece işi +
açılışta telafi + imha onay ekranı; (4) kura: drand ana süreçten + salon yolu + Sahne Modu penceresi + tutanak (web adresi
satırları kalkar); (5) Yardım Merkezi konu kataloğu gömülü + şablon metinler (K-YW-50) + tanılama paketi; (6) giriş ekranı
→ kilit; `netlify.toml`, `_redirects`, `_headers`, HSTS, paket bütçesi, sosyal medya etiketleri, Sentry/Turnstile izleri;
realtime sökümü (envanter); "bulut bekçisi" testi; (7) kalan web paketlerinin yükseltilmesi (K-YW-12, bağımlılık koşusu).

### Y8 — Dağıtım ve veri güvenliği (plan Y7 kapanışında)

Koşu adayları: (1) NSIS kullanıcı başına + lisans ekranı + simge + updater önbellek temizliği + "Verileri de sil";
(2) electron-updater + dağıtım deposu (🔒 açılır, 2FA) + "Güncelle ve yeniden başlat" + sürüm notları + `pg_upgrade`
adımı; (3) yayım hattı (K-YW-52): Actions Windows derleme, ikili indirme sabit adres + SHA-256, taslak sürüm;
`saas-deploy.yml` kalkar (`trial-emails.yml` Y2-3'te silindi); `saas-ci.yml` / `saas-e2e.yml` masaüstüne; `abonelik-kalinti-bekcisi`nin
`.github/workflows/*.yml` kapsam tabanı ve normalleştirme iddiası iş akışlarıyla birlikte güncellenir (Y2-5a Fable bulgusu); Actions kota ölçümü;
(4) şifreli yedek (veri anahtarı + parola + kurtarma anahtarı) + geri yükleme sihirbazı 3 kip + zamanlama + saklama;
(5) KVKK 2018/10 denetim listesi: olay planı, yıllık kontrol, güncelleme takvimi, VC++ lisans notu; Docker/CLI pini/Deno
denetimi kararı; (6) kabul turu: eski → yeni güncelleme, geri yükleme provaları, imzasız kurucu SmartScreen rehberi.

### Y9 — Görünüm (plan Y8 kapanışında; K-YW-11)

> **Y9 planı ONAYLI 2026-12-23:** `docs/superpowers/plans/2026-12-23-y9-gorunum-ve-saglamlastirma-plani.md` (altı koşu;
> kartlar `plans/y9-kartlar/`). Aşağıdaki girdilerin süzülmesi planın K-Y9-1 kararındadır: işlem kaydının kapsamı, 24 saati
> geçen kura taslağı, İngilizce kod sayfalı Windows ve `teknik-mimari.md` §8.7 Y10'a bırakıldı.

Açılış ekranı, pencere çubuğu, simge, kurulum ve ilerleme görselleri, pencere düzeni, erişilebilirlik (G113 dalga 2'den
süzülen kalemler, §5); token değerleri değişmez. 2–4 koşu.

**Y8'den devralınan girdiler (2026-12-23; Y9 planı yazılırken süzülür — görünümle ilgisi olmayanlar ayrı koşu olur ya da
kullanıcı kararıyla Y10'a bırakılır; kaynak: Y8-10 kartının "Kapsam dışı" bölümü ve koşu kaydı):**

- **Elektrik kesintisine karşı sağlamlaştırma (K-23'ün iki ürün bulgusu; kullanıcı kararı 2026-12-23):** güncelleme
  kurulumundan sonraki ilk dakikada kesinti olursa arayüz dosyaları sıfır baytla kalır ve program iletisiz boş pencereyle
  açılır (kurucunun dosyaları diske boşaltması, açılışta program dosyası denetimi ve "programı yeniden kurun" iletisi,
  rehber satırı) · yedek ayarı dosyası kesintide bozulabilir ve program seçilmiş yedek klasörünü unutur (nedenin ölçülmesi,
  ayarın kesintiye dayanıklı yazılması).
- **Kabul turu ve testler:** şifrelemesi kapalı makinede sağlık sayfalarının "kilitli" çizildiğini ölçen tur ölçütü (bugün
  yalnız pencere testinde) · zamanlamaya bağlı testlerin sağlamlaştırılması (`tests/yedek-yonetici.test.ts` YG-3,
  `tests/arka-uc.test.ts` oturum sonu, `tests/kilit-yonetici.test.ts`; Y8-10'da iki gönderimin ikisinde de `ci`nin ilk
  denemesi bu yüzden kırmızı bitti) · `vm-oturum-olcum.ps1` ölçüm dosyası · bozuk migration ilk sırada olduğunda eski
  sürümün doğrudan açılması.
- **Ürün ve belgeler:** işlem kaydının kapsamadığı işlemler ve 24 saati geçen kura taslağı (KVKK açık maddeleri 5 ve 10) ·
  `features/privacy/messages.ts` yedek süresi metni ve kapalı kopya ekranındaki kaldırma sorusunun adı · `teknik-mimari.md`
  §8.7'nin eski geri yükleme paragrafı · yedek sürerken `durdur()` süresi (3 saniye sınırı) · `npm audit` iki orta bulgu
  (`semver`) · İngilizce kod sayfalı Windows'ta Türkçe harfli program yolu · kaldırıcının kopyasız yolu ve "Veriler
  silinemedi" iletisi · `ui:dugme` bulguları.
- **Y10'a kalanlar (değişmedi):** okul bilgisayarında kurulum, BitLocker (🔒), dağıtım deposu tanıtımındaki "deneme
  sürümü" cümlesinin 1.0.0'da güncellenmesi.

### Y10 — Pilot ve geçiş (plan Y9 kapanışında)

Okul bilgisayarında kurulum (🔒 BitLocker açılmış), pilot (risk kaydı K-YW-53), canlı belgelerin son hâli (K-YW-49:
`teknik-mimari.md`, CLAUDE.md, README'ler, runbook'lar, `legal/` metinleri — kullanıcı onayı; `abonelik-kalinti-bekcisi` izin
listesindeki `legal/metinler.ts` girdisi metinle birlikte güncellenir — Y2-5a Fable bulgusu), `docs/` "web dönemi" notu,
🔒 kalan hesap kapatmaları, spike/sanal makine silme (onayla), `main`'e birleştirme (onayla).

## 3. Çapraz kesen takvimler

**Paket onayları (yeni paket önce sorulur):** Y6-1 Electron 45.2.3 + electron-builder 26.18.1 + electron-updater 6.8.12 +
pdf-lib 1.17.1 + @pdf-lib/fontkit 1.1.1 + drand-client 1.4.2 + zamanlayıcı (yapımcı önerir) + pgTAP 1.3.3 (test) +
PostgreSQL/PostgREST ikilileri (`arac/surumler.json` özetleriyle); Y7-7 kalan web paketleri; Y8-3 Actions Windows koşucusu
eylemleri. Her biri tek kartlık `bagimlilikKosusu: true` koşusu.

**Kural değişiklikleri (CLAUDE.md / teknik-mimari; onay = aşama planı onayı, tek commit):** Y0 geçiş bloğu + §19 + §1 ·
Y2 G105 kuralı kalkar, §6 · Y3 G91, G110, çok kiracılılık, §4/§5 giriş · Y4 "4 durum" → "3 + kilitli", rol listesi, §11 ·
Y5 §4, §5 · Y7 hesap/altyapı, §8 · Y8 push/deploy ve CI, §12 · Y10 tam yeniden yazım (K-YW-49).

**🔒 Kullanıcı adımları:** Y0 canlı kapatma (K-YW-14; kontrol listesi) · Y3 Sentry/Turnstile/Google/Gemini anahtar
iptalleri (Y0 listesinde) · Y6 ev bilgisayarı BitLocker durumu · Y8 dağıtım deposu (2FA) + ev PC BitLocker açılması
(K-YW-51) · Y10 okul PC BitLocker açılması, Netlify/Supabase silme, ilkadim.netlify.app + Firebase kapatma, yayımlama.

**Eşik bekçileri (gerekçeyle güncellenir):** `h1-parite-guard` ≥ 60 rota dosyası / ≥ 40 `PageContainer` ·
`design-guard` ≥ 50 mesaj dosyası · `pgtap-fikstur-eposta-bekcisi` ≥ 145 dosya / ≥ 169 `auth.users` (Y2'de 142'ye iner
→ eşik 140; Y3'te bekçi kalkar) · `e2e-import-zinciri-bekcisi` ≥ 4 spec · `satir-atif-bekcisi` ≥ 1 200 dosya / ≥ 200
migration · `133_g91` B0 = 45 (Y2: 30; Y3: kalkar) · `139_g105` (Y2: kalkar).

**Envanterler (hangi aşamada üretilir):** 26 sunucu programının kesin kalır/kalkar listesi (Y3 planı) · realtime kullanan
ekranlar (Y7 planı) · "hazırlayan" alanının kayıtları (Y4 planı) · sağlık kilidi kapsamı (Y6 planı) · 6 gece işi (Y7
planı) · `'owner'` sabitli 30 işlev ve yazar-rolü kapıları (Y5 planı).

## 4. Silme listelerinin özeti (her aşama planının onayında birebir gösterilir)

- **Y2:** tablolar `trial_notifications`, `subscription_requests`, `subscriptions`, `plans`; 23 işlev (B §7.2 b);
  `features/subscription/**` (12), `routes/settings/abonelik/plan.tsx`, `routes/subscription-expired.tsx`,
  `routes/admin/{plans,requests,emails}.tsx` ve bağlı `features/platform-admin` dosyaları; `supabase/functions/trial-emails/**`;
  `.github/workflows/trial-emails.yml`; `emails/deneme-bitis.html`, `emails/sure-doldu.html`; pgTAP 19, 25, 26, 88, 120,
  138, 139; vitest `ef-abonelik-kapisi`, `emails-sablon-paritesi`, `functions/trial-emails-sablon`, `features/subscription/**`
  (3), `features/subscription-api`, `routes/settings-subscription`, `routes/subscription-expired`, `shared/abonelik`,
  `shared/features`, platform `plan-duzenle-dialog`, `platform-admin-plans-api`, `admin-plans`, `admin-requests`,
  `admin-emails`; e2e `abonelik.spec.ts`, `abonelik-suresi.spec.ts`; `packages/shared/src/abonelik.ts`, `features.ts`.
- **Y3:** `routes/admin/**`, `features/platform-admin/**`, `platform-admin` + `manage-support` + `manage-mfa` +
  `accept-invite` + `ai-assistant` + `public-prereg` + `lottery-verify` + `health` EF'leri; 32 `admin_*` + destek + MFA +
  hız sınırlayıcı + halka açık kura işlevleri; tablolar `support_tickets`, `support_sessions`, `platform_announcements`,
  `rate_limits`, `mfa_*`; pgTAP 20, 66, 133, 134 + 16 platform dosyası; e2e `platform-*`, `destek-gecmis-aski`; `emails/`
  davet/doğrulama/şifre şablonları. *(Y3 kapanışı 2026-11-17 — gerçekleşen: `accept-invite` ve davet şablonu Y4'e [K-Y3-2];
  `lottery-verify` `public` / `status` dalları ve iki `lottery_public_*` işlevi Y7'ye dek kalır [K-Y3-1]; doğrulama / şifre
  şablonları Y7'ye dek kalır [K-Y3-11]; ek olarak ön kayıt tabloları `prereg_settings` / `prereg_submissions`, `help-center`
  programı ve Sentry kodu Y3'te kalktı.)*
- **Y4:** `routes/portal/**`, veli/öğretmen bileşenleri, mesajlaşma (tablo + ekran), davetler (ekran), gelişim raporları
  (tablo `development_reports` + RPC + EF aksiyonu + ekran + pgTAP + dışa aktarma + yardım), `RoleBadge`, `isAccounting`
  dalları; 14 e2e.
- **Y5:** 38 politika, `current_teacher_*`, `current_guardian_child_ids`, `invitations`, `mfa_dogrulanmis_faktor_var()`.
- **Y7:** `netlify.toml`, `_headers`, `_redirects`, Sentry/Turnstile kodu, giriş ekranı, realtime kodu, `supabase/config.toml`
  (yerel yığın pini kararına bağlı). *(Y3 kapanışı 2026-11-17: Sentry / Turnstile KODU Y3-4b / Y3-5b'de söküldü [K-Y3-6]; Y7'ye
  kalan izler `_headers` CSP satırı, paketler ve `.env.example` blokları; Yardım Merkezi konu kataloğu Y3-5a'da gömüldü [K-Y3-5].)*
- **Y8:** `saas-deploy.yml`; Docker/CLI pini (karar).
- **Y10:** `spike/yerel-windows/` (onayla), sanal makine + ISO (onayla).

## 5. G113 dalga 2 / G115 süzme (K-YW-12 ile birlikte Y0'da; kaynak `docs/audit/113-dalga1.md` §5.3)

| Kalem | Karar | Aşama |
|---|---|---|
| `trial-emails/sablon.ts` 6 satır numaralı atıf | Dosya Y2-3'te silinir; iş düşer | Y2 |
| Satır-atıf bekçisi `supabase/functions` ve `apps/web/scripts` dizinlerini taramıyor | Y7'de EF'ler Node kabuğuna taşınırken bekçi kapsamı genişletilir | Y7 |
| Zil "Tekrar dene" Radix menüsü kapanıyor | Yönetici ekranı, korunur → Y9 erişilebilirlik | Y9 |
| Takvim "Anladım" ipucu H1 odağını alıyor | Korunan ekran → Y9 | Y9 |
| Başlık atlamaları (`/announcements?sekme=olustur`, `/health`, `/documents`) | Korunan ekranlar → Y9 (menü yeniden kurulurken Y4'te değişebilir; Y9'da ölçülür) | Y9 |
| `/settings/isleyis/gunluk-akis` adsız anahtar düğmesi | Korunur → Y9 | Y9 |
| 375 px'te 32 px altı 57 hedef (liste satırı bağlantıları) | Masaüstü ürün; dar ekran kalemi DÜŞER (pencere en az 1 024 px; Y6 pencere kuralı) | — |
| K-G113-21 kenar durumu ("son tamam adımın etiketi") | Y9 | Y9 |
| `/lottery/results` taslak dalı tarayıcıda görülmedi | Y7 kura işinde Sahne Modu ile birlikte ölçülür | Y7 |
| G115 havuzu: veli/platform/mobil kalemleri (C13 geri çekme, E6 boş rapor, E18 şoför adı RLS, E21 Veliler, KP08 veli Mesajlar) | Veli/platform kalemleri DÜŞER (Y3/Y4 silme); E18 şoför adı RLS ve E21 Veliler yönetici ekranı → Y4 ilgili karta | Y4 |
| G115: sağlık kartı yazdırmada KVKK (öğretmen çocukta sağlık kartı) | Rol kalkıyor; yönetici çıktı şablonları Y4-4'te rıza kapısıyla | Y4 |

## 6. İlerleme kaydı (her aşama kapanışında Fable günceller)

| Aşama | Başladı | Kapandı | Koşu (gerçek) | Push | Not |
|---|---|---|---:|---|---|
| Y1 Teknik deneme | 2026-11-09 | 2026-11-11 | 19 | — (dev'de yerel) | deneme raporu GO |
| Y0 Hazırlık | 2026-11-11 | 2026-11-11 | 0 | Y0 kapanış push'u (tasarım + planlar + Y0 belgeleri; G116'dan beri biriken yerel commit'lerle) | Görev 1–5 Fable: `29ecc3e5` · `909464eb` · `2c30715d` · `cc3dabe6` + `f5ff84bd` · `0ff16cae`; 🔒 adım 1–5 kullanıcı 2026-11-11 (yedeksiz kapatma, Netlify/Firebase projeleri silindi, Supabase duraklatıldı, anahtarlar iptal) |
| Y2 Abonelik sökümü | 2026-11-12 | 2026-11-12 | 7 (Y2-1 + Y2-1b + Y2-2 + Y2-3 + Y2-4 + Y2-5a + Y2-5b) | Y2 kapanış push'u 2026-11-12 (`8c0e0065` sonrası 14 commit; `ci` otomatik + `saas-e2e` elle dispatch; koşu kimlikleri ve sonuç hafıza `yerel-windows-gecisi` kaydında) | Y2-1 `wf_d1f63ded-b7d` YÜKSELTİLDİ (plan boşluğu: Yardım Merkezi `yonetici-abonelik-plan` konusu) → kısım 1 `b36d542a` (109 dosya); Y2-1b `wf_0e0cb559-f9b` kabul tur 0 → kısım 2 `f15bdec5`; Y2-2 `wf_389de280-efa` kabul tur 0 → `17cc3604` (61 dosya; migration 20261112100000; public işlev 303 → 299; pgTAP 149 → 146 dosya / 7 197 → 6 947 iddia; vitest 525 / 9 848; e2e 3/3; kabul edilen sapma: `destek_yazma_bekci` listesi; CLAUDE.md G105 kuralı kalktı); Y2-3 `wf_ef7e8bfc-024` kabul tur 1 → `e040076a` (107 dosya; migration 20261112110000; 19 işlev + cron işi düştü, 7 okuyucu sadeleşti; public işlev 299 → 280, `admin_*` DEFINER 45 → 30; pgTAP 146 → 143 dosya / 6 947 → 6 593 iddia; vitest 525 → 519 dosya / 9 614; e2e 2/2; 3 admin ekranı + `trial-emails` EF/yml/2 şablon silindi; CLAUDE.md G91 sayımı 30, `trial-emails.yml` Y2-3'te); Y2-4 `wf_9165bcf9-910` kabul tur 0 → `4cbbece7` (102 dosya; migration 20261112120000; 4 tablo + `plans_abone_select` düştü, BASE TABLE 90 → 86, anon tablo hakkı 0; `admin_audit_actions()` 40 → 28; 97 fikstür + `25_` silindi, pgTAP 143 → 142 dosya / 6 593 → 6 573 iddia; vitest 519 / 9 616; e2e 2/2; Fable chore `a58159df` tohum temizliği); Y2-5a `wf_dc4a33c9-7f5` kabul tur 0 → `0af3153b` (114 git girdisi; ilk koşu `wf_f7d397a2-110` Opus haftalık limitine takıldı, kullanıcı yeniledi; migration 20261112130000 `role_can` eksi `org.subscription`; pgTAP 43 plan 29 → 28, 142 dosya / 6 573 → 6 572 iddia; shared `abonelik.ts` + `features.ts` silindi; 30 `messages.ts` 42 girdi + 25 eşleme + kota dalları; K-YW-55 (b) `/settings/abonelik/destek` → `/settings/destek`, grup slug `destek`, eski-yol TABLO 18 → 17 (grup kökü 4 → 3; kabul ölçütü değişikliği kullanıcı onayına); yeni `abonelik-kalinti-bekcisi.test.ts` 19 izin girdisi (10'u pgTAP/perf kalıntısı → Y2-5b); vitest 519 → 518 dosya / 9 609; e2e 4/4; CLAUDE.md G105 maddesi kalktı); devir: Y2-1…Y2-2 0, Y2-3 2 (`ef-supabase-js-surum-paritesi.test.ts` → A, `api/sentry.ts` yorumu → B), Y2-4 0, Y2-5a 0, Y2-5b 0; Y2-5b `wf_e3c2b470-ddf` kabul tur 0 → `2a808946` (49 dosya, +273 / −864; 10 pgTAP/perf dizesi nötr, bekçi izin listesi 19 → 9 + Türkçe İ öz-testi, G107 3 atıf, ölü `istanbulGunSonuIso`, 30 bayat yorum; README'ler `^## ` 17 → 16, platform menüsü 8 öğe / okul detayı 4 sekme; teknik-mimari §6 466 → 17 satır, §7.2ab 41 → 6, 115 canlı satır, 17 Y2 notu; Opus 12 bölme notu / 5 ölçüt düzeltmesi [98c 3 yorum kalır, genel süpürme 2 kapsam dışı dosya, 4 sekme, `role_can` 31 / 30, 7.2ab araç listesinde]; vitest 518 / 9 597; `test db` 142 / 6 572; denetçi 1 orta + 1 düşük belge bulgusu [§5.1 admin satırı, 4 bayat ifade] Fable kapanış kaydında giderildi; 2 Fable bulgusu [C10 kanıt biçimi, araç kör noktaları] derslere) |
| Y3 Platform ve web yüzeyleri | 2026-11-12 | 2026-11-17 | 11 (Y3-1 + Y3-1b + Y3-2b + Y3-2a + Y3-3 + Y3-4a + Y3-4b + Y3-5a + Y3-5b + Y3-6 + Y3-7) | Y3 kapanış push'u 2026-11-17 (`ffb5635f..6429fa47`, 32 commit, kullanıcı onayıyla; `ci` koşu 44159663336 + `saas-e2e` elle dispatch koşu 44159688688 — ikisi de `success`) | Y3-1 `440cbdbd` + `55d31655` (plan çelişkisi → yükseltme, ikinci koşu) · Y3-2b `44bdc4cb` · Y3-2a `60b3a289` · Y3-3 `245fd1be` (ret tur 0 → kabul tur 1, devir 3) · Y3-4a `b9fbe2af` · Y3-4b `b95bf7dd` · Y3-5a `debfeee5` · Y3-5b `6aece1e3` · Y3-6 `fc1aa0eb` · Y3-7 `7c8770de` (yeni çalışma düzeninin ilk koşusu: takım lideri + dört Opus 5.5 alt oturumu, geri gönderim 0 — §1'deki "koşu" tanımı Y3-6'ya dek geçerlidir); yedi migration `20261112140000`…`20261112190000`; son-gövde taraması beklenen tabloyla birebir; katalog tablo 86 → 78, public işlev 280 → 214, politika 150 / 13 / 0, zamanlanmış iş 9 → 6, kova 9 → 8, sunucu programı 25 → 18; pgTAP 118 / 5 453; vitest 416 / 7 865; e2e 28 / 61; 🔒 Sentry hesabı kapatıldı 2026-11-17; CLAUDE.md kural değişikliği K-Y3-7; teknik-mimari §19 2026-11-17 Y3 satırı |
| Y4 Tek yönetici — ekranlar | 2026-11-17 | 2026-12-06 | 15 (Y4-1 + Y4-2 + Y4-3 + Y4-4 + Y4-5a + Y4-5b + Y4-6 + Y4-7 + Y4-8 + Y4-9a + Y4-9b + Y4-9c + Y4-10 + Y4-11a + Y4-11b; planlanan 11) | Y4 kapanış push'u 2026-12-06 (`6429fa47..b86ecfa2`, 19 commit, kullanıcı onayıyla; `ci` koşu 47691957171 — `success`, 17 dk; `saas-e2e` bu kez elle başlatılmadı — yerel tam e2e 31 spec 60 / 60) | Y4-1 `e5cf8b8e` · Y4-2 `0ebbb448` · Y4-3 `b7048601` · Y4-4 `ee7fb885` · Y4-5a `e9e3b610` · Y4-5b `82ed5e0d` · Y4-6 `e61e27c0` · Y4-7 `d4aead2e` · Y4-8 `18be8211` · Y4-9a `a21c86d1` · Y4-9b `0ba98fa1` · Y4-9c `c9315336` · Y4-10 `81e9e6a0` · Y4-11a `4be9e4ae` · Y4-11b `75673be6` (hepsi takım lideri + Opus 5.5 alt oturumları; kartlar `plans/y4-kartlar/`); yedi migration `20261117100000` … `20261129100000`; katalog tablo 78 → 74 (Görüşme Notları +1, beş tablo −5), public işlev 214 → 199, politika 141, sunucu programı 18 → 16; pgTAP 118 / 5 300; vitest 400 / 7 374; e2e 31 spec / 60; menü 21, pano 12, "Yeni" 15, Ayarlar 8, yardım 47 konu; yeni bekçi `rol-kalinti-bekcisi` (54 desen); CLAUDE.md kural değişikliği ("4 durum" → 3 + "kilitli", rol listesi tek rol) 2026-12-06; teknik-mimari §19 2026-12-06 Y4 satırı; "hazırlayan" envanteri `specs/2026-11-30-y4-hazirlayan-envanteri.md` |
| Y5 Tek yönetici — veritabanı | 2026-12-06 | 2026-12-08 | 10 (Y5-1 + Y5-2 + Y5-3 + Y5-3b + Y5-4 + Y5-4b + Y5-5 + Y5-5b + Y5-6 + Y5-7; planlanan 7) | Y5 kapanış push'u 2026-12-08 (`b86ecfa2..09ccbd9d`, 13 commit, kullanıcı onayıyla; `ci` koşu 48040712256 — `success`, 17 dk; `saas-e2e` elle başlatılmadı — yerel tam e2e 30 spec 57 / 57) | Y5-1 `d7521368` · Y5-2 `58851dff` · Y5-3 `f6ca1f3f` · Y5-3b `8983ea16` · Y5-4 `6f626337` · Y5-4b `58cc1664` · Y5-5 `419625bc` · Y5-5b `9893663b` · Y5-6 `f1c16929` · Y5-7 `5ab96e9d` (hepsi takım lideri + Opus 5.5 alt oturumları; kartlar `plans/y5-kartlar/`); altı migration `20261207100000` … `20261212100000`; katalog tablo 74 → 72 (`invitations`, `user_locations`), public işlev 199 → 178, politika 141 → 103 (storage 13), zamanlanmış iş 6, sunucu programı 16; üyelik tek `owner`; pgTAP 116 / 4 952; vitest 398 / 7 202; e2e 30 spec / 57; son-gövde taraması: düşen adları yorum dışında anan işlev, politika ve tetikleyici 0; yeni duman dosyası `147_y5_yonetici_duman.sql`; `rol-kalinti-bekcisi` 54 → 105 desen; üç ad kolonu ("hazırlayan"); CLAUDE.md kural değişikliği ("Tek okul", "Tasarım sistemi", rol satırı) 2026-12-08; teknik-mimari §19 2026-12-08 Y5 satırı |
| Y6 Masaüstü çekirdeği | 2026-12-08 | 2026-12-11 | 9 (Y6-0 + Y6-1 + Y6-2 + Y6-3 + Y6-4 + Y6-5 + Y6-6 + Y6-7 + Y6-8; planlanan 7) | Y6 kapanış push'u 2026-12-11 (`09ccbd9d..d3f6241c`, 12 commit, kullanıcı onayıyla; `ci` koşu 48865522698 — `success`, 18 dk; `saas-e2e` elle başlatılmadı — yerel tam web e2e 57 / 57, masaüstü e2e 84 / 84; masaüstü testleri ve sanal makine turu yalnız yerelde koşar) | plan + Y6-0 `51f0748a` · Y6-1 `ffa99b1f` · Y6-2 `1f9edec4` · Y6-3 `4c652330` · Y6-4 `c901b4c3` · Y6-5 `b8d2183f` · Y6-6 `e19662a7` · Y6-7 `fb25f5ae` · Y6-8 `8e38613f` · kural değişikliği `2703f736` (hepsi takım lideri + Opus 5.5 alt oturumları; kartlar `plans/y6-kartlar/`); yeni migration yok, veritabanı şeması değişmedi; kurucu `IlkAdim-Kurulum-0.0.1.exe` 159,7 MB; sanal makine kabul turu 8 / 8 senaryo, 49 ölçüm (ikinci açılış 12,7 sn, bellek 651 MB, UAC 0, dinleme yalnız `127.0.0.1`); gömülü pgTAP 116 / 4 952 (%100); masaüstü `vitest` 60 / 921, e2e 84 / 84; web `vitest` 409 / 7 373, web e2e 57 / 57; kararlar K-Y6-1 … K-Y6-26; açık kalan: Windows oturum kapanışında veritabanının temiz duruşu (K-Y6-26, Y7) |
| Y7 Yerel karşılıklar | 2026-12-11 | 2026-12-16 | 10 (Y7-1 … Y7-10; planlanan 7) | Y7 kapanış push'u 2026-12-16 (`d3f6241c..e693cacc`, 13 commit, kullanıcı onayıyla; `ci` koşu 49888851116 — `success`, 15 dk; web `vitest` 394 dosya, pgTAP 116 / 4 957; masaüstü testleri ve sanal makine turu yalnız yerelde koşar) | Y7-1 `0bb91f60` · Y7-2 `a39e11ef` · Y7-3 `95f342a5` · Y7-4 `baacd22f` · Y7-5 `f6990357` · Y7-6 `7d5a4861` · Y7-7 `e20583c5` · Y7-8 `ba4355da` · Y7-9 `99732ba1` · Y7-10 `4c61afd6` · kural değişikliği `f9433976` (hepsi takım lideri + Opus 5.5 alt oturumları; kartlar `plans/y7-kartlar/`); migration 293, sunucu programı 15; web e2e ağacı kalktı, uçtan uca testler yalnız masaüstünde; sanal makine kabul turu 13 senaryo (K-1 … K-13), Electron 45.7.0, kurucu 159,5 MB, açılıştan panele 13,2 sn, bellek 667 MB, dinleme yalnız `127.0.0.1`; gömülü pgTAP 116 / 4 957; masaüstü e2e 166 / 166; web `vitest` 394 / 7 230; kararlar K-Y7-1 … K-Y7-40; teknik-mimari §19 2026-12-16 Y7 satırı |
| Y8 Dağıtım ve veri güvenliği | 2026-12-16 | 2026-12-23 | 12 (Y8-1 … Y8-10, Y8-7b, Y8-8b; planlanan 10) | Ara gönderimler Y8-7 ve Y8-8'de (K-Y8-5 (a)); Y8-8b'de kaynak geçmişsiz olarak herkese açık `kariazep/ilk-adim` deposuna taşındı (ilk commit `5753bd29`; önceki koşuların commit'leri eski özel deponun geçmişindedir); Y8-9 `33da0424` + `2ea77da9`; Y8-10 gönderimleri `1774cbfa` (`ci` 51090557509, ikinci deneme yeşil) ve `f9faf810` (`ci` 51247584661, ikinci deneme yeşil); kapanış gönderimi ve `ci` koşusu Y8-10 kartının koşu kaydındadır | Y8-10: Evre A `a45c1989` · Evre B `941a4069` · Evre C `1774cbfa`, `bb820781`, `07e92f29`, `f9faf810` · P4 `d1410bf7` (takım lideri + Opus 5.6 alt oturumları; kartlar `plans/y8-kartlar/`); şifreli yedek ve üç kipli geri yükleme, güncelleme (`electron-updater`), kullanıcı başına kurucu ve kaldırma, CI masaüstünde (Docker ve Supabase komut satırı aracı bırakıldı), yayım hattı (`yayim.yml`, dağıtım deposu `kariazep/ilk-adim-kurulum`), altı rehber ve KVKK 2018/10 karşılık tablosu; sanal makine kabul turu 23 senaryo (K-1 … K-23, yaklaşık 130 dakika) + turun dışında K-24 (gerçek adresten güncelleme, iki yönde geçti); sürüm 0.9.1, dağıtım deposunda `v0.9.0` ve `v0.9.1` yayımda; ev provası yapıldı; `spike/yerel-windows/` silindi; gömülü pgTAP 116 / 4 957; masaüstü e2e 201 / 201; web `vitest` 412 / 7 524; masaüstü `vitest` 108 / 2 161; kararlar K-Y8-1 … K-Y8-49; teknik-mimari §19 2026-12-23 Y8-10 satırı |

**`main` istisnası (2026-12-08):** PR #142 (`dev → main`) kullanıcı tarafından birleştirildi (merge commit `b2ae3238`;
`main` Y5 kapanışını, `09ccbd9d`, taşır). Kullanıcı kararı: kalır. Dağıtım tetiklenmedi (`deploy` iş akışı devre dışı;
`main`'de birleştirme sonrası Actions koşusu yok). "Teslime dek `main`'e birleştirme yok" kuralı değişmedi; bu tek
seferlik istisnadır ve yayım hattı K-YW-52 aynen geçerlidir.
