# Koşu Y4-2 — Görüşme Notları: paket kartı

> **Aşama planı:** `docs/superpowers/plans/2026-11-17-y4-tek-yonetici-ekranlar-plani.md` (ONAYLI 2026-11-17).
> **Düzen:** CLAUDE.md "Çalışma düzeni" — dört Opus 5.5 işçi oturumu (`start_session`, `context: "fresh"`,
> `model: "claude-opus-5-5"`, `wake_when_done: true`), lider Fable 5.2 (`high`). **DURUM: ONAYLI 2026-11-18 — kullanıcı
> "Onaylıyorum" (dört paket, kabul ölçütleri, F1–F8 itirazsız).**
> Taban: HEAD `e5cf8b8e` · vitest 418 / 7 904 · pgTAP 118 / 5 462 · e2e 28 dosya · public işlev 214 · tablo 78 ·
> son migration damgası `20261117100000`.

**İş:** veliyle yapılan görüşme (telefon, yüz yüze, WhatsApp) çocuk dosyasına tarih, kanal, özet ve isteğe bağlı takip
günüyle kaydedilir; takip günü gelenler panoda ve zilde görünür. Bu, kalkacak olan öğretmen–veli mesajlaşmasının yerel
karşılığıdır (tasarım §5 "Dönüşenler"); mesaj modülü bu koşuda DEĞİŞMEZ (Y4-9 / Y4-10).

## Kanıt (lider ölçtü, 2026-11-18)

| Bulgu | Kanıt |
|---|---|
| Uygun tablo yok | `communication_logs` kolonları: `log_type, action, title, target_summary, recipient_count, …` — çocuk bağı, kanal, not gövdesi, takip tarihi yok (`information_schema.columns`) |
| Emsal erişim kalıbı | `communication_logs`: `authenticated` yalnız `SELECT`; okuma politikası `role_can(…) and location_id in (select current_location_ids(…))`; yazma DEFINER RPC ile (`role_table_grants`, `pg_policies`) |
| Kampüs kolonu kendiliğinden dolar | `set_location_id_default()` tetikleyicisi `child_id`'den türetir (`medication_logs` üzerinde `set_location_default`) |
| Emsal "kaydet" RPC'si | `save_finance_item` (`20261001100000_g99_finans_kalem_katalogu.sql`) |
| Sayaç RPC'si rol dallı | `get_pending_counts` owner / admin dalı 7 anahtar döner (`mazeret … eksik_evrak`); pgTAP `80_g30_bildirim_sayaclari.sql` |
| İşlem kaydı kataloğu | `packages/shared/src/audit-actions.ts` + `apps/web/src/features/audit/etiketler.ts` |
| Menü ve hızlı eylem | `YONETICI_KATEGORILER` İletişim grubu 4 öğe; `YONETICI_HIZLI_EYLEMLER` 7 eylem; e2e `yeni-menusu.spec.ts` `toHaveCount(7)` |
| Veri paketleri | okul paketi 32 katalog sayfası (`tests/features/data-export-paketler.test.ts` `toBe(32)`); çocuk paketi 14 sayfa (Y4-1) |
| İzin anahtarı | `role_can` 30 anahtar; `org.admin` = owner / admin (yeni anahtar AÇILMAZ — üç aynalı izin matrisi Y5'e dek sabit) |
| Son pgTAP dosyası | `144_g114_profil_uyelik_rls.sql` → yeni dosya `145_…` |

## Lider kararları (onayda bağlayıcı; itiraz edilebilir)

- **F1 — Erişim:** okuma ve yazma `org.admin` (kurucu + yönetici). Öğretmen, muhasebe ve veli görmez, yazamaz.
- **F2 — Kanallar (veritabanı değeri → etiket):** `telefon` → "Telefon" · `yuz_yuze` → "Yüz yüze" · `whatsapp` →
  "WhatsApp" · `diger` → "Diğer". Özet 1–2 000 karakter.
- **F3 — Takip:** takip günü isteğe bağlı; "Takip tamamlandı" işaretlenene dek, günü gelen / geçen not panoda
  "Dikkat Gerektirenler"de ve zilde "Takip bekleyen görüşme" olarak sayılır.
- **F4 — Silme kalıcıdır** (onay penceresiyle); çocuk kaydı silinirse notları da silinir (`on delete cascade`).
  İşlem kaydına yalnız "kaydedildi / silindi" ve çocuk kimliği yazılır; özet metni işlem kaydına GİRMEZ.
- **F5 — Menüde yeri:** İletişim grubunda Duyurular'dan sonra, Takvim'den önce "Görüşme Notları" (`/meeting-notes`).
  "Yeni" menüsüne "Görüşme Notu Ekle" (iletişim grubu, "Etkinlik Ekle"den sonra). Menünün son sırası Y4-8'de kurulur.
- **F6 — Veri paketleri:** not tablosu okul veri paketine (32 → 33 sayfa) ve çocuk veri paketine (14 → 15 sayfa;
  "Görüşme Notları", "KVKK Talepleri"nden sonra) eklenir — KVKK erişim hakkı eksik kalmasın.
- **F7 — Çocuk detayında ayrı bir "Görüşmeler" sekmesi bu koşuda YOK** (istenmedi); ekrandaki çocuk süzgeci yeter.
- **F8 — e2e:** senaryoyu P3 yazar; öbür paketler bitince lider `db reset` + `build` yapar ve P3'e İKİNCİ TUR olarak
  tek spec'i koşturur (Y4-1 dersi).

## Paketler arası arayüz (önceden sabit)

**Tablo `public.guardian_meeting_notes`** (P1 kurar):

| Kolon | Tip / kısıt |
|---|---|
| `id` | `uuid` birincil anahtar, `gen_random_uuid()` |
| `organization_id` | `uuid not null` → `organizations` (`on delete cascade`) |
| `location_id` | `uuid not null` → `locations`; `set_location_id_default()` tetikleyicisi doldurur |
| `child_id` | `uuid not null` → `children` (`on delete cascade`) |
| `meeting_date` | `date not null` |
| `channel` | `text not null`, `check (channel in ('telefon','yuz_yuze','whatsapp','diger'))` |
| `summary` | `text not null`, `check (length(summary) between 1 and 2000)` |
| `follow_up_date` | `date` (boş olabilir) |
| `follow_up_done_at` | `timestamptz` (boş = tamamlanmadı) |
| `created_by` | `uuid not null` (çağıran; öbür tablolardaki `created_by` kalıbı) |
| `created_at`, `updated_at` | `timestamptz not null default now()` |

RLS açık; tek politika `guardian_meeting_notes_admin_select` (`org.admin` + kampüs süzgeci); `grant select … to
authenticated`; INSERT / UPDATE / DELETE hakkı YOK (yalnız RPC).

**RPC'ler (P1; SECURITY DEFINER, `search_path = public`, G40 üçlü revoke + `grant execute … to authenticated`):**
- `save_guardian_meeting_note(p_org uuid, p jsonb) returns uuid` — `p` anahtarları: `id` (varsa günceller),
  `child_id`, `meeting_date`, `channel`, `summary`, `follow_up_date` (boş olabilir), `follow_up_done` (boolean;
  `true` → `follow_up_done_at = now()`, `false` → `null`). Hatalar: `yetkisiz`, `gecersiz_girdi`, `bulunamadi`.
  Audit `meeting_note.saved`, `entity_type = 'meeting_note'`, `diff = {"child_id": …}`.
- `delete_guardian_meeting_note(p_org uuid, p_id uuid) returns void` — hatalar `yetkisiz`, `bulunamadi`;
  audit `meeting_note.deleted`, aynı diff.
- `get_pending_counts` owner / admin dalına `gorusme_takip` anahtarı: `follow_up_date <= İstanbul bugünü` ve
  `follow_up_done_at is null` olan not sayısı (dalın mevcut kampüs süzgeci kalıbıyla). Öbür dallar ve anahtarlar AYNEN.

**İstemci sözleşmesi:**
- Paylaşılan şema `packages/shared/src/meeting-notes.ts` (P2): `GORUSME_KANALLARI = ['telefon','yuz_yuze','whatsapp','diger'] as const`,
  `gorusmeNotuSchema` (zod; sınırlar F2), `type GorusmeNotuInput`.
- Rota bileşeni: `apps/web/src/routes/meeting-notes/index.tsx` varsayılan dışa aktarım (P2 yazar; P3 `router.tsx`e bağlar).
- Sorgu parametreleri: `/meeting-notes?yeni=1` ekleme penceresini açık başlatır; `/meeting-notes?takip=bekleyen` "takip
  bekleyenler" süzgecini açık başlatır.
- Sayaç tipi: `PendingCounts.gorusme_takip?: number` (`features/notifications/api.ts`, P3).
- Metin anahtarları: menü `NAV_METIN.oge.gorusmeNotlari` = "Görüşme Notları"; hızlı eylem
  `LAYOUT_METIN.hizliEylem.gorusmeNotuEkle` = "Görüşme Notu Ekle"; zil / pano satırı "Takip bekleyen görüşme".
- İşlem kaydı etiketleri (P4): `meeting_note.saved` → "Görüşme notu kaydedildi", `meeting_note.deleted` → "Görüşme notu silindi".

## Paketler (dosyalar çakışmaz; yollar depo köküne göre)

### P1 — Veritabanı: tablo, RLS, RPC, sayaç, pgTAP, belge · efor `high` · veritabanı komutlarının TEK sahibi

**Dosyalar (tam liste):**
- Yeni: `supabase/migrations/20261118100000_y4_gorusme_notlari.sql`, `supabase/tests/database/145_y4_gorusme_notlari.sql`
- Değişir: `supabase/tests/database/95_g40_grant_paritesi.sql`, `supabase/tests/database/80_g30_bildirim_sayaclari.sql`,
  `teknik-mimari.md` (§13 ve §19 HARİÇ)

**İş:** arayüz bölümündeki tablo + indeksler (`organization_id, child_id` ve takip sorgusu için) + tetikleyici + RLS +
grant + iki RPC; `get_pending_counts` gövdesi yerel KATALOGDAN alınıp yalnız owner / admin dalına yeni anahtar eklenir
(`create or replace`, ACL korunur). Başta geri alma yorumu; `not in (select …)` yasak; yeni işlevlerde üçlü revoke.
pgTAP kırmızı-önce (`145`): owner kaydeder / günceller / siler + audit satırları · admin kaydeder · öğretmen, muhasebe,
veli `yetkisiz` · başka okulun çocuğu `yetkisiz` · geçersiz kanal / boş özet / 2 001 karakter `gecersiz_girdi` · RLS:
owner kendi okulunu görür, başka okulu görmez; öğretmen ve veli 0 satır · doğrudan INSERT / UPDATE / DELETE grant
düzeyinde reddedilir · çocuk silinince notlar gider. `80`: owner'da `gorusme_takip` sayımı (günü geçmiş 1, tamamlanmış 0,
ileri tarihli 0). `95`: yeni tablo ve iki işlev listelere gerekçeli eklenir. `teknik-mimari.md`: veri modeli, RPC
envanteri, işlem kaydı kataloğu ve ekran envanterine Y4-2 satırları (arayüz gerçekleri bu karttan).

**Kabul ölçütü:**
- `npx -y supabase@2.122.0 db reset` hatasız; `npx -y supabase@2.122.0 test db` → `Files=119`, `Result: PASS`
  (rapor `Tests=` sayısını ve değişen dosyaların eski → yeni `plan()` değerini yazar).
- `docker exec supabase_db_anaokulu psql -U postgres -d postgres -At -c "select (select count(*) from pg_tables where schemaname='public'), (select relrowsecurity from pg_class where oid='public.guardian_meeting_notes'::regclass), (select string_agg(privilege_type, ',' order by 1) from information_schema.role_table_grants where table_name='guardian_meeting_notes' and grantee='authenticated'), has_function_privilege('anon','public.save_guardian_meeting_note(uuid,jsonb)','execute')"` → `79|t|SELECT|f`.
- `cd apps/web && npx vitest run tests/migration-not-in-guard.test.ts tests/satir-atif-bekcisi.test.ts` → 0 fail.
- `node .claude/araclar/tablo-tara.js teknik-mimari.md` çıkış 0.

### P2 — Görüşme Notları ekranı · efor `medium` · `frontend-design` devrede

**Dosyalar (tam liste):**
- Yeni: `packages/shared/src/meeting-notes.ts`, `apps/web/tests/shared/meeting-notes.test.ts`,
  `apps/web/src/features/meeting-notes/api.ts`, `…/messages.ts`, `…/disa-aktarim.ts`,
  `…/components/gorusme-notu-dialog.tsx`, `…/components/gorusme-notlari-tablosu.tsx`,
  `apps/web/src/routes/meeting-notes/index.tsx`, `apps/web/tests/features/meeting-notes-api.test.ts`,
  `apps/web/tests/routes/meeting-notes.test.tsx`
- Değişir: yok. (Çocuk listesi için mevcut `features/children/api.ts` okuma işlevi İÇE AKTARILIR, değiştirilmez.)

**İş:** `/meeting-notes` sayfası: liste (tarih, çocuk, kanal, özet kısaltması, takip günü / durumu), arama + çocuk ve
"takip bekleyenler" süzgeci, "Görüşme Notu Ekle" penceresi (çocuk, tarih [varsayılan bugün], kanal, özet, takip günü),
satır eylemleri: düzenle · "Takip tamamlandı" · sil (onay penceresi). Dışa aktarma yalnız
`components/ui/disa-aktar-menusu.tsx` ile, tek tanımdan (`disa-aktarim.ts`). Dört durum: yetkisiz (`org.admin` yok) /
yükleniyor / boş (eylemli) / hata (+ "Tekrar dene"). Sorgu parametreleri arayüz bölümündeki gibi. Kanal etiketi eşlemeyle.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata (başka paketin dosyasından gelen hata raporlanır, dokunulmaz).
- `npx vitest run tests/shared/meeting-notes.test.ts tests/features/meeting-notes-api.test.ts tests/routes/meeting-notes.test.tsx tests/design-guard.test.ts tests/h1-parite-guard.test.ts` → 0 fail. Testler: dört durum · `?yeni=1`
  pencereyi açar · `?takip=bekleyen` süzgeci açar · kaydet `save_guardian_meeting_note`'u arayüzdeki anahtarlarla çağırır ·
  sil onaydan sonra `delete_guardian_meeting_note`'u çağırır · geçersiz girdi (boş özet, 2 001 karakter) gönderilmez ·
  şema dört kanalı kabul eder, beşinciyi reddeder.
- `npx eslint src/features/meeting-notes src/routes/meeting-notes ../../packages/shared/src/meeting-notes.ts` → 0 hata.

### P3 — Kabuk bağlantıları + sayaç + e2e · efor `medium` · `frontend-design` devrede · e2e'nin TEK sahibi

**Dosyalar (tam liste, `apps/web/` altında):**
- Değişir: `src/routes/router.tsx`, `src/components/layout/nav-items.ts`, `src/components/layout/hizli-eylemler-katalog.ts`,
  `src/components/layout/messages.ts` (menü, hızlı eylem ve zil metinleri), `src/features/notifications/api.ts`,
  `src/features/notifications/satir-katalogu.ts`, `src/features/dashboard/components/dikkat-gerektirenler.tsx`,
  `src/features/dashboard/messages.ts`, `scripts/ui-tarama.mjs` (yalnız yönetici rota listesi),
  `tests/nav-items-ozet.test.ts`, `tests/components/hizli-eylemler-katalog.test.ts`, `tests/appshell-lazy-guard.test.ts`,
  `tests/features/dikkat-href-senkron.test.tsx`, `tests/routes/dashboard.test.tsx`, `e2e/yeni-menusu.spec.ts`
- Yeni: `e2e/gorusme-notlari.spec.ts`

Listede adı geçen bir metin / test dosyası gerçekte başka yoldaysa (ör. menü metinlerinin durduğu dosya) DUR ve sor.

**İş:** tembel yüklenen `/meeting-notes` rotası (yönetici kabuğu altında, öbür personel rotalarıyla aynı koruyucu);
menü öğesi ve hızlı eylem (F5; `/meeting-notes?yeni=1`); zil ve pano "Dikkat Gerektirenler"e `gorusme_takip` satırı
(`/meeting-notes?takip=bekleyen`, yalnız owner / admin dalı); sayım ve bekçi testleri gerekçeli güncellenir. e2e (yeni
spec): yönetici girer → menüden Görüşme Notları → not ekler (dün tarihli takip günüyle) → listede görür → pano satırı 1
gösterir → "Takip tamamlandı" → pano satırı kaybolur → notu siler; öğretmen `/meeting-notes`ta yetkisiz ekranını görür.
Girişten sonra "Genel Durum" başlığı beklenir. `yeni-menusu.spec.ts` sayımı 7 → 8.

**Kabul ölçütü (1. tur):**
- `npx tsc --noEmit` → 0 hata (P2'nin rota dosyası henüz yoksa oluşan içe aktarma hatası raporlanır, beklenir).
- `npx vitest run tests/nav-items-ozet.test.ts tests/components/hizli-eylemler-katalog.test.ts tests/appshell-lazy-guard.test.ts tests/features/dikkat-href-senkron.test.tsx tests/routes/dashboard.test.tsx tests/features/notifications` → 0 fail.
- `npx eslint src/routes/router.tsx src/components/layout src/features/notifications src/features/dashboard e2e/gorusme-notlari.spec.ts e2e/yeni-menusu.spec.ts` → 0 hata.

**Kabul ölçütü (2. tur — lider "koş" deyince; o sırada başka işçi çalışmaz):**
- `npx playwright test --config=e2e/playwright.config.ts gorusme-notlari yeni-menusu komut-kutusu` → 0 failed.

### P4 — Veri paketleri + işlem kaydı etiketleri · efor `medium`

**Dosyalar (tam liste):**
- Değişir: `apps/web/src/features/data-export/paketler.ts`, `…/messages.ts`, `…/api.ts`, `…/tipler.ts`, `…/uret.ts`,
  `apps/web/tests/features/data-export-paketler.test.ts`, `apps/web/tests/features/data-export-uret.test.ts`,
  `apps/web/tests/features/data-export-api.test.ts`, `packages/shared/src/audit-actions.ts`,
  `apps/web/src/features/audit/etiketler.ts`, `apps/web/tests/shared/audit-actions.test.ts`,
  `apps/web/tests/features/audit-etiketleri.test.ts`, `apps/web/e2e/veri-disa-aktarma.spec.ts` (yalnız sayfa sayısı
  iddiası değişiyorsa; yazılır, KOŞULMAZ)
- Not: `tests/shared/audit-katalog-dokuman-paritesi.test.ts` kataloğu `teknik-mimari.md` ile karşılaştırır; belge satırını
  P1 yazar. Bu test P1 bitmeden kırmızı kalabilir — P4 dokunmaz, raporlar; lider tam koşuda ölçer. İki eylemin belgedeki
  yazımı: `meeting_note.saved`, `meeting_note.deleted`.

**İş:** F6 — `guardian_meeting_notes` okul paketine bir katalog sayfası (öğrenci grubunda; kolonlar: tarih, çocuk adı,
kanal [etiket], özet, takip günü, takip tamamlanma, oluşturulma) ve çocuk paketine "Görüşme Notları" sayfası
(`COCUK_SAYFA_SIRASI`nda `kvkkTalepleri`nden sonra). İki yeni işlem kaydı eylemi kataloğa ve etiket eşlemesine eklenir.

**Kabul ölçütü:**
- `cd apps/web && npx tsc --noEmit` → 0 hata.
- `npx vitest run tests/features/data-export tests/features/data-export-paketler.test.ts tests/features/data-export-uret.test.ts tests/features/data-export-api.test.ts tests/shared/audit-actions.test.ts tests/features/audit-etiketleri.test.ts` → 0 fail; iddialar: okul paketi
  katalog sayfası 33 · çocuk paketi 15 sayfa, sıra kartla birebir · iki yeni eylemin etiketi var.
- `npx eslint src/features/data-export src/features/audit ../../packages/shared/src/audit-actions.ts` → 0 hata.

> **Dosya listesi genişlemesi (2026-11-18, kullanıcı onayı "Önerilerinle devam et. a ile ilerleyelim") — lider kusuru:**
> kart yazılırken menü, hızlı eylem ve zil kataloglarının tüketici testleri ölçülmemişti; lider tam vitest koşusunda 3 dosyada
> 8 test kırmızı kaldı. Eklenenler: **P3** + `apps/web/tests/features/notifications/satir-katalogu.test.ts` (zil satırları 7 → 8)
> + `apps/web/tests/ui/kabuk-bildirim.test.tsx` ("Yeni" menüsü 7 → 8 öğe); **P2** + `apps/web/src/features/help/icerik/konular-yonetici.ts`
> (Yardım Merkezi'ne "Görüşme Notları" konusu — kullanıcı kararı (a): konu Y4-8'e bırakılmaz, şimdi yazılır) + konu sayımını
> sabitleyen `tests/features/yardim-icerik.test.ts` / `yardim-konu-sec.test.ts` / `yardim-mantik.test.ts` iddiaları.
> "Sonraki kartlara devirler"deki yardım konusu maddesi düştü.

## Her işçi için ortak kurallar (brief'e birebir girer)

- "Bu projede işçi alt oturumsun, takım lideri değilsin; kodu sen yazarsın." Yalnız kendi paketinin dosyalarına dokun;
  başka dosya gerekiyorsa ya da kart belirsizse DUR ve lidere sor.
- Depo dosyaları yalnız Edit aracıyla (önce Read); yeni dosya Write ile. Silme YOK.
- Commit, dal, push, `npm install`, `npm run build`, e2e YOK (P3'ün 2. turu hariç). Veritabanı komutları yalnız P1.
  `tsc --noEmit` başka paketin yarım işinden hata verirse o dosyaya dokunma, raporla.
- Arayüz metni i18n anahtarıyla; veritabanı değeri etiket eşlemesiyle gösterilir; tasarım token'ları; ham `<button>` /
  `<input>` yok; `dark:` yok; yoruma ve test başlığına satır numarası yazılmaz; istenmemiş özellik / soyutlama /
  komşu kod "iyileştirmesi" yok.
- Rapor: değişen dosyaların tam listesi + her kabul ölçütü için komut ve çıktı özeti + "Kapsam dışı bulgular".

## Lider kabulü (işçi raporuna dayanılmaz)

- [x] `git status --short` ↔ dört paket listesi (fazla / eksik dosya 0)
- [x] `tsc --noEmit` · tam `npx vitest run` · `npm run lint` · `npm run build` + `check:bundle` + `check:headers`
- [x] `db reset` + `test db` (119 dosya, PASS) · katalog: tablo 79, işlev 216, `get_pending_counts` farkı yalnız yeni anahtar
- [x] P3 2. tur: e2e `gorusme-notlari` + `yeni-menusu` + `komut-kutusu` yeşil; lider ayrıca `veri-disa-aktarma` + `temel-akis`
- [x] Görsel tur (açık + koyu): liste dolu / boş, ekleme penceresi, pano satırı, çocuk veri paketi 15 sayfa
- [x] `ui:tara` yönetici (375 / 1280) yeni rota dahil temiz · CLAUDE.md migration damgası `20261118100000` (lider)

> **Koşu kaydı Y4-2 (2026-11-18) — dört paket, ürün kodu geri gönderimi 0, liste genişlemesi 1 (kullanıcı onaylı), devir 0;
> commit onayı bekliyor.**
> **Kapsam:** 33 değişen + 10 yeni yol (yeni: migration, pgTAP `145`, paylaşılan şema, `features/meeting-notes/` 5 dosya, rota,
> 3 vitest, e2e spec, bu kart) = dört paket listesi + onaylı genişleme; fazla / eksik 0.
> **Lider ölçümleri (işçi raporuna dayanılmadı):** `tsc --noEmit` 0 hata · tam vitest 421 dosya / 7 959 test (taban 418 / 7 904)
> · `npm run lint` temiz · build + `check:bundle` 254,71 KB (bütçe 296) + `check:headers` · `db reset` + `test db` 119 dosya /
> 5 513 iddia PASS (taban 118 / 5 462; yeni `145` plan 47, `80` plan 25 → 26, `95` plan 32 → 35) · katalog: tablo 79, işlev 216,
> RLS açık, `authenticated` yalnız SELECT, `anon` iki işlevi çalıştıramıyor, tek politika · e2e (lider, `db reset` sonrası)
> `gorusme-notlari` + `yeni-menusu` + `komut-kutusu` + `veri-disa-aktarma` + `temel-akis` + `saglik-kayit` 11 / 11; P3 kendi 2.
> turunda üç spec'i ilk koşuda 8 / 8 geçti · `ui:tara` yönetici × 375 / 1280, 58 rota: yatay taşma 0, h1≠1 0, kırpılan eylem 0,
> başlık atlaması 4 (yol haritası §5'te Y9'a yazılı eski kalemler; `/meeting-notes` temiz).
> **Görsel tur (geçici betik, iki tema, konsol hatası 0):** boş durum + `?yeni=1` ile açılan ekleme penceresi (çocuk arama,
> tarih bugün, dört kanal, 0 / 2 000 sayacı; parametre adresten temizleniyor); takip günü dünkü not eklendikten sonra panoda ve
> zilde "Takip bekleyen görüşme 1", `?takip=bekleyen` süzgeci seçili açılıyor, liste satırında "Takip bekliyor" rozeti; Yardım
> Merkezi'nde konu görünüyor; çocuk veri paketi 15 sayfa, sıra kartla birebir ("KVKK Talepleri"nden sonra "Görüşme Notları").
> Tur notu yerel veritabanına `psql` ile eklendi (tek `insert`; kalıcı değil, sonraki `db reset` siler).
> **Lider kusurları (üçü de kart / brief):** (1) menü, hızlı eylem ve zil kataloglarının tüketici testleri kart yazılırken
> ölçülmedi → 3 test dosyası listeye sonradan eklendi (yukarıdaki genişleme notu); (2) P3 brief'i zil satırı için "süregelen"
> türünü söylüyordu, onaylı karar F3 ise "panoda ve zilde" — satır `eylem` türüne çevrildi; (3) yardım konusu Y4-8'e bırakılmıştı,
> oysa `yardim-icerik` bekçisi menüye giren her ekran için konuyu hemen istiyor.
> **Kapsam dışı bulgular (düzeltilmedi):** (1) veri paketlerinin "Görüşme Notları" sayfasında "Oluşturan" kolonu ad yerine
> kullanıcı kimliği basıyor (Y4-1'deki "Uygulayan" bulgusuyla aynı sınıf); (2) aynı sayfada kolon başlığı "Kanal", ekranda
> "Görüşme şekli"; (3) Excel'de tarih hücreleri ham tarih nesnesi olarak okunuyor (dosyada tarih biçimli; mevcut paket davranışı);
> (4) kenar çubuğunda İletişim grubu 5 öğeye çıkınca 900 px yükseklikte son öğe ("Takvim") kaydırmayla görünüyor — menü Y4-8'de
> yeniden kurulacak.
> **Dersler:** (1) bir kataloğa (menü, hızlı eylem, zil, yardım) öğe ekleyen kartta önce o kataloğu İÇE AKTARAN bütün testler
> `grep -rl` ile ölçülüp dosya listesine yazılır; (2) brief'teki her cümle kartın "Lider kararları"yla karşılaştırılır — çelişen
> cümle işçiyi yanlış yöne götürüyor; (3) iki turlu e2e (yazan işçi, öbürleri bitince koşar) işe yaradı: 8 / 8 ilk koşuda.

- [ ] 5 satırlık özet → kullanıcı onayı → tek commit:
      `feat(yerel): Görüşme Notları — tablo, erişim kuralları, ekran, takip sayacı, veri paketi sayfaları (Y4-2)`

## Sonraki kartlara devirler

- Menü sırası ve "Yeni" menüsünün 15 eylemi → Y4-8. Mesaj modülünün sökümü → Y4-9 / Y4-10.
