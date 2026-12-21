# Muhasebede Sınıf Filtresi — Tasarım (G04)

> **KAPANIŞ ŞERHİ 2026-08-21:** Bu belgedeki "G03" / "G04" adlandırması ve
> `feat/g03-muhasebe-rolu` / `feat/g04-muhasebe-sinif-filtresi` dal adları 2026-08-08 tarihli
> KENDİ iç numaralandırmasıdır — `docs/gorev-kartlari/G03-metin-envanteri.md` ve
> `G04-buton-envanteri.md` kartlarıyla İLGİSİZDİR (numara çakışması). İş UYGULANDI ve canlıdadır;
> dal adları 2026-08-20 dal politikasıyla artık tarihsel kayıttır. Gövde DEĞİŞMEDİ.

**Tarih:** 2026-08-08 · **Dal:** `feat/g04-muhasebe-sinif-filtresi` (taban: `feat/g03-muhasebe-rolu` @ f6d9440)
**Durum:** UYGULANDI (2026-08-08, `feat/g04-muhasebe-sinif-filtresi` — final tüm-dal incelemesi "Ready to merge: Yes")

## 0. Kullanıcı kararı

G03 kapanışında açık bırakılan ürün kararı ("muhasebede sınıf-filtresi Select'i boş —
işlevsel kıl ya da gizle") kullanıcıya üç seviyeyle soruldu; seçilen: **"Yalnız filtre"** —
açılır listenin seçenekleri muhasebenin zaten erişebildiği dar öğrenci listesinden (RPC)
türetilir; **veritabanına dokunulmaz**; satırlardaki renkli sınıf rozeti (ClassBadge)
muhasebede görünmemeye devam eder. Reddedilen alternatifler: "Filtre + renkli rozet"
(RPC'ye color_index migration'ı gerektirirdi) ve "Filtreyi gizle" (Görev 13'te kurulan
süzme altyapısını atıl bırakırdı).

## 1. Problem

`apps/web/src/routes/fees/index.tsx` sınıf filtresinin seçeneklerini `classesQuery`
(`fetchClasses` → `classes` tablosu) ile doldurur. `classes` tablosu RLS'te accounting'e
kapalıdır (KVKK dar kapsam, G03 spec §4) — sorgu hata vermez, **boş dizi** döner; Select
yalnız "Tümü" gösterir. Oysa süzme mekanizmasının kendisi accounting için ZATEN çalışır:
G03 Görev 13 düzeltmesi `fetchInvoicesPage`'e accounting'e özel strateji ekledi
(`accounting_children_list` RPC'sinden `class_id` eşleşmesiyle `.in('child_id', ids)` —
`20260808200000_muhasebe_cocuk_listesi_class_id.sql`). Eksik olan tek parça seçenek listesi.

## 2. Çözüm

### 2.1 `features/children/muhasebe-api.ts`
- `MuhasebeOgrenciSatiri` arayüzüne `class_id: string | null` eklenir — RPC bu kolonu
  Görev 13'ten beri döndürür, yalnız bu dosyadaki tip eksiktir (`features/fees/api.ts`'in
  bağımsız `MuhasebeRosterSatiri` tipi zaten taşır). Veri katmanında değişiklik YOK.
- Yeni saf yardımcı fonksiyon (export):
  `muhasebeSinifSecenekleri(rows: MuhasebeOgrenciSatiri[]): { id: string; name: string }[]`
  - `class_id` VEYA `class_name` null olan satırlar atlanır.
  - `class_id`'ye göre tekilleştirilir (ilk görülen ad kazanır).
  - `name.localeCompare(name2, 'tr')` ile sıralanır.

### 2.2 `routes/fees/index.tsx`
- Roster okuma: `useMuhasebeOgrencileri(yetkili && ozellikVar && isAccounting ? orgId : undefined)`
  — hook'un `enabled: Boolean(orgId)` bekçisi sayesinde muhasebe DIŞI rollerde hiç
  çalışmaz. queryKey `['muhasebe-ogrenciler', orgId]` `features/fees/api.ts:fetchMuhasebeRoster`
  ile AYNI olduğundan önbellek paylaşılır — **ek ağ isteği doğmaz**.
- Select seçenek kaynağı: `isAccounting ? muhasebeSinifSecenekleri(roster) : classes`
  (her ikisi de `{id, name}` şekline map edilir; Select JSX'i tek kalır).
- `classesQuery.enabled`'a `&& !isAccounting` eklenir — muhasebede boşuna istek atılmaz.
  `classById` muhasebede boş kalır → satır rozeti davranışı DEĞİŞMEZ (mevcut
  `sinif={... ?? undefined}` → rozet render edilmez).

### 2.3 Değişmeyenler (bilinçli)
- Diğer roller (owner/admin/teacher): seçenek kaynağı, `!inner` embed stratejisi,
  rozet — birebir aynı.
- Hiç aktif öğrencisi olmayan sınıf muhasebede seçenek üretmez (roster-türevi liste);
  süzülseydi de 0 satır dönecekti — bilgi kaybı yok, yönetici görünümünden bilinçli sapma.
- Sınıfsız öğrenciler seçenek üretmez; faturaları "Tümü"nde görünür (yönetici ile aynı).
- Arşivli öğrenci davranışı (roster aktif-only → sınıf filtresi altında arşivli
  faturalar dışarıda, "Tümü"nde içeride) Görev 13'ün mevcut davranışıdır; bu iş değiştirmez.
- `/reminders/*` sayfalarında sınıf filtresi yoktur — kapsam dışı.
- Yeni i18n metni gerekmez (mevcut `filtre.sinif`/`filtre.sinifTumu` kullanılır).

## 3. Test

- **Vitest (birim):** `muhasebeSinifSecenekleri` — tekilleştirme, null-sınıf ayıklama,
  Türkçe sıralama (ör. `Çınar` < `Lale` beklentisiyle locale kanıtı).
- **E2E (`apps/web/e2e/muhasebe.spec.ts`, mevcut `/fees` adımına ek):** seed org-A'da
  sınıflar Papatya (Elif+Can) ve Lale (Zeynep); faturalar YALNIZ Elif'te (3 adet).
  Muhasebe girişiyle: filtre açılır → "Papatya" ve "Lale" seçenekleri görünür →
  Papatya seçilir → Elif Demir satırları görünmeye devam eder → Lale seçilir →
  boş-durum (EmptyState) görünür. Side-effect'li hiçbir butona tıklanmaz.

## 4. Kapsam dışı

Renkli rozet (reddedilen seçenek), `classes` RLS'i, RPC/migration değişikliği,
`muhasebe-liste.tsx` görünümü, G02 ad önerileri.
