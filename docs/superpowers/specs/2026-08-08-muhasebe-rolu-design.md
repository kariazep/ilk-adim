# Muhasebe Rolü — Tasarım (Spec)

> **KAPANIŞ ŞERHİ 2026-08-21:** Bu belgedeki "G03" / "G04" adlandırması ve
> `feat/g03-muhasebe-rolu` / `feat/g04-muhasebe-sinif-filtresi` dal adları 2026-08-08 tarihli
> KENDİ iç numaralandırmasıdır — `docs/gorev-kartlari/G03-metin-envanteri.md` ve
> `G04-buton-envanteri.md` kartlarıyla İLGİSİZDİR (numara çakışması). İş UYGULANDI ve canlıdadır;
> dal adları 2026-08-20 dal politikasıyla artık tarihsel kayıttır. Gövde DEĞİŞMEDİ.

**Tarih:** 2026-08-08 · **Dal:** `feat/g03-muhasebe-rolu` · **Durum:** UYGULANDI (2026-08-08, feat/g03-muhasebe-rolu)
**Girdiler:** `docs/audit/01-bilgi-mimarisi.md` (G01), `docs/audit/02-adlandirma-onerisi.md` (G02),
2 keşif ajanı raporu (rol altyapısı + veli portal yapısı; bulgular bu belgeye işlendi).

## 0 · Kararlar (kullanıcı, 2026-08-08)

| Karar | Seçim |
|---|---|
| İki paketin sırası | Önce muhasebe rolü, sonra veli sayfası bölünmesi (ayrı paket, ayrı spec) |
| Muhasebe→öğrenci verisi (KVKK) | **Dar kapsam:** yalnız ad-soyad + sınıf + veli iletişimi |
| Teknik yaklaşım | **Önce merkezileştir, sonra ekle** |
| Merkezileştirme kapsamı | **Tam, ama adım adım** — tüm rol kapıları bu pakette taşınır; her adımda test takımı yeşil |
| Tasarım onayı | 7 bölümlük tasarım onaylandı (bu belge) |
| Kapsam revizyonu (plan keşfi sonrası) | **Tam merkezileştirme AYNEN teyit edildi** — gerçek envanter ~160 SQL kapısı (~30 migration dosyası) + 8 EF kapısı; dev RPC gövdeleri yeni migration'larda yeniden oluşturulacak; anahtarsız kapılar için 2 genel anahtar (`org.admin`, `org.staff`) tanımlanacak. Riskler (regresyon, süre) sunuldu, kullanıcı tam kapsamı seçti |

Varsayılanlar (sunuldu, itiraz gelmedi): kurucu/yönetici finans yetkileri aynen kalır;
muhasebeyi kurucu/yönetici davet eder; muhasebe personel koltuk sayımına dahildir;
muhasebeye ayrı bir panel ekranı yapılmaz (mevcut panelin finans kartları gösterilir).

## 1 · Amaç ve kapsam

Uygulamaya beşinci rol olarak **muhasebe** eklenir (kod değeri `accounting`, ekran etiketi
"Muhasebe" — mevcut rol değerleri İngilizce olduğu için tutarlılık; etiket her zaman ayrı
eşlemeden gelir, CLAUDE.md kuralı). CLAUDE.md'nin rol listesi ("yönetici, öğretmen,
muhasebe, veli") zaten bu rolü hedefliyordu; kod geride kalmıştı (G01 §3).

**Kapsam dışı:** veli sayfasının bölünmesi (sonraki paket); rol kapıları dışında herhangi
bir refactor; tasarım sistemi değişikliği.

## 2 · Faz 1 — Rol kapılarının merkezileştirilmesi (davranış-koruyucu)

**Sorun:** "Hangi rol neyi yapabilir" bilgisi bugün **~160 noktada** elle yazılmış
`in ('owner','admin')` listeleri hâlinde (~30 migration dosyasındaki RLS politikaları ve
RPC içi kapılar + 8 Edge Function kapısı; tam envanter plan belgesindedir). Keşif kanıtı:
merkezî `is_staff`/`has_role` yardımcı fonksiyonu YOK; yalnız `public.current_role(org)` var
(`supabase/migrations/20260727214711_platform.sql:109-122`).

**Eşleme kuralı (tam merkezileştirme):** her kapı, rol kümesi BİREBİR aynı olan mevcut bir
izin anahtarına eşlenir (ör. fees politikaları → `fees.manage`); alan-anahtarı olmayan
kapılar için iki genel anahtar tanımlanır: `org.admin` = (owner, admin) ve `org.staff` =
(owner, admin, teacher). Sahiplik koşulları (`created_by = auth.uid()` gibi) izin anahtarına
ÇEVRİLMEZ — yalnız rol-listesi parçası merkezîleşir, koşulun kalanı aynen korunur. Eşlemede
küme eşitliği implementasyon sırasında satır satır doğrulanır; eşleşmeyen küme bulunursa
durulur ve rapor edilir.

**Çözüm:** Veritabanına `public.role_can(rol text, izin text) returns boolean` fonksiyonu
eklenir — `packages/shared/src/permissions.ts` matrisinin SQL aynası (STABLE, CASE tabanlı;
ayrı veri tablosu YOK — matris migration dosyasında sürümlenir, geri alma yorumu yazılır).
Politika/RPC kapıları `current_role(org_id) = any(...)` yerine
`role_can(current_role(org_id), 'fees.manage')` kalıbına geçer.

**Adımlama (her adım ayrı commit, pgTAP yeşil olmadan sonraki adıma geçilmez):**

1. `role_can` fonksiyonu + fonksiyonun kendi pgTAP testi (matris sabitleme/kayma bekçisi).
2. Finans kapıları: `fee_plans_select`/`invoices_select`/`payments_select`
   (`20260727224120_fees.sql:74-89`), `expenses_admin_select` + `save_expense` ailesi ÜÇ
   KAPI rol kontrolleri (`20260806180000_gider_sema.sql:161-165,201-204,298-301,357-366`).
3. Üyelik/davet kapıları: `create_staff_invitation`/`change_member_role` rol kapıları
   (`20260729200000_staff_classes.sql:73,222`), `organizations_update`/`invitations_select`/
   `subscriptions_select` (`platform.sql:181-213`).
4. Kalan tüm `in ('owner','admin'[,'teacher'])` literal kapıları (grep envanteri plan
   aşamasında dosya dosya çıkarılır; ~15+ isabet).
5. Edge Function kapıları: `ai-assistant/index.ts:428-430,475-479,618-620,782-785` —
   EF içinde her istekte veritabanına ek tur atmamak için `supabase/functions/_shared`
   altında küçük bir rol-izin haritası kullanılır; harita pgTAP'taki kayma bekçisiyle aynı
   fikstürden sabitlenir.

**Kayma bekçileri:** permissions.ts matrisini sabitleyen bir vitest + `role_can`'ı
sabitleyen bir pgTAP testi; iki fikstür yan yana tutulur, biri değişip öteki değişmezse
test kırılır. (Emsal: `supabase/tests/database/42_route_counts.sql` kayma-bekçisi deseni.)

**Bu fazın kabulü:** davranış birebir aynı — mevcut pgTAP takımının tamamı + web test
takımı değişiklik gerektirmeden yeşil (yalnız yeni bekçi testleri eklenir).

## 3 · Faz 2 — Muhasebe rolünün eklenmesi

Merkezileştirme sonrası rol ekleme küçük bir değişiklik setine iner:

| Katman | Dosya (keşif kanıtı) | Değişiklik |
|---|---|---|
| Rol listesi | `packages/shared/src/roles.ts:2` | `ROLES`'e `'accounting'` |
| Etiket/rozet | `apps/web/src/components/ui/role-badge.tsx:11-23` | `ROLE_LABELS`: "Muhasebe"; renk mevcut token paletinden kimlik (accent) sınıfı — `Record<Role,…>` exhaustive olduğundan derleyici unutmayı engeller |
| İzin matrisi | `packages/shared/src/permissions.ts` | `fees.manage`(:22), `expense.manage`(:64), `reminders.use`(:73) dizilerine `'accounting'`; yeni izin: `children.finance` (dar liste RPC'si için; mevcut `nokta.tekkelime` anahtar stiline uygun) |
| SQL matrisi | Faz 1'deki `role_can` | Aynı üç izin + `children.finance` — tek migration |
| DB kısıtı | `20260803100000_saglamlastirma.sql:21-26,61-66` deseni | Yeni migration: `organization_members_role_check` + `invitations_role_check` drop → `not valid` add (`'accounting'` dahil) → `validate constraint`; başa geri alma SQL'i yorumu |
| Davet | `staff_classes.sql:77` beyaz listesi, `:108-110` koltuk sayımı, `packages/shared/src/staff.ts:6` `STAFF_ROLES`, `apps/web/src/routes/settings/members.tsx:45-50,367-371` | `'accounting'` davet edilebilir + koltuk sayımına dahil + UI seçeneği ("Muhasebe") |
| EF kapısı | `ai-assistant/index.ts:618-620` (`finance-reminder`) | muhasebe geçer; `chat`/`development-report`/`official-letter` kapıları DEĞİŞMEZ |
| Panel | `apps/web/src/routes/dashboard.tsx:59-61,201` | finans kartları izin-tabanlı gösterime geçer (`fees.manage`), öğrenci/sağlık kartları muhasebede gizli |
| Menü | `apps/web/src/components/layout/nav-items.ts` + `sidebar.tsx` | Muhasebe menüsü (bugünkü adlarla¹): Genel Durum · Aidat Yönetimi · Gelir-Gider Analizi · Manuel Hatırlatma Gönder · Otomatik Hatırlatma Kuralları (yer tutucu, diğer rollerle aynı) · Öğrenci Kayıt (dar liste). İzinsiz-öğe-herkese-görünür davranışı muhasebe için düzeltilir: muhasebe YALNIZ bu öğeleri görür (G01 6.2 hatası tekrarlanmaz) |

¹ G02'nin ad ve birleştirme önerileri ("Aidatlar", "Hatırlatmalar" tek öğe vb.) AYRI bir
karar/pakettir — bu paket ad değiştirmez, bugünkü menü adlarını kullanır.

**Pozitif yetki listesi (gerisi kapalı):** fees.manage, expense.manage, reminders.use,
children.finance. Muhasebe şunlara ERİŞEMEZ (UI'da görünmez + DB'de reddedilir):
sağlık, evrak, yoklama, günlük rapor, mesajlar, duyuru oluşturma, takvim yönetimi, sınıflar,
personel/izin/servis yönetimi, asistan, tüm ayar sayfaları. Mevcut `role === 'parent'`
negatif kapıları muhasebeyi otomatik "personel" saydığından, dar kapsamlı sayfalarda
(sağlık/evrak/yoklama/rapor/çocuk detay) kapı izin-tabanlıya çevrilir — aksi hâlde muhasebe
bu sayfalara girebilirdi (keşif bulgusu: `guards.tsx:61-66` + 10 sayfadaki negatif kalıp).

## 4 · KVKK dar kapsamı (öğrenci verisi)

- Muhasebe, `children` ve ilişkili hassas tablolara (sağlık, gelişim, evrak, medya) RLS
  düzeyinde ERİŞEMEZ (negatif pgTAP kanıtı zorunlu).
- Dar liste, SECURITY DEFINER RPC ile verilir: `accounting_children_list(org)` →
  ad-soyad, sınıf adı, veli ad + telefon/e-posta. ÜÇ KAPI kalıbı (org üyeliği → rol/izin
  `role_can(…, 'children.finance')` → org izolasyonu). STRICT/returning disiplinine uyar.
- `/children` rotası muhasebede bu RPC ile beslenen salt-okunur dar tablo gösterir; öğrenci
  detayına link YOK. Diğer roller için sayfa değişmez.
- Aidat ekranları zaten fatura üzerinden çocuk adı gösterir; ek veri açılmaz.

## 5 · Ekran durumları ve tasarım sistemi

- Değişen/yeni her ekran dört durumu korur: yükleniyor/boş/hata/yetkisiz.
- Rol rozeti rengi kimlik (accent) kuralına uyar — semantic tone kullanılmaz; Badge 5-tone
  seti genişletilmez. `/dev/showcase` rol rozeti örneği güncellenir; design-guard yeşil.
- Uygulama sırasında `frontend-design` becerisi devrede (KALICI kural).

## 6 · Test ve kanıt planı

- **pgTAP:** `01_platform.sql` CHECK kabul (accounting eklenebilir); `08_staff_classes.sql`
  davet/rol-değişim beyaz listesi; `04_fees.sql` + `40_expenses.sql` muhasebe pozitif erişim;
  YENİ negatif testler: muhasebe sağlık/evrak/çocuk tablolarında 0 satır / 42501 (emsal:
  `37_staff_members.sql` deseni); org-B çapraz kiracı izolasyonu; `role_can` kayma bekçisi.
- **Vitest:** permissions.ts bekçisi; sidebar muhasebe menü görünürlüğü; members.tsx rol
  seçenekleri; dashboard kart görünürlüğü.
- **E2E duman:** muhasebe girişi → Aidatlar açılır (veri görür), sağlık URL'ine gidince
  yetkisiz/yönlendirme, öğrenci dar listesi görünür.
- **Kapanış:** `npm run build` + `npm run lint` temiz; kabul ölçütleri plan belgesinde
  görev görev işaretlenir.

## 7 · Süreç

- Dal: `feat/g03-muhasebe-rolu` (kart numarası farklıysa yeniden adlandırılır). Yalnız
  yerel commit; push/PR aşama kapanışında (toplu push politikası).
- Her migration `supabase/migrations/` altına tarih önekiyle; başında geri alma SQL yorumu.
- Rol modeli değişikliği `teknik-mimari.md` §4'e işlenir (tek doğru kaynak kuralı).
- Prod'a migration yalnız Actions üzerinden; panelden elle şema değişikliği yok.
- Plan `writing-plans` becerisiyle yazılır; uygulama SDD görev döngüsüyle yürür.

## 8 · Açık uçlar / riskler

- **Rol adı çakışması:** `current_role` PostgreSQL'de ayrılmış sözcüğe yakındır; mevcut
  fonksiyon `public.current_role` olarak zaten çalışıyor — yeni kod aynı şemaya uyar.
- **EF haritası ile SQL matrisi ikiliği:** kayma bekçisi fikstürleri tek dosyadan türetilerek
  sınırlanır; tam tekilleştirme (codegen) bilinçli olarak kapsam dışı (YAGNI).
- **Menü adları:** bu paket G02 ad önerilerini UYGULAMAZ; ad değişikliği kararı ayrı.
- **Veli paketi etkileşimi:** yok — iki paket farklı dosya kümelerine dokunur (keşif
  raporlarıyla doğrulandı); veli paketi kendi spec'ini ayrıca alacak.
