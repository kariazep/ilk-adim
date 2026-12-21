# G109 — Dışa aktarma standardı (Excel / CSV / PDF raporu) — Uygulama Planı

> **Ajan çalışanlar için:** bu plan YALNIZ `fable-opus-sonnet` iş akışıyla dağıtılır (CLAUDE.md Orkestrasyon;
> SDD skill'inin kendi ajan dağıtımı KULLANILMAZ). Her koşu bir `Workflow({scriptPath})` çağrısıdır; kartlar
> `args.plan` olarak taşınır. Adımlar `- [ ]` ile izlenir.

**Goal:** Tablo gösteren 11 ekrana tek bir "Dışa aktar" menüsü (Excel / CSV / PDF raporu) eklemek, iki başlık
düğmesini bu menüye taşımak ve var olan 16 dışa aktarma / yazdırma noktasını gerçek tarayıcıda doğrulayıp bozuk
olanı düzeltmek.

**Architecture:** Ekran başına tek bir `DisaAktarimTanimi<T>` (sütunlar + süzgeçli tam satır kaynağı + süzgeç
özeti) yazılır; ortak `DisaAktarMenusu` bu tanımdan `lib/excel` ile .xlsx, yeni `lib/csv` ile .csv, yeni
`YazdirmaTablosu` + `lib/print` ile tarayıcı yazdırması (PDF olarak kaydet) üretir. Yazdırma alanı yalnız
yazdırma anında, `document.body`'ye portal ile mount edilir (G19 KVKK kalıbı; `PageHeader` eylem sarmalayıcısı
`data-print-hidden`).

**Tech Stack:** React 19 + TanStack Query + Radix DropdownMenu + exceljs (dinamik import, mevcut) + `print.css`
G93-E sözleşmesi + vitest/jsdom + Playwright. Yeni npm paketi YOK.

**Spec:** `docs/superpowers/specs/2026-10-14-g109-disa-aktarma-standardi-design.md` (commit `9bfa9ea8`).

---

## 0. Onay kaydı

- Kullanıcı kararları (2026-10-14, birebir): K-G109-1 "Excel + CSV (Recommended)" · K-G109-2 "Tarayıcı yazdırma
  (Recommended)" · K-G109-3 "Çekirdek + 3 ekran" · K-G109-4 "Başlıktakiler ortak menüye, karttakiler kalır
  (Recommended)" · K-G109-5 "Onaylıyorum, planı yaz (Recommended)" — spec onayı; bu yanıtın açıklaması
  `features/finance/components/excel-aktar-dugmesi.tsx` dosyasının kaldırılmasını da onaylar (kullanıcı kuralı
  "dosya silmeden önce sor" bu onayla karşılandı).
- Plan onayı (2026-10-14) — soru: "G109 uygulama planını (docs/superpowers/plans/2026-10-14-g109-disa-aktarma-standardi.md,
  commit 7af1c24f) onaylıyor musunuz? Onaylarsanız önce Koşu 0'ı (mevcut 16 noktanın gerçek tarayıcıda doğrulanması, kod
  yazılmaz) kendim yapar, sonucu raporlarım; ardından Koşu A'yı fable-opus-sonnet ile başlatırım. Her koşu bitince sonucu,
  devirleri ve commit'i raporlarım; push yok." — yanıt birebir: **"Onayla, Koşu 0 ve A'yı başlat (Recommended)"**
  (K-G109-6). Seçeneğin açıklaması: Koşu 0 → A → B → C → D → E sırayla; biri kabul edilmeden sonraki başlamaz; kod yalnız
  Sonnet'lerde, denetim Opus'ta; Fable kapıları koşup commit atar. Onay notu her koşunun `args.plan` başına birebir
  yazılır ("onay yok gerekçesiyle durma = bulgu"). Plan commit'i `7af1c24f`.
- Sayı/para biçimi kararı (2026-10-15, Koşu A Fable bulgusu üzerine) — soru: "Sayı ve para biçimi nasıl olsun? (Koşu A
  kabul edildi ve commit'lendi; bu karar Koşu B'ye kart olarak girer.)" — yanıt birebir: **"Para tipi + tam sayı/ondalık
  ayrımı (Recommended)"** (K-G109-7): `ExcelKolon` `tip: 'para'` eklenir; Excel'de para sütunu `#,##0.00`, sayı sütunu tam
  sayıda `#,##0`, ondalıklıda `#,##0.00` (hücre bazında); PDF para `1.234,50 ₺`, sayı en çok iki ondalık; CSV para `1234,50`.
  Mevcut 12 Excel noktasındaki tam-sayı sondaki virgül kusuru kendiliğinden düzelir (testlerde eski biçimi kilitleyen
  iddia YOK — `grep -rnF "#,##0" apps/web/tests apps/web/e2e` 0). Koşu B-0 T3c.

## 1. Global Constraints

- Yeni npm paketi YOK (`react-dom` `createPortal`, `lucide-react` `Download`/`FileSpreadsheet`/`FileText`/
  `Printer`/`ChevronDown`, `exceljs` dinamik import — hepsi mevcut). `.env`, CSP (`apps/web/public/_headers`),
  migration, Edge Function kodu (yardım merkezi İÇERİK dosyaları hariç) DEĞİŞMEZ; prod'a hiçbir şey uygulanmaz;
  push YOK.
- Görünür her metin bir `*_METIN` / `UI_METIN` anahtarından; ham `<button>`/`<input>` YOK (yalnız `components/ui`);
  ham hex / rastgele px / `dark:` YOK; `components/ui/*` `features/` ithal etmez (design-guard).
- Yoruma / test başlığına / belgeye satır numarası YAZILMAZ (G107 bekçisi `satir-atif-bekcisi` üç modda 0).
- Depo dosyaları YALNIZ `Edit` ile değiştirilir (önce `Read`); scratchpad serbest. Satır sonu: her dosyanın
  §2.1'deki çalışma-kopyası biçimi korunur (CRLF dosyada CRLF, LF dosyada LF); yeni dosyalar LF; `git diff
  --check` temiz. `git diff --numstat` ile yalnız karttaki değişiklik.
- Sonnet `npm run build` koşmaz; yalnız `npx tsc --noEmit` ve hedefli `npx vitest run <dosya>` (her test yolu
  karta yazılmadan `ls` ile doğrulandı — §2.4). e2e yalnız Koşu E'de, tek Sonnet, yalnız kendi spec'i (karta açık
  izin).
- Hiçbir mevcut test iddiası gevşetilmez; yalnız §2'de adı geçen testler planın söylediği biçimde güncellenir.
- Ortak sözlük (tüm koşular): `UI_METIN.disaAktar.{tetik,excel,csv,pdf,hata,bos,yukleniyor,tavan,toplamKayit,
  bosDeger,kayitYok}`; `DisaAktarimTanimi<T>`; `DISA_AKTARIM_SATIR_TAVANI = 10_000`; menü tetik metni `'Dışa aktar'`;
  dosya adı `${dosyaAdiGovdesi}_${YYYY-MM-DD}.xlsx|.csv` (İstanbul günü); `document.title` yazdırma anında
  `${belgeAdi} — gg.aa.yyyy` (`belgeAdiylaYazdir`); menü `data-testid="disa-aktar"`, tetik `aria-haspopup="menu"`
  (Radix verir).
- Kişisel veri sınırı (spec D7): öğrenci/personel/sınıf listelerinde telefon ve e-posta sütunu YOK; Veliler
  yalnız `can('org.audit')` + her indirme öncesi `logOrganizationExport({ paketler: ['veliler'], hassas: { tckn:
  false, saglik: false } })` (fail-closed).

## 1b. Review Focus (spec'in söylemediği, kullanıcıyı ısıracak beş durum — testi sahibi göreve yazıldı)

1. **CSV'de negatif sayı ve tire ile başlayan metin:** `-12,5` sayı hücresi `'` öneki ALMAZ (sayı enjeksiyon
   koruması dışında); `-` ile başlayan METİN hücresi `'-` önekini alır — T2 (`csv.test.ts`).
2. **Süzgeç değişirken ikinci tıklama:** "Excel" üretimi sürerken menü tetiği `loading`; ikinci tıklama ikinci
   `satirlariGetir` çağrısı YAPMAZ — T5 (`disa-aktar-menusu.test.tsx`).
3. **Yazdırma iptal edilince başlık:** `window.print()` sonrası `afterprint` gelmese bile alan DOM'dan kalkar;
   `document.title` `lib/print` tarafından `afterprint`te geri yüklenir — T5 (alan kalkışı) + mevcut
   `print-baslik.test.ts` (geri yükleme; değişmez).
4. **Sayfalı kaynakta boş sayfa + imleç:** `tumSayfalariOku` `rows.length === 0` dönen sayfada durur (sonsuz
   döngü yok) — T3 (`disa-aktarim.test.ts`).
5. **Veliler dışa aktarımında denetim kaydı düşmezse dosya ÜRETİLMEZ ve kullanıcı nedenini görür** (`mfa_gerekli` →
   iki aşamalı doğrulama metni) — T16 (`guardians-disa-aktarim.test.ts` + `guardians.test.tsx`).

---

## 2. Ölçümler (Fable, 2026-10-14, HEAD `9bfa9ea8`, çalışma ağacı temiz)

### 2.1 Satır sonları (`git ls-files --eol`, çalışma kopyası)

- **w/crlf:** `apps/web/src/lib/excel.ts` · `routes/dev/showcase.tsx` · `routes/fees/index.tsx` ·
  `routes/attendance/history.tsx` · `routes/children/index.tsx` · `routes/staff/index.tsx` ·
  `routes/classes/detail.tsx` · `routes/transport/index.tsx` · `routes/leave/index.tsx` · `routes/calendar/index.tsx`
  · `routes/ozet/ogretmen.tsx` · `routes/ozet/veli.tsx` · `features/attendance/messages.ts` ·
  `features/calendar/messages.ts` · `features/children/messages.ts` · `features/classes/messages.ts` ·
  `features/fees/messages.ts` · `features/guardians/messages.ts` · `features/summaries/messages.ts` ·
  `tests/print-alanlari.test.tsx` · `tests/routes/children-list.test.tsx` · `tests/routes/finance-analytics.test.tsx`.
- **w/lf:** `CLAUDE.md` · `teknik-mimari.md` · `apps/web/e2e/gelir-gider.spec.ts` · `components/ui/messages.ts` ·
  `features/finance/components/excel-aktar-dugmesi.tsx` · `features/finance/messages.ts` ·
  `features/leave/messages.ts` · `features/staff-members/messages.ts` · `features/transport/messages.ts` ·
  `routes/finance/analytics.tsx` · `routes/guardians.tsx` · `supabase/functions/help-center/icerik/konular-*.ts`.
- Kartta ölçülmeyen bir dosyaya dokunulacaksa Sonnet ÖNCE `git ls-files --eol <dosya>` koşar ve biçimi korur.
  CR sayımı `grep -c -U $'\r' <dosya>` ile (ders 14).

### 2.2 Çapalar (HEAD'deki satırlar; kart yazımından sonra dosya değişirse Opus yeniden ölçer)

| Dosya | Çapa |
|---|---|
| `apps/web/src/lib/excel.ts` | `export async function workbookIndir(workbook: Workbook, dosyaAdiGovdesi: string)` gövdesi (8 satır: `URL.createObjectURL` … `URL.revokeObjectURL`) |
| `apps/web/src/components/ui/messages.ts` | 16 satır; `yazdirma: { tarih, filtre, filtreYok, yazdiran }` bloğunun ARDINA `disaAktar` eklenir |
| `apps/web/src/routes/dev/showcase.tsx` | `SECTIONS` dizisi `{ id: 'tokens' …` ile başlar, son giriş `{ id: 'acilir-satir', title: 'Açılır satır (G96)' …` (33 giriş); import bloğu `AcilirSatirSection` ile biter |
| `apps/web/src/routes/fees/index.tsx` | `actions={` bloğu: `Planlar` Link düğmesi + `rows.length > 0 ? <Button …uretDialog.baslik>`; süzgeç şeridi `data-print-hidden` |
| `apps/web/src/routes/attendance/history.tsx` | `actions={<Button asChild variant="secondary"><Link to="/attendance">…bugunkuYoklamaAksiyonu` ; yerel `function formatSaat(iso)` (date-fns `format(new Date(iso), 'HH:mm')`) |
| `apps/web/src/routes/children/index.tsx` | `actions={` bloğu: `yeniCocuk` primary · `iceAktar.dugme` secondary · "Acil Durum Listesi" secondary (`Printer`, `acilListesiPasif`, `aria-describedby={ACIL_LISTESI_IPUCU_ID}`) + ipucu `span`; `function AcilDurumListesiYazdirmaAlani` |
| `apps/web/src/routes/staff/index.tsx` | `actions={canManage ? <>…ekle.baslik primary · iceAktar.dugme secondary</> : undefined}`; `const query = useQuery({ … fetchStaffMembers(orgId, kampusFiltresi(activeLocationId)) })` |
| `apps/web/src/routes/classes/detail.tsx` | `actions={canManage ? <>Düzenle secondary · Sınıfı Sil dangerSecondary</> : undefined}`; `childrenQuery` ilk sayfa (`fetchChildrenPage(orgId, childrenFilters, null)`) |
| `apps/web/src/routes/transport/index.tsx` | `actions={canManage ? <Button …ekle.baslik> : undefined}`; `aktifSekme` (`'guzergahlar' \| 'soforler'`), `routesQuery`/`childrenQuery`/`countsQuery` |
| `apps/web/src/routes/leave/index.tsx` | `actions={<Button …form.baslik>}`; `leavesKampus` |
| `apps/web/src/routes/calendar/index.tsx` | `actions={canManage && events.length > 0 ? <Button …yeniEtkinlik> : undefined}`; `filtrelenmis` (`useMemo`, `sekme` + `arama`) |
| `apps/web/src/routes/ozet/ogretmen.tsx` | hazır dal `<PageContainer title={K.baslik} description={baslikAciklama}>` (dosyadaki SON `PageContainer`); `OgretmenOzetTablosu satirlar` |
| `apps/web/src/routes/ozet/veli.tsx` | hazır dal `<PageContainer title={K.baslik} description={baslikAciklama}>` (dosyadaki SON `PageContainer`); `VeliOzetBloklari` sayıları + `receiptQuery` |
| `apps/web/src/routes/guardians.tsx` | `<PageContainer title={GUARDIANS_METIN.baslik} description={GUARDIANS_METIN.aciklama}>` (actions YOK); `v = useVeliler(organizationId)`; sekme `'veliler' \| 'kisiler'` |
| `apps/web/src/routes/finance/analytics.tsx` | `actions` içinde `<ExcelAktarDugmesi okulAdi … items={items} />` (Gelir Ekle · Gider Ekle · Excel · Kalemler sırası); `defterFiltrele(incomes, gelirFiltre)` / `defterFiltrele(expenses, giderFiltre)` |
| `apps/web/e2e/gelir-gider.spec.ts` | `page.getByTestId('excel-aktar').click()` + `bildirim(page, 'Defter indirildi.')` beklentisi (Excel adımı) |
| `apps/web/tests/routes/children-list.test.tsx` | `describe('ChildrenPage — Acil Durum Listesi (G22 Faz 5 fix turu 1)'` — 3 `it` (boş liste disabled + açıklama; dolu liste tıkla → sorgu + print; print alanı 4 kolon) |
| `apps/web/tests/routes/finance-analytics.test.tsx` | `describe('FinanceAnalyticsPage — Kalemler paneli ve Excel defteri (G99 Koşu D)'` — 4 `it`; "başlık eylemleri … sırasındadır" `sirali[2]` `data-testid` `'excel-aktar'`; "Excel düğmesi finansDefteriIndir'i … BİR KEZ çağırır" |
| `teknik-mimari.md` (8529 satır) | §9.3 `**Grup 3 — veri:**` satırı 5798 · §9.4 md.15 bitişi = `### 9.5` (6032) · son 7.2 bölümü `### 7.2ad G96` (5289–5355; `## 8.` 5356) · §11.1 satırları: #7 `/children` 6829, #11 `/classes/:id` 6833, #13 `/attendance/history` 6835, #18a `/staff` 6844, #18b `/leave` 6845, #18c `/transport` 6846, #25 `/fees` 6869, #25a `/finance/analytics` 6870, #32a `/calendar` 6889, #34 `/guardians` 6891, #37b/#37c `/ozet/*` 6897–6898 · §19 son satır 8455 |
| `CLAUDE.md` | `## Tasarım sistemi (özet — §9 bağlayıcı)` 25–33 |
| `supabase/functions/help-center/icerik/konular-yonetici.ts` | `yol:` `/attendance` 37 · `/children` 65 · `/guardians` 79 · `/classes` 93 · `/attendance/history` 135 · `/calendar` 207 · `/fees` 223 · `/finance/analytics` 255 · `/staff` 299 · `/leave` 324 · `/transport` 338 · `/reports/analytics` 606 |
| `konular-muhasebe.ts` | `/fees` 35 · `/finance/analytics` 69 (`adimlar` "Excel'e aktar ile seçili dönemin defterini indirin.") |
| `konular-ogretmen.ts` | `/classes` 95 · `/calendar` 229 · `/leave` 246 · `/staff` 260 · `/transport` 274 |

### 2.3 Sözleşme gerçekleri (koddan)

- `fetchInvoicesPage(orgId, filters: InvoiceFilters, cursor: InvoiceCursor | null, ozel: InvoiceFetchOptions = {},
  locationId?: string): Promise<InvoicePage>` — `InvoicePage { rows: InvoiceRow[]; nextCursor: InvoiceCursor | null }`.
- `fetchChildrenPage(orgId, filters: ChildListFilters, cursor: ChildCursor | null, locationId?: string)` →
  `{ rows: ChildRow[]; nextCursor: ChildCursor | null }`. `ChildRow { id, firstName, lastName, birthDate, status,
  photoUrl, photoConsent, classId, className, classColorIndex, primaryGuardian: { fullName; phone } | null, createdAt, locationId? }`.
- `fetchGuardiansPage(orgId, filters: GuardianFilters, cursor: GuardianCursor | null): Promise<GuardianPage>` —
  `{ rows: GuardianRow[]; nextCursor }`; `GuardianRow { id, fullName, phone, email, address, portalDurumu, cocuklar:
  GuardianChildLink[], createdAt }`; `GuardianFilters { search, portalDurumu, classId, cokCocuk }`.
- `StaffMemberRow { id, name, role, phone, email, defaultShift, weeklyShifts, userId, active, locationId? }`;
  `fullWeeklyShifts(row)`, `personelRolEtiket(role)`, `vardiyaEtiket(shift)`, `GUN_ETIKETLERI`, `GUN_SIRASI`
  (`features/staff-members/messages.ts`).
- `DailySheetRow { childId, firstName, lastName, status | null, checkInAt, checkOutAt, pickedUpBy, pickedUpByContact, note }`;
  `ATTENDANCE_METIN.durum.{present,absent,late,excused,isaretsiz}`, `ATTENDANCE_METIN.kontroller.{sinif,tarih}`.
- `ServiceRouteRow { id, name, plate, driverId?, driverName, phone, capacity, active }`; `TransportChildRow { id,
  firstName, lastName, status, routeId }`; `rotayaAtanmisCocuklar(children, routeId)`; `TRANSPORT_METIN.liste.durum.{active:'Aktif', inactive:'Pasif'}`, `.liste.soforYok`.
- `StaffLeaveRow { id, staffId, staffName, type, startDate, endDate, note, status, resolvedByName, resolutionNote, createdAt }`;
  `izinTuruEtiket(type)`, `leaveSureGunSayisi(start, end)`, `LEAVE_METIN.durum.{pending:'Beklemede', approved:'Onaylandı', rejected:'Reddedildi'}`.
- `EventRow { id, title, eventDate, type, description, location, source: 'school' | 'meb', mebKey, createdBy, createdAt }`;
  `EVENT_TYPE_LABELS`; `CALENDAR_METIN` `mebRozeti: 'MEB'`.
- `SinifSatiri { classId, className, ogretmenAdi, gelenSayisi, izinliSayisi, yokSayisi, raporYazildiMi }`;
  `SUMMARIES_METIN.ogretmen.tablo.kolonlar.{ogretmen,sinif,geldi,izinli,yok,gunlukRapor}`.
- `VeliOzetBloklariProps { veliSayisi, davetBekleyen, kvkkBekleyenSayisi, aidatGuncelOrani, okumaOrani }`;
  `SUMMARIES_METIN.veli.{kayit.baslik,kvkk.baslik,aidat.baslik,okumaOrani.baslik,etkilesim.baslik}`.
- `CHILDREN_METIN.durum.{active:'Aktif', on_leave:'İzinli', graduated:'Mezun', left:'Ayrıldı'}`, `.liste.sinifYok`,
  `.liste.veliYok`, `.liste.kolonlar.{adSoyad,yas,sinif,birincilVeli,durum,fotoRizasi,kampus}`; `childAge(birthDate)`.
- `FEE_STATUS_LABEL` (`@shared/fees`); `invoiceKalan(row)`; `FEES_METIN.faturalar.kolonlar.{cocuk,plan,vadeTarihi,tutar,kalan,durum,kampus}`,
  `.filtre.{durum,sinif,ay}`.
- `GUARDIANS_METIN.portal.{portalda,davetGonderildi,davetYok}`, `.tablo.sutunlar.{ad,telefon,eposta,cocuklar,portal}`.
- `logOrganizationExport(girdi: LogOrganizationExportInput)` (`features/data-export/api.ts`), `mapDataExportError(error)`
  (`features/data-export/messages.ts`; `mfa_gerekli` / `hiz_siniri` metinleri mevcut), `PaketKimligi` `'veliler'` dahil.
- `useProfile().fullName: string | null` (`features/auth/hooks/use-profile.ts`); `useLocations()` →
  `{ locations, activeLocationId }`; `kampusFiltresi`, `kampusKolonuGorunur`, `kampusCiktiEtiketi`.
- `toast.success/error/info` (sonner); `belgeAdiylaYazdir(belgeAdi)`; `istanbulBugun(now = new Date()): Date`.
- `YazdirmaAnteti` props `{ okulAdi, belgeAdi, logoUrl?, kampusEtiketi?, tarih?, filtreOzeti?, className? }`;
  `YazdirmaAltBilgi { yazdiran?, tarih?, sayfaNotu? }` (bugün hiçbir ekran kullanmıyor).
- `DropdownMenu*` (`components/ui/dropdown-menu.tsx`): `DropdownMenu`, `DropdownMenuTrigger`, `DropdownMenuContent`,
  `DropdownMenuItem` (`h-11`), `DropdownMenuSeparator`, `DropdownMenuLabel`; kalıp `components/layout/quick-actions.tsx`.
- `tests/functions/yardim-icerik.test.ts`: her `etiketler` öğesi (a) o konunun bir `adimlar` cümlesinde AYNEN ve (b)
  `/src/**/messages.ts` dosyalarından birinde AYNEN geçmeli (`components/ui/messages.ts` glob'a dahil).
- `tests/e2e-import-zinciri-bekcisi.test.ts` K1: `import.meta.glob('../e2e/*.spec.ts')` → yeni spec = +1 `it`
  (bugün 32 spec). Spec yalnız `../src/**/messages.ts` yaprak modüllerini DEĞER olarak ithal eder; `zod`a uzanan
  zincir KIRMIZI.
- Playwright: `baseURL http://localhost:4173`, `npm run preview -- --port 4173 --strictPort`, `globalSetup`.
  Seed hesapları: `demo-mudur@ornek.local` (kurucu), `demo-ogretmen@ornek.local`, `demo-veli@ornek.local`,
  `muhasebe-a@test.local`; parola `DemoOkul2026!`. Seed: 3 çocuk, 1 sınıf, 3 fatura, bugünün yoklaması (Elif),
  1 personel, 1 izin, 1 güzergâh, 2 etkinlik, 2 veli; **yönetici (admin) hesabı YOK**.
- Paket bütçesi `scripts/check-bundle-budget.mjs` `BUDGET_BYTES = 260 * 1024` (giriş JS gzip).

### 2.4 Test tabanı (Git Bash, `apps/web`, 2026-10-14)

`npx vitest run` — 20 dosya: `tests/routes/{fees-index,attendance-history,staff,classes-detail,transport,leave,
calendar,ozet-ogretmen,ozet-veli,guardians,children-list,finance-analytics}.test.tsx tests/print-alanlari.test.tsx
tests/excel.test.tsx tests/ui/showcase.test.tsx tests/design-guard.test.ts tests/functions/yardim-icerik.test.ts
tests/e2e-import-zinciri-bekcisi.test.ts tests/ui/yazdirma-anteti.test.tsx tests/features/finance-excel.test.ts`
→ **20 passed, 499 tests passed** (36,8 s). `it` sayıları: fees-index 37 · attendance-history 16 · staff 24 ·
classes-detail 19 · transport 22 · leave 27 · calendar 27 · ozet-ogretmen 12 · ozet-veli 16 · guardians 12 ·
children-list 30. `tests/routes/finance-analytics.test.tsx` Koşu D describe'ı `FINANCE_METIN.excel.tetik`i 6 yerde,
`FINANCE_METIN.excel.basarili`yi 1 yerde kullanır (hepsi o describe içinde). Showcase `SECTIONS` 33 giriş (test sayısı
diziden türer). Son tam vitest (G108-E3): 9 317 test.

### 2.5 Taban grep'leri (Git Bash; `grep -cF` ters bölü/`'` içeren dizgelerde — ders 19)

| Ölçüt | Taban |
|---|---|
| `grep -rlF "disa-aktar-menusu" apps/web/src \| wc -l` | 0 |
| `grep -cF "disaAktar" apps/web/src/components/ui/messages.ts` | 0 |
| `grep -rcF "DisaAktarMenusu" apps/web/src/routes --include=*.tsx \| grep -v ':0' \| wc -l` | 0 |
| `grep -cF "excel-aktar" apps/web/src/routes/finance/analytics.tsx` | 1 (import satırı: `excel-aktar-dugmesi`) |
| `grep -cF "ExcelAktarDugmesi" apps/web/src/routes/finance/analytics.tsx` | 2 |
| `ls apps/web/src/features/finance/components/excel-aktar-dugmesi.tsx` | var |
| `grep -cF "URL.createObjectURL" apps/web/src/lib/excel.ts` | 2 (1 kod satırı `workbookIndir` + 1 yorum satırı) |
| `grep -cF "Dışa aktar" supabase/functions/help-center/icerik/konular-yonetici.ts` | 0 (muhasebe 0, ogretmen 0) |
| `grep -cF "\"Excel'e aktar\"" …/konular-yonetici.ts` (etiket satırları) | 2 (Gelir-Gider + Analitik); muhasebe 1; ogretmen 0 |
| `grep -cF "defterini indirin" …/konular-yonetici.ts` (Gelir-Gider adım cümlesi; kaynakta `Excel\'e aktar` kaçışlı) | 1; muhasebe 1; ogretmen 0 |
| `grep -cF "DisaAktarMenusu" teknik-mimari.md` | 0 |
| `grep -cF "G109" teknik-mimari.md` | 0 |
| `grep -cF "G109" CLAUDE.md` | 0 |
| `ls apps/web/e2e/*.spec.ts \| wc -l` | 32 |

---

## 3. Koşu 0 — Doğrulama turu (Fable; kod yazılmaz)

Amaç: spec §6 — var olan 16 noktanın (spec §2.1) gerçek tarayıcıda çalıştığını ölçmek; bulgular karta döner.

- [ ] 0.1 Yerel yığın: `npx -y supabase@2.116.0 db reset` → `docker restart supabase_edge_runtime_anaokulu` →
  `cd apps/web && npm run build && npm run preview -- --port 4173 --strictPort` (ayrı terminal).
- [ ] 0.2 Mevcut e2e dışa aktarma spec'leri (tek komut, vitest ile eş zamanlı DEĞİL): `npx playwright test
  --config=e2e/playwright.config.ts e2e/analitik.spec.ts e2e/gelir-gider.spec.ts e2e/platform-export.spec.ts
  e2e/veri-disa-aktarma.spec.ts e2e/ogrenci-ice-aktar.spec.ts e2e/personel-ice-aktar.spec.ts
  e2e/kayit-belgesi-pdf.spec.ts e2e/aidat-kalemler.spec.ts` → beklenen 8/8 yeşil; kırmızı → bulgu.
- [ ] 0.3 Playwright MCP turu (kurucu `demo-mudur@ornek.local`; öğretmen ve veli hesaplarıyla rol-kapılı
  noktalar): spec §2.1 #1–#16 her düğme tıklanır; Excel indirmeleri `.playwright-mcp/g109-kosu0/` altına
  kaydedilip ExcelJS ile geri okunur (sayfa adı, başlık satırı, `numFmt dd.mm.yyyy`, sayı hücresi number,
  `Şğı İıĞüÖçŞ` örneği); yazdırma noktalarında `window.print` sayaçla taklit edilir + `page.emulateMedia({media:
  'print'})` tam sayfa görüntüsü (açık + koyu tema) — başlık/filtre şeridi basılmıyor, başka yazdırma alanı
  karışmıyor, `document.title` belge adı + tarih.
- [ ] 0.4 Sonuç tablosu `docs/audit/109-disa-aktarma-standardi.md` §6'ya (nokta · rol · sonuç · kanıt dosyası);
  düzeltme gerektiren her bulgu için kart: ortak altyapıysa Koşu A'ya (T1–T5 dışı yeni T), ekrana özelse ilgili
  koşuya; dosya listesi/ölçüt değişiyorsa kullanıcı onayı yeniden alınır.
- [ ] 0.5 Koşu A başlamadan `git --no-optional-locks status --porcelain` boş (tur hiçbir depo dosyasını değiştirmez).

---

## 4. Koşu A — ortak katman (Sonnet-A: lib + testleri ‖ Sonnet-B: ui + showcase + testleri)

### T1 — `lib/indir.ts` + `lib/excel.ts` devri (Sonnet-A)

**Files:** Create `apps/web/src/lib/indir.ts` · Modify `apps/web/src/lib/excel.ts` (`workbookIndir` gövdesi) ·
Test `apps/web/tests/lib/indir.test.ts` (yeni).

**Interfaces — Produces:** `export function blobIndir(blob: Blob, dosyaAdi: string): void`.

- [ ] **Adım 1 — kırmızı test** (`tests/lib/indir.test.ts`):

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blobIndir } from '../../src/lib/indir';

describe('blobIndir', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gizli bir <a download> oluşturur, tıklar, kaldırır ve nesne URL\'sini serbest bırakır', () => {
    const olustur = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sahte');
    const serbest = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const tik = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const ekle = vi.spyOn(document.body, 'appendChild');

    blobIndir(new Blob(['a'], { type: 'text/plain' }), 'deneme_2026-10-14.csv');

    expect(olustur).toHaveBeenCalledTimes(1);
    expect(tik).toHaveBeenCalledTimes(1);
    const link = ekle.mock.calls[0][0] as HTMLAnchorElement;
    expect(link.tagName).toBe('A');
    expect(link.download).toBe('deneme_2026-10-14.csv');
    expect(link.href).toBe('blob:sahte');
    expect(document.body.contains(link)).toBe(false); // removeChild çağrıldı
    expect(serbest).toHaveBeenCalledWith('blob:sahte');
  });
});
```

- [ ] **Adım 2 — koş, kırmızı gör:** `npx vitest run tests/lib/indir.test.ts` → "Failed to resolve import".
- [ ] **Adım 3 — uygula** (`lib/indir.ts`, dosya başı yorumu: G109 T1, `lib/excel.ts workbookIndir` ile `lib/csv.ts
  csvIndir`in ortak indirme ucu):

```ts
export function blobIndir(blob: Blob, dosyaAdi: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = dosyaAdi;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
```

- [ ] **Adım 4 — `lib/excel.ts` `workbookIndir`** gövdesindeki `URL.createObjectURL … URL.revokeObjectURL(url)` 8
  satırı `blobIndir(blob, \`${dosyaAdiGovdesi}_${tarih}.xlsx\`)` ile değiştirilir (`import { blobIndir } from
  './indir'`); dosya adı ve `tarih` türetimi (`istanbulBugun().toISOString().split('T')[0]`) AYNEN kalır.
- [ ] **Adım 5 — yeşil:** `npx vitest run tests/lib/indir.test.ts tests/excel.test.tsx tests/lib/excel-sayfa.test.ts`
  → hepsi yeşil (excel testleri DEĞİŞMEZ). `npx tsc --noEmit` 0.

### T2 — `lib/csv.ts` (Sonnet-A)

**Files:** Create `apps/web/src/lib/csv.ts` · Test `apps/web/tests/lib/csv.test.ts` (yeni).

**Interfaces — Produces:**
```ts
export const CSV_AYRAC = ';';
export type CsvDeger = string | number | Date | null | undefined;
export function csvHucre(deger: CsvDeger): string;                              // tırnaklama + enjeksiyon + biçim
export function csvMetniOlustur<T>(kolonlar: ExcelKolon<T>[], satirlar: T[]): string;  // BOM + başlık + veri, CRLF
export interface CsvIndirOpts<T> { dosyaAdiGovdesi: string; kolonlar: ExcelKolon<T>[]; satirlar: T[] }
export function csvIndir<T>(opts: CsvIndirOpts<T>): void;                        // text/csv;charset=utf-8, `${govde}_${YYYY-MM-DD}.csv`
```

- [ ] **Adım 1 — kırmızı test** (`tests/lib/csv.test.ts`):

```ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ExcelKolon } from '../../src/lib/excel';
import { CSV_AYRAC, csvHucre, csvIndir, csvMetniOlustur } from '../../src/lib/csv';

interface Satir { ad: string; tutar: number; tarih: Date | null; not: string | null }
const KOLONLAR: ExcelKolon<Satir>[] = [
  { baslik: 'Ad Soyad', deger: (s) => s.ad, tip: 'metin' },
  { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'sayi' },
  { baslik: 'Tarih', deger: (s) => s.tarih, tip: 'tarih' },
  { baslik: 'Not', deger: (s) => s.not, tip: 'metin' },
];

describe('csvHucre', () => {
  it('metni olduğu gibi, ayraç/tırnak/satır sonu içereni tırnaklar ve tırnağı ikiler', () => {
    expect(csvHucre('Şğı İıĞüÖçŞ')).toBe('Şğı İıĞüÖçŞ');
    expect(csvHucre('a;b')).toBe('"a;b"');
    expect(csvHucre('de"di')).toBe('"de""di"');
    expect(csvHucre('iki\nsatır')).toBe('"iki\nsatır"');
  });
  it('formül enjeksiyonunu metinde keser (= + - @ sekme CR), sayıda KESMEZ', () => {
    expect(csvHucre('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvHucre('-tire ile')).toBe("'-tire ile");
    expect(csvHucre('@x')).toBe("'@x");
    expect(csvHucre(-12.5)).toBe('-12,5');
  });
  it('sayıyı ondalık virgülle, binlik ayraçsız yazar; tarihi İstanbul gününe göre gg.aa.yyyy; null/undefined boş', () => {
    expect(csvHucre(1234.56)).toBe('1234,56');
    expect(csvHucre(7)).toBe('7');
    expect(csvHucre(new Date('2026-10-13T22:30:00Z'))).toBe('14.10.2026'); // İstanbul 01:30 → 14 Ekim
    expect(csvHucre(new Date('2026-10-14T00:00:00Z'))).toBe('14.10.2026');
    expect(csvHucre(null)).toBe('');
    expect(csvHucre(undefined)).toBe('');
  });
});

describe('csvMetniOlustur', () => {
  it('BOM + başlık satırı + veri, noktalı virgül ayraç, CRLF satır sonu, son satırdan sonra CRLF', () => {
    const metin = csvMetniOlustur(KOLONLAR, [
      { ad: 'Ayşe Çelik', tutar: 1500, tarih: new Date('2026-09-05T00:00:00Z'), not: null },
      { ad: 'Ömer; Şahin', tutar: 99.9, tarih: null, not: 'de"di' },
    ]);
    expect(metin.charCodeAt(0)).toBe(0xfeff);
    const satirlar = metin.slice(1).split('\r\n');
    expect(satirlar).toEqual([
      ['Ad Soyad', 'Tutar', 'Tarih', 'Not'].join(CSV_AYRAC),
      ['Ayşe Çelik', '1500', '05.09.2026', ''].join(CSV_AYRAC),
      ['"Ömer; Şahin"', '99,9', '', '"de""di"'].join(CSV_AYRAC),
      '',
    ]);
    expect(metin.match(/\n/g)?.length).toBe(metin.match(/\r\n/g)?.length); // her satır sonu CRLF
  });
  it('satır yoksa yalnız başlık satırını verir', () => {
    expect(csvMetniOlustur(KOLONLAR, []).slice(1)).toBe('Ad Soyad;Tutar;Tarih;Not\r\n');
  });
});

describe('csvIndir', () => {
  afterEach(() => { vi.useRealTimers(); vi.mocked(blobIndir).mockClear(); });
  it('text/csv;charset=utf-8 Blob üretir ve dosya adını govde_YYYY-MM-DD.csv olarak verir', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-14T21:30:00Z')); // İstanbul 15 Ekim 00:30
    csvIndir({ dosyaAdiGovdesi: 'aidat-listesi', kolonlar: KOLONLAR, satirlar: [] });
    expect(blobIndir).toHaveBeenCalledTimes(1);
    const [blob, ad] = vi.mocked(blobIndir).mock.calls[0];
    expect(blob.type).toBe('text/csv;charset=utf-8');
    expect(ad).toBe('aidat-listesi_2026-10-15.csv');
  });
});
```
(Dosyanın başına, ithallerden ÖNCE: `vi.mock('../../src/lib/indir', () => ({ blobIndir: vi.fn() }));` ve
`import { blobIndir } from '../../src/lib/indir';` — `lib/csv.ts` `blobIndir`i `import { blobIndir } from './indir'`
ile alır, taklit bu yüzden tutar.)

- [ ] **Adım 2 — koş, kırmızı gör:** `npx vitest run tests/lib/csv.test.ts`.
- [ ] **Adım 3 — uygula** (`lib/csv.ts`; dosya başı yorumu spec D4/D5'i özetler):

```ts
import { istanbulBugun } from '@shared/date-utils';
import type { ExcelKolon } from './excel';
import { blobIndir } from './indir';

export const CSV_AYRAC = ';';
const BOM = '﻿';
const SATIR_SONU = '\r\n';
const ENJEKSIYON_ONEKI = /^[=+\-@\t\r]/;
const TIRNAK_GEREKTIREN = /[";\r\n]/;

export type CsvDeger = string | number | Date | null | undefined;

function tarihMetni(tarih: Date): string {
  const gun = istanbulBugun(tarih);
  const gg = String(gun.getUTCDate()).padStart(2, '0');
  const aa = String(gun.getUTCMonth() + 1).padStart(2, '0');
  return `${gg}.${aa}.${gun.getUTCFullYear()}`;
}

export function csvHucre(deger: CsvDeger): string {
  if (deger === null || deger === undefined) return '';
  if (deger instanceof Date) return tarihMetni(deger);
  if (typeof deger === 'number') return String(deger).replace('.', ',');
  let metin = ENJEKSIYON_ONEKI.test(deger) ? `'${deger}` : deger;
  if (TIRNAK_GEREKTIREN.test(metin)) metin = `"${metin.replace(/"/g, '""')}"`;
  return metin;
}

export function csvMetniOlustur<T>(kolonlar: ExcelKolon<T>[], satirlar: T[]): string {
  const cikti = [kolonlar.map((k) => csvHucre(k.baslik)).join(CSV_AYRAC)];
  for (const satir of satirlar) cikti.push(kolonlar.map((k) => csvHucre(k.deger(satir))).join(CSV_AYRAC));
  return BOM + cikti.join(SATIR_SONU) + SATIR_SONU;
}

export interface CsvIndirOpts<T> { dosyaAdiGovdesi: string; kolonlar: ExcelKolon<T>[]; satirlar: T[] }

export function csvIndir<T>(opts: CsvIndirOpts<T>): void {
  const blob = new Blob([csvMetniOlustur(opts.kolonlar, opts.satirlar)], { type: 'text/csv;charset=utf-8' });
  const tarih = istanbulBugun().toISOString().split('T')[0];
  blobIndir(blob, `${opts.dosyaAdiGovdesi}_${tarih}.csv`);
}
```

- [ ] **Adım 4 — yeşil:** `npx vitest run tests/lib/csv.test.ts`; `npx tsc --noEmit` 0.

### T3 — `lib/disa-aktarim.ts` (Sonnet-A)

**Files:** Create `apps/web/src/lib/disa-aktarim.ts` · Test `apps/web/tests/lib/disa-aktarim.test.ts` (yeni).

**Interfaces — Produces (Koşu A Sonnet-B ve tüm ekran koşuları bunu TÜKETİR; adlar sözleşmedir):**
```ts
import type { ExcelKolon } from './excel';
export const DISA_AKTARIM_SATIR_TAVANI = 10_000;
export interface DisaAktarimOzetSatiri { etiket: string; deger: string }
export interface DisaAktarimSonucu<T> { satirlar: T[]; kirpildi?: boolean }
export interface DisaAktarimTanimi<T> {
  dosyaAdiGovdesi: string;             // slug; `${govde}_${YYYY-MM-DD}.xlsx|.csv`
  belgeAdi: string;                    // Excel sayfa adı (sayfaAdiTemizle), PDF başlığı, document.title
  okulAdi: string;
  logoUrl?: string | null;
  kampusEtiketi?: string;
  filtreOzeti: string | null;          // null → UI_METIN.yazdirma.filtreYok
  kolonlar: ExcelKolon<T>[];
  satirlariGetir: () => Promise<DisaAktarimSonucu<T>>;
  ozetOlustur?: (satirlar: T[]) => DisaAktarimOzetSatiri[];   // yalnız PDF
  excelIndir?: () => Promise<void>;    // spec D12 — verilirse Excel öğesi bunu çağırır (satirlariGetir ÇAĞRILMAZ)
  oncesi?: () => Promise<void>;        // spec D7 — her öğe öncesi; fırlatırsa öğe durur
  hataMetni?: (hata: unknown) => string;   // verilmezse UI_METIN.disaAktar.hata
  yazdiran?: string;
}
export async function tumSayfalariOku<T, C>(
  sayfaGetir: (imlec: C | null) => Promise<{ rows: T[]; nextCursor: C | null }>,
  tavan?: number,
): Promise<DisaAktarimSonucu<T>>;
export function sayfaAdiTemizle(ad: string): string;        // [ ] : * ? / \ → boşluk, 31 karakter, boşsa 'Rapor'
export function dosyaAdiSlug(ad: string): string;           // 'Papatya Sınıfı' → 'papatya-sinifi' (ş→s ğ→g ı→i ö→o ü→u ç→c İ→i; en çok 40)
export function sayiyiBicimle(n: number): string;          // tr-TR, en çok 2 ondalık
export function parayiBicimle(n: number): string;          // tr-TR, 2 ondalık + ' ₺'
export function tarihiBicimle(d: Date): string;            // İstanbul günü gg.aa.yyyy (csv.ts ile AYNI kural)
export function bugunGgAaYyyy(): string;
```

- [ ] **Adım 1 — kırmızı test** (`tests/lib/disa-aktarim.test.ts`):

```ts
import { describe, expect, it, vi } from 'vitest';
import {
  DISA_AKTARIM_SATIR_TAVANI, dosyaAdiSlug, parayiBicimle, sayfaAdiTemizle, sayiyiBicimle, tarihiBicimle, tumSayfalariOku,
} from '../../src/lib/disa-aktarim';

describe('tumSayfalariOku', () => {
  it('imleç zincirini sırayla okur ve satırları birleştirir', async () => {
    const sayfaGetir = vi.fn(async (imlec: number | null) => {
      if (imlec === null) return { rows: [1, 2], nextCursor: 2 };
      if (imlec === 2) return { rows: [3], nextCursor: 3 };
      return { rows: [4], nextCursor: null };
    });
    await expect(tumSayfalariOku(sayfaGetir)).resolves.toEqual({ satirlar: [1, 2, 3, 4], kirpildi: false });
    expect(sayfaGetir.mock.calls.map(([c]) => c)).toEqual([null, 2, 3]);
  });
  it('tavana ulaşınca durur, fazlasını kırpar ve kirpildi=true döner', async () => {
    const sayfaGetir = vi.fn(async (imlec: number | null) => ({ rows: [1, 2, 3], nextCursor: (imlec ?? 0) + 1 }));
    const sonuc = await tumSayfalariOku(sayfaGetir, 4);
    expect(sonuc).toEqual({ satirlar: [1, 2, 3, 1], kirpildi: true });
    expect(sayfaGetir).toHaveBeenCalledTimes(2);
  });
  it('boş sayfa + imleç dönen kaynakta sonsuz döngüye girmez', async () => {
    const sayfaGetir = vi.fn(async () => ({ rows: [], nextCursor: 'x' }));
    await expect(tumSayfalariOku(sayfaGetir)).resolves.toEqual({ satirlar: [], kirpildi: false });
    expect(sayfaGetir).toHaveBeenCalledTimes(1);
  });
  it('varsayılan tavan 10 000', () => expect(DISA_AKTARIM_SATIR_TAVANI).toBe(10_000));
});

describe('biçimleyiciler', () => {
  it('sayfaAdiTemizle yasak karakterleri siler ve 31 karaktere kırpar', () => {
    expect(sayfaAdiTemizle('Sınıf Listesi — Papatya/Sabah: [2026]')).toBe('Sınıf Listesi — Papatya Sabah 2');
    expect(sayfaAdiTemizle('***')).toBe('Rapor');
  });
  it('dosyaAdiSlug Türkçe harfleri sadeleştirir', () => {
    expect(dosyaAdiSlug('Papatya Sınıfı (Öğle) İş')).toBe('papatya-sinifi-ogle-is');
  });
  it('sayı ve para tr-TR', () => {
    expect(sayiyiBicimle(1234.5)).toBe('1.234,5');
    expect(parayiBicimle(1234)).toBe('1.234,00 ₺');
  });
  it('tarih İstanbul günü', () => {
    expect(tarihiBicimle(new Date('2026-10-13T22:30:00Z'))).toBe('14.10.2026');
  });
});
```

- [ ] **Adım 2 — koş, kırmızı gör.** `npx vitest run tests/lib/disa-aktarim.test.ts`.
- [ ] **Adım 3 — uygula** (`lib/disa-aktarim.ts`): tipler yukarıdaki sözleşmeyle; `tumSayfalariOku`:

```ts
export async function tumSayfalariOku<T, C>(
  sayfaGetir: (imlec: C | null) => Promise<{ rows: T[]; nextCursor: C | null }>,
  tavan = DISA_AKTARIM_SATIR_TAVANI,
): Promise<DisaAktarimSonucu<T>> {
  const satirlar: T[] = [];
  let imlec: C | null = null;
  for (;;) {
    const sayfa = await sayfaGetir(imlec);
    satirlar.push(...sayfa.rows);
    if (satirlar.length >= tavan) return { satirlar: satirlar.slice(0, tavan), kirpildi: true };
    if (sayfa.nextCursor === null || sayfa.rows.length === 0) return { satirlar, kirpildi: false };
    imlec = sayfa.nextCursor;
  }
}
```
`sayfaAdiTemizle`: `ad.replace(/[[\]:*?/\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 31).trim() || 'Rapor'`.
`dosyaAdiSlug`: harita `{ ç:'c', ğ:'g', ı:'i', ö:'o', ü:'u', ş:'s', İ:'i', I:'i' }` + `toLocaleLowerCase('tr')` →
`[^a-z0-9]+` → `-`, baş/son `-` kırp, 40 karakter. `tarihiBicimle` = `csv.ts tarihMetni` ile aynı gövde (iki
dosya birbirini ithal ETMEZ; `lib/csv.ts` kendi kopyasını tutar — Sonnet-A ikisini de yazdığından tek kalıp).
`sayiyiBicimle(n) = n.toLocaleString('tr-TR', { maximumFractionDigits: 2 })`; `parayiBicimle(n) = `${n.toLocaleString('tr-TR',
{ minimumFractionDigits: 2, maximumFractionDigits: 2 })} ₺``; `bugunGgAaYyyy() = tarihiBicimle(new Date())`.
- [ ] **Adım 4 — yeşil + tsc.**

### T4 — `UI_METIN.disaAktar` + `YazdirmaTablosu` (Sonnet-B)

**Files:** Modify `apps/web/src/components/ui/messages.ts` · Create `apps/web/src/components/ui/yazdirma-tablosu.tsx`
· Test `apps/web/tests/ui/yazdirma-tablosu.test.tsx` (yeni).

**Interfaces — Consumes:** T3 tipleri (`DisaAktarimOzetSatiri`, `sayiyiBicimle`, `tarihiBicimle`, `bugunGgAaYyyy`
— Sonnet-A paralel yazar; Sonnet-B sözleşmeye göre ithal eder, tsc Opus kapısında birlikte ölçülür).
**Produces:**
```ts
// components/ui/messages.ts — `yazdirma` bloğunun ardına
disaAktar: {
  tetik: 'Dışa aktar',
  excel: 'Excel dosyası (.xlsx)',
  csv: 'CSV dosyası (.csv)',
  pdf: 'PDF raporu (yazdır)',
  hata: 'Dosya oluşturulamadı. Lütfen tekrar deneyin.',
  bos: 'Dışa aktarılacak kayıt yok',
  yukleniyor: 'Veriler yükleniyor',
  kayitYok: 'Dışa aktarılacak kayıt yok',
  bosDeger: '—',
  tavan: (n: number) => `İlk ${n.toLocaleString('tr-TR')} kayıt aktarıldı; listeyi süzerek daraltın.`,
  toplamKayit: (n: number) => `Toplam ${n.toLocaleString('tr-TR')} kayıt`,
},
// components/ui/yazdirma-tablosu.tsx
export interface YazdirmaTablosuProps<T> {
  okulAdi: string; logoUrl?: string | null; belgeAdi: string; kampusEtiketi?: string; filtreOzeti: string | null;
  kolonlar: ExcelKolon<T>[]; satirlar: T[]; ozet?: DisaAktarimOzetSatiri[]; yazdiran?: string; tarih?: string;
}
export function YazdirmaTablosu<T>(props: YazdirmaTablosuProps<T>): JSX.Element;
```

- [ ] **Adım 1 — kırmızı test** (`tests/ui/yazdirma-tablosu.test.tsx`):

```tsx
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { YazdirmaTablosu } from '../../src/components/ui/yazdirma-tablosu';
import { UI_METIN } from '../../src/components/ui/messages';
import type { ExcelKolon } from '../../src/lib/excel';

interface Satir { ad: string; tutar: number; vade: Date; not: string | null }
const KOLONLAR: ExcelKolon<Satir>[] = [
  { baslik: 'Öğrenci', deger: (s) => s.ad, tip: 'metin' },
  { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'sayi' },
  { baslik: 'Vade Tarihi', deger: (s) => s.vade, tip: 'tarih' },
  { baslik: 'Not', deger: (s) => s.not, tip: 'metin' },
];
const SATIRLAR: Satir[] = [{ ad: 'Ayşe Çelik', tutar: 1250.5, vade: new Date('2026-10-05T00:00:00Z'), not: null }];

describe('YazdirmaTablosu', () => {
  it('antet, özet, tablo başlıkları ve altbilgi — sayı sağa hizalı tr-TR, tarih gg.aa.yyyy, boş değer —', () => {
    render(
      <YazdirmaTablosu okulAdi="Demo Anaokulu" belgeAdi="Aidat Listesi" kampusEtiketi="Merkez Kampüs"
        filtreOzeti="Durum: Gecikmiş" kolonlar={KOLONLAR} satirlar={SATIRLAR}
        ozet={[{ etiket: 'Toplam tutar', deger: '1.250,50 ₺' }]} yazdiran="Ömer Kaya" tarih="14.10.2026" />,
    );
    expect(screen.getByText('Demo Anaokulu')).toBeInTheDocument();
    expect(screen.getByText('Aidat Listesi')).toBeInTheDocument();
    expect(screen.getByText('Durum: Gecikmiş')).toBeInTheDocument();
    expect(screen.getByText('Toplam tutar')).toBeInTheDocument();
    const tablo = screen.getByRole('table');
    expect(within(tablo).getAllByRole('columnheader').map((th) => th.textContent)).toEqual(['Öğrenci', 'Tutar', 'Vade Tarihi', 'Not']);
    const hucreler = within(tablo).getAllByRole('cell').map((td) => td.textContent);
    expect(hucreler).toEqual(['Ayşe Çelik', '1.250,5', '05.10.2026', UI_METIN.disaAktar.bosDeger]);
    expect(within(tablo).getAllByRole('cell')[1]).toHaveClass('text-right');
    expect(screen.getByText(`${UI_METIN.yazdirma.yazdiran}: Ömer Kaya · 14.10.2026`)).toBeInTheDocument();
    expect(screen.getByText(UI_METIN.disaAktar.toplamKayit(1))).toBeInTheDocument();
  });
  it('satır yoksa tek bir "kayıt yok" satırı basar; yazdıran yoksa altbilgi satırı yok', () => {
    render(<YazdirmaTablosu okulAdi="Demo" belgeAdi="Rapor" filtreOzeti={null} kolonlar={KOLONLAR} satirlar={[]} />);
    expect(screen.getByText(UI_METIN.disaAktar.kayitYok)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(`^${UI_METIN.yazdirma.yazdiran}:`))).not.toBeInTheDocument();
    expect(screen.getByText(UI_METIN.yazdirma.filtreYok)).toBeInTheDocument();
  });
});
```

- [ ] **Adım 2 — kırmızı gör.** `npx vitest run tests/ui/yazdirma-tablosu.test.tsx`.
- [ ] **Adım 3 — uygula** (`yazdirma-tablosu.tsx`): `YazdirmaAnteti` (okulAdi/logoUrl/kampusEtiketi/belgeAdi/
  tarih/filtreOzeti) → `ozet` varsa `<dl className="mb-4 grid grid-cols-2 gap-x-6 gap-y-1 text-body">` (`dt`
  etiket, `dd` değer) → `<table className="w-full border-collapse text-left text-body">` (`thead > tr >
  th scope="col" className="border-b border-natural-border p-2"`; sayı kolonunda `text-right`; `tbody` satırları
  `border-b border-natural-border`; hücre: `Date` → `tarihiBicimle`, `number` → `sayiyiBicimle`, `null`/`''` →
  `bosDeger`; `satirlar` boşsa `<tr><td colSpan={kolonlar.length}>{kayitYok}</td></tr>`) → `YazdirmaAltBilgi
  yazdiran={yazdiran} tarih={tarih ?? bugunGgAaYyyy()} sayfaNotu={toplamKayit(satirlar.length)}`. Kök
  `<div className="flex flex-col gap-4 p-8">` (`AcilDurumListesiYazdirmaAlani` ile aynı dil); `data-print-area`
  TAŞIMAZ (sarmalayıcı menüde). Ham `<table>/<th>/<td>` serbest (design-guard yalnız button/input).
- [ ] **Adım 4 — yeşil + tsc.**

### T5 — `DisaAktarMenusu` + showcase (Sonnet-B)

**Files:** Create `apps/web/src/components/ui/disa-aktar-menusu.tsx` · Create
`apps/web/src/routes/dev/showcase/disa-aktar-section.tsx` · Modify `apps/web/src/routes/dev/showcase.tsx`
(import + `SECTIONS` sonuna `{ id: 'disa-aktar', title: 'Dışa Aktar Menüsü (G109)', element: <DisaAktarSection /> }`)
· Test `apps/web/tests/ui/disa-aktar-menusu.test.tsx` (yeni).

**Interfaces — Consumes:** T1–T3 (`xlsxIndir` mevcut, `csvIndir`, `belgeAdiylaYazdir`, `sayfaAdiTemizle`,
`bugunGgAaYyyy`, `DisaAktarimTanimi`), T4. **Produces:**
```ts
export interface DisaAktarEkOge { id: string; etiket: string; ikon?: ReactNode; onSelect: () => void; disabled?: boolean }
export interface DisaAktarMenusuProps<T> {
  tanim: DisaAktarimTanimi<T>;
  disabled?: boolean;
  disabledNedeni?: string;           // tetik `title`
  ekOgeler?: DisaAktarEkOge[];
  secenekler?: { excel?: boolean; csv?: boolean; pdf?: boolean };   // varsayılan hepsi true
  'data-testid'?: string;            // varsayılan 'disa-aktar'
}
export function baslikSatirlariUret<T>(tanim: DisaAktarimTanimi<T>, tarih?: string): string[];
// [belgeAdi, okulAdi + (kampusEtiketi ? ` — ${kampusEtiketi}` : ''), filtreOzeti === null ? UI_METIN.yazdirma.filtreYok : `${UI_METIN.yazdirma.filtre}: ${filtreOzeti}`, `${UI_METIN.yazdirma.tarih}: ${tarih ?? bugunGgAaYyyy()}`]
export function DisaAktarMenusu<T>(props: DisaAktarMenusuProps<T>): JSX.Element;
```
Davranış (spec §4.1 durum matrisi): tetik `Button variant="secondary"` (`Download` 14 + `UI_METIN.disaAktar.tetik`
+ `ChevronDown` 14), `loading={calisan !== null}`, `disabled`, `title={disabledNedeni}`; öğeler `DropdownMenuItem`
(`FileSpreadsheet`/`FileText`/`Printer` 14) `onSelect={() => void calistir('excel'|'csv'|'pdf')}`; `ekOgeler`
ikinci `DropdownMenuSeparator`den sonra. `calistir`: `calisan` doluysa dön; `oncesi` → (`excel` + `excelIndir`
varsa onu çağır, bitir) → `satirlariGetir` → `kirpildi` ise `toast.info(tavan(n))` → excel: `xlsxIndir({
dosyaAdiGovdesi, sayfaAdi: sayfaAdiTemizle(belgeAdi), baslikSatirlari: baslikSatirlariUret(tanim), kolonlar,
satirlar })`; csv: `csvIndir({ dosyaAdiGovdesi, kolonlar, satirlar })`; pdf: `setYazdirilacak(satirlar)` (calisan
pdf'te kalır). Hata: `toast.error(tanim.hataMetni?.(e) ?? UI_METIN.disaAktar.hata)`; `finally` yalnız pdf dışı
ve hata dallarında `setCalisan(null)`. `useEffect([yazdirilacak])`: `null` değilse `belgeAdiylaYazdir(belgeAdi)`
→ `setYazdirilacak(null)` → `setCalisan(null)`. Yazdırma alanı `createPortal(<div className="hidden print:block"
data-print-area data-testid="disa-aktar-yazdirma-alani"><YazdirmaTablosu … satirlar={yazdirilacak}
ozet={ozetOlustur?.(yazdirilacak)} /></div>, document.body)` — YALNIZ `yazdirilacak !== null` iken.

- [ ] **Adım 1 — kırmızı test** (`tests/ui/disa-aktar-menusu.test.tsx`; mock kalıbı `tests/excel.test.tsx` ve
  `tests/routes/reports-analytics.test.tsx` ile aynı):

```tsx
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
vi.mock('../../src/lib/excel', async (ithalAt) => ({ ...(await ithalAt<typeof import('../../src/lib/excel')>()), xlsxIndir: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../src/lib/csv', () => ({ csvIndir: vi.fn() }));
vi.mock('../../src/lib/print', () => ({ belgeAdiylaYazdir: vi.fn() }));
import { xlsxIndir } from '../../src/lib/excel';
import { csvIndir } from '../../src/lib/csv';
import { belgeAdiylaYazdir } from '../../src/lib/print';
import { Toaster } from '../../src/components/ui/toast';
import { DisaAktarMenusu, baslikSatirlariUret } from '../../src/components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../src/components/ui/messages';
import type { DisaAktarimTanimi } from '../../src/lib/disa-aktarim';

interface Satir { ad: string; tutar: number }
function tanimOlustur(ek: Partial<DisaAktarimTanimi<Satir>> = {}): DisaAktarimTanimi<Satir> {
  return {
    dosyaAdiGovdesi: 'aidat-listesi', belgeAdi: 'Aidat Listesi', okulAdi: 'Demo Anaokulu', kampusEtiketi: 'Merkez',
    filtreOzeti: 'Durum: Gecikmiş',
    kolonlar: [{ baslik: 'Öğrenci', deger: (s) => s.ad, tip: 'metin' }, { baslik: 'Tutar', deger: (s) => s.tutar, tip: 'sayi' }],
    satirlariGetir: vi.fn().mockResolvedValue({ satirlar: [{ ad: 'Ayşe', tutar: 10 }], kirpildi: false }),
    ...ek,
  };
}
beforeEach(() => { vi.mocked(xlsxIndir).mockClear(); vi.mocked(csvIndir).mockClear(); vi.mocked(belgeAdiylaYazdir).mockClear(); });
afterEach(() => { document.body.querySelectorAll('[data-print-area]').forEach((n) => n.remove()); });

describe('DisaAktarMenusu', () => {
  it('tetik + üç öğe; Excel öğesi xlsxIndir\'i türetilmiş başlık satırları, sütunlar ve satırlarla çağırır', async () => {
    const user = userEvent.setup();
    const tanim = tanimOlustur();
    render(<DisaAktarMenusu tanim={tanim} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem').map((m) => m.textContent?.trim())).toEqual([UI_METIN.disaAktar.excel, UI_METIN.disaAktar.csv, UI_METIN.disaAktar.pdf]);
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
    await waitFor(() => expect(xlsxIndir).toHaveBeenCalledTimes(1));
    const arg = vi.mocked(xlsxIndir).mock.calls[0][0];
    expect(arg.dosyaAdiGovdesi).toBe('aidat-listesi');
    expect(arg.sayfaAdi).toBe('Aidat Listesi');
    expect(arg.baslikSatirlari).toEqual(baslikSatirlariUret(tanim, arg.baslikSatirlari[3].split(': ')[1]));
    expect(arg.baslikSatirlari[1]).toBe('Demo Anaokulu — Merkez');
    expect(arg.satirlar).toEqual([{ ad: 'Ayşe', tutar: 10 }]);
  });
  it('CSV öğesi csvIndir\'i çağırır; excelIndir verilince Excel öğesi onu çağırır ve satirlariGetir çalışmaz', async () => {
    const user = userEvent.setup();
    const excelIndir = vi.fn().mockResolvedValue(undefined);
    const tanim = tanimOlustur({ excelIndir });
    render(<DisaAktarMenusu tanim={tanim} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.csv }));
    await waitFor(() => expect(csvIndir).toHaveBeenCalledWith(expect.objectContaining({ dosyaAdiGovdesi: 'aidat-listesi' })));
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
    await waitFor(() => expect(excelIndir).toHaveBeenCalledTimes(1));
    expect(tanim.satirlariGetir).toHaveBeenCalledTimes(1); // yalnız CSV için
    expect(xlsxIndir).not.toHaveBeenCalled();
  });
  it('PDF öğesi yazdırma alanını yalnız window.print anında DOM\'da tutar, belge adıyla yazdırır, sonra kaldırır', async () => {
    const user = userEvent.setup();
    let printAnindaAlanVar = false;
    vi.mocked(belgeAdiylaYazdir).mockImplementation(() => { printAnindaAlanVar = document.body.querySelector('[data-print-area]') !== null; });
    render(<DisaAktarMenusu tanim={tanimOlustur()} />);
    expect(document.body.querySelector('[data-print-area]')).toBeNull();
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.pdf }));
    await waitFor(() => expect(belgeAdiylaYazdir).toHaveBeenCalledWith('Aidat Listesi'));
    expect(printAnindaAlanVar).toBe(true);
    await waitFor(() => expect(document.body.querySelector('[data-print-area]')).toBeNull());
  });
  it('üretim sürerken ikinci tıklama ikinci satirlariGetir çağrısı yapmaz (loading)', async () => {
    const user = userEvent.setup();
    let coz: (v: { satirlar: Satir[] }) => void = () => undefined;
    const satirlariGetir = vi.fn(() => new Promise<{ satirlar: Satir[] }>((r) => { coz = r; }));
    render(<DisaAktarMenusu tanim={tanimOlustur({ satirlariGetir })} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.csv }));
    expect(screen.getByRole('button', { name: /dışa aktar|yükleniyor/i })).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByRole('button', { name: /dışa aktar|yükleniyor/i })).toBeDisabled();
    coz({ satirlar: [] });
    await waitFor(() => expect(csvIndir).toHaveBeenCalledTimes(1));
    expect(satirlariGetir).toHaveBeenCalledTimes(1);
  });
  it('kirpildi bilgi toast\'ı; hata → hata toast\'ı (özel hataMetni öncelikli); oncesi fırlatırsa satirlariGetir çağrılmaz', async () => {
    const user = userEvent.setup();
    const { unmount } = render(<><Toaster /><DisaAktarMenusu tanim={tanimOlustur({ satirlariGetir: vi.fn().mockResolvedValue({ satirlar: [], kirpildi: true }) })} /></>);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.csv }));
    expect(await screen.findByText(UI_METIN.disaAktar.tavan(0))).toBeInTheDocument();
    unmount();
    const satirlariGetir = vi.fn();
    render(<><Toaster /><DisaAktarMenusu tanim={tanimOlustur({ oncesi: vi.fn().mockRejectedValue(new Error('mfa_gerekli')), hataMetni: () => 'Özel hata', satirlariGetir })} /></>);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    await user.click(screen.getByRole('menuitem', { name: UI_METIN.disaAktar.excel }));
    expect(await screen.findByText('Özel hata')).toBeInTheDocument();
    expect(satirlariGetir).not.toHaveBeenCalled();
  });
  it('disabled tetik title taşır; ekOgeler ayraçtan sonra listelenir ve onSelect çağrılır', async () => {
    const user = userEvent.setup();
    const { rerender } = render(<DisaAktarMenusu tanim={tanimOlustur()} disabled disabledNedeni={UI_METIN.disaAktar.bos} />);
    const tetik = screen.getByRole('button', { name: UI_METIN.disaAktar.tetik });
    expect(tetik).toBeDisabled();
    expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.bos);
    const onSelect = vi.fn();
    rerender(<DisaAktarMenusu tanim={tanimOlustur()} ekOgeler={[{ id: 'acil', etiket: 'Acil Durum Listesi (yazdır)', onSelect }]} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }));
    expect(screen.getAllByRole('menuitem')).toHaveLength(4);
    await user.click(screen.getByRole('menuitem', { name: 'Acil Durum Listesi (yazdır)' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
  });
});
```
(Radix `DropdownMenu` jsdom'da `pointer-events` kontrolü yapar: `userEvent.setup({ pointerEventsCheck: 0 })`
gerekirse eklenir — `tests/ui/overlay.test.tsx`/`topbar` testlerinin menü kalıbı neyse o.)

- [ ] **Adım 2 — kırmızı gör.** `npx vitest run tests/ui/disa-aktar-menusu.test.tsx`.
- [ ] **Adım 3 — uygula** (`disa-aktar-menusu.tsx` — ithaller yalnız `react`, `react-dom`, `lucide-react`, `./button`,
  `./dropdown-menu`, `./toast`, `./messages`, `./yazdirma-tablosu`, `../../lib/{excel,csv,print,disa-aktarim}`).
- [ ] **Adım 4 — showcase bölümü** (`disa-aktar-section.tsx`): üç örnek — hazır (sahte tanım, `satirlariGetir`
  bellek içi 3 satır), kapalı (`disabled` + `disabledNedeni`), ek öğeli; altında "PDF raporu önizlemesi" başlığıyla
  `YazdirmaTablosu`nun ekranda görünür bir kopyası (`data-print-area` TAŞIMAZ). `showcase.tsx`e import + `SECTIONS`
  sonuna giriş.
- [ ] **Adım 5 — yeşil:** `npx vitest run tests/ui/disa-aktar-menusu.test.tsx tests/ui/yazdirma-tablosu.test.tsx
  tests/ui/showcase.test.tsx tests/design-guard.test.ts` → yeşil (showcase `SECTION_TITLES.length` 34); `npx tsc --noEmit` 0.

### Koşu A kabul ölçütleri

1. `npx tsc --noEmit` (apps/web) 0 hata; `npx eslint . && npx eslint ../../packages/shared` 0 (Fable kapısı).
2. `npx vitest run tests/lib/indir.test.ts tests/lib/csv.test.ts tests/lib/disa-aktarim.test.ts
   tests/ui/yazdirma-tablosu.test.tsx tests/ui/disa-aktar-menusu.test.tsx tests/ui/showcase.test.tsx
   tests/design-guard.test.ts tests/excel.test.tsx tests/lib/excel-sayfa.test.ts tests/print-alanlari.test.tsx
   tests/ui/yazdirma-anteti.test.tsx` → tüm dosyalar yeşil; `showcase` `SECTION_TITLES.length === 34`.
3. `grep -cF "disaAktar" apps/web/src/components/ui/messages.ts` 0 → ≥ 1; `grep -rlF "disa-aktar-menusu"
   apps/web/src | wc -l` 0 → ≥ 2 (showcase bölümü + menü dosyasının kendisi).
4. `components/ui/disa-aktar-menusu.tsx` ve `yazdirma-tablosu.tsx` içinde `features/` ithali 0; ham `<button`/`<input` 0;
   `#` ile başlayan hex 0 (`grep -cE "#[0-9a-fA-F]{3,6}\b"` 0); `dark:` 0.
5. `lib/excel.ts` `workbookIndir` `blobIndir`e devreder: `grep -cF "URL.createObjectURL" apps/web/src/lib/excel.ts` 2 → 1
   (yalnız yorum satırı kalır; `grep -cF "const url = URL.createObjectURL" apps/web/src/lib/excel.ts` 1 → 0);
   `tests/excel.test.tsx` DEĞİŞMEDEN yeşil.
6. Satır sonları: yeni dosyalar LF; `lib/excel.ts`, `routes/dev/showcase.tsx` CRLF korunur (`git ls-files --eol`);
   `git diff --check` temiz.
7. Yoruma satır numarası yok: `node .claude/araclar/satir-atif-tara.js --ozet` üç modda isaretsiz 0 (Fable kapısı).

**Koşu A kapsamı:** `apps/web/src/lib/indir.ts` · `apps/web/src/lib/csv.ts` · `apps/web/src/lib/disa-aktarim.ts` ·
`apps/web/src/lib/excel.ts` · `apps/web/src/components/ui/messages.ts` · `apps/web/src/components/ui/yazdirma-tablosu.tsx`
· `apps/web/src/components/ui/disa-aktar-menusu.tsx` · `apps/web/src/routes/dev/showcase.tsx` ·
`apps/web/src/routes/dev/showcase/disa-aktar-section.tsx` · `apps/web/tests/lib/indir.test.ts` ·
`apps/web/tests/lib/csv.test.ts` · `apps/web/tests/lib/disa-aktarim.test.ts` · `apps/web/tests/ui/yazdirma-tablosu.test.tsx`
· `apps/web/tests/ui/disa-aktar-menusu.test.tsx`.
**Yasaklar:** rota dosyaları, `features/**`, `print.css`, `yazdirma-anteti.tsx`, `dropdown-menu.tsx`, `button.tsx`,
mevcut testlerin iddiaları; `npm run build`; yeni bağımlılık.

---

### Koşu A sonuç kaydı (2026-10-14/15)

`wf_2b36557c-acb` — **kabul tur 0**, 4 ajan, ≈ 1,40 M token, 75,5 dk; devir 0; betik bulgusu 0. Kapı: tsc 0 · lint 0 · hedefli
vitest 15 dosya / 265 test · build 0 · giriş paketi 248,91 KB (menü girişte yok) · atıf bekçisi 0/0/0; commit `25dd0e89`.
Bölme Opus'unun plan düzeltmeleri: showcase bölüm dosyaları `ShowcaseSection` ithal etmez (sarmalamayı `showcase.tsx` yapar);
`: JSX.Element` dönüş tipi @types/react 19'da yok (`React.JSX.Element` / çıkarım); CSV BOM literali `String.fromCharCode(0xfeff)`;
exceljs `addWorksheet` baş/son tek tırnaklı sayfa adını reddeder (`sayfaAdiTemizle` kırpar); Radix `DropdownMenuTrigger`
`disabled`'ı kendi prop'undan okur (kilit tetiğe verildi); PDF alanı body'nin çocuğu olunca print.css ekranı gizlemiyordu →
menü yazdırma anında alan dışındaki body çocuklarına GEÇİCİ `data-print-govde` verir (print.css değişmedi; belgeye not).
Ret dışı bulgular → Koşu B-0 kartları: [orta, Sonnet-B] öğe seçiminde klavye odağı body'ye düşüyor (T5b); [orta, Fable]
sayı/para biçimi tek tip değil → K-G109-7 (T3c); [düşük] `ozetOlustur`/`deger` çağrıları try dışında (T5b); menü test
kapsamı (başlık satırları bağımsız iddia, `secenekler`) (T5b); `tumSayfalariOku` tam tavanda yanlış `kirpildi` (T3b); rapor
kanıtı tutarsızlığı (ders: her kanıt kendi komutunun çıktısı).

## 4b. Koşu B-0 — Koşu A bulguları + K-G109-7 para tipi (Sonnet-A: lib ‖ Sonnet-B: ui)

### T3b — `tumSayfalariOku` tam tavan (Sonnet-A)

**Files:** Modify `apps/web/src/lib/disa-aktarim.ts` · `apps/web/tests/lib/disa-aktarim.test.ts` (+1 `it`).
Davranış: `kirpildi` yalnız `satirlar.length > tavan` iken ya da `length === tavan` olup zincir bitmemişken
(`nextCursor !== null && rows.length > 0`) `true`; tam `tavan` satır + `nextCursor: null` → `kirpildi: false`.
```ts
    const sayfa = await sayfaGetir(imlec);
    satirlar.push(...sayfa.rows);
    const bitti = sayfa.nextCursor === null || sayfa.rows.length === 0;
    if (satirlar.length > tavan || (satirlar.length === tavan && !bitti)) {
      return { satirlar: satirlar.slice(0, tavan), kirpildi: true };
    }
    if (bitti) return { satirlar, kirpildi: false };
    imlec = sayfa.nextCursor;
```
- [ ] Kırmızı test: `it('tam tavan + nextCursor null → kirpildi false')` — `sayfaGetir` tek sayfa 4 satır, `nextCursor: null`,
  `tavan 4` → `{ satirlar: [1,2,3,4], kirpildi: false }`, 1 çağrı. Mevcut "tavana ulaşınca durur" testi (3+3 satır, tavan 4 →
  `kirpildi: true`, 2 çağrı) DEĞİŞMEDEN yeşil.

### T3c — K-G109-7: `ExcelKolon` `'para'` tipi — Excel + CSV (Sonnet-A)

**Files:** Modify `apps/web/src/lib/excel.ts` (CRLF) · `apps/web/src/lib/csv.ts` · `apps/web/tests/excel.test.tsx` (CRLF; +3 `it`) ·
`apps/web/tests/lib/csv.test.ts` (+2 `it`).
- `lib/excel.ts`: `tip: 'metin' | 'sayi' | 'tarih' | 'para'`; sabitler `SAYI_NUM_FMT = '#,##0.##'` KALDIRILIR, yerine
  `SAYI_TAM_NUM_FMT = '#,##0'`, `SAYI_ONDALIK_NUM_FMT = '#,##0.00'`, `PARA_NUM_FMT = '#,##0.00'`; `sayfaEkle` hücre döngüsünde:
  `'para'` → `PARA_NUM_FMT`; `'sayi'` → değer `number` ise `Number.isInteger(deger) ? SAYI_TAM_NUM_FMT : SAYI_ONDALIK_NUM_FMT`
  (değer `null` ise numFmt verilmez); `'tarih'` AYNEN. `hucreDegeri`/`genislikHesapla`/`degerUzunlugu` `'para'`yı sayı gibi
  ölçer (değişiklik gerekmez). Dosya başı yoruma G109 K-G109-7 notu; `G99-H` ve diğer yorumlar KALIR.
- `lib/csv.ts`: `csvHucre(deger: CsvDeger, tip?: ExcelKolon<unknown>['tip'])` — `number` ve `tip === 'para'` →
  `deger.toFixed(2).replace('.', ',')` (`1234,50`, `7,00`); diğer sayılar AYNEN (`String(n).replace('.', ',')`);
  `csvMetniOlustur` hücreye `k.tip` geçirir. Enjeksiyon koruması sayıya uygulanmaz (değişmez).
- [ ] Kırmızı testler — `tests/excel.test.tsx` (`geriOku` yardımcısı ile; `xlsxWorkbookOlustur`): `it('sayı hücresi tam sayıda
  #,##0, ondalıkta #,##0.00 numFmt alır')` (satırlar `{ n: 4500 }`, `{ n: 3200.5 }` → numFmt sırasıyla `'#,##0'`, `'#,##0.00'`);
  `it("'para' hücresi number tipinde ve numFmt #,##0.00")` (`{ tutar: 1250 }` → `typeof value 'number'`, numFmt `'#,##0.00'`);
  `it("'para' kolonunda null hücre numFmt almaz ve boş kalır")`. `tests/lib/csv.test.ts`: `it("'para' tipi iki ondalık ondalık
  virgülle yazar")` (`csvHucre(1234.5, 'para')` → `'1234,50'`, `csvHucre(7, 'para')` → `'7,00'`, `csvHucre(-12.5, 'para')` →
  `'-12,50'`); `it("csvMetniOlustur 'para' kolonunu iki ondalıkla, 'sayi' kolonunu olduğu gibi yazar")`.
- [ ] Yeşil: `npx vitest run tests/excel.test.tsx tests/lib/excel-sayfa.test.ts tests/lib/csv.test.ts tests/features/finance-excel.test.ts
  tests/features/data-export-uret.test.ts tests/features/drivers-excel-tarih.test.ts tests/routes/reports-analytics.test.tsx` (mevcut
  Excel tüketicileri davranış-nötr: numFmt dışında hiçbir şey değişmez); tsc 0.

### T4b — `YazdirmaTablosu` + showcase `'para'` (Sonnet-B)

**Files:** Modify `apps/web/src/components/ui/yazdirma-tablosu.tsx` · `apps/web/src/routes/dev/showcase/disa-aktar-section.tsx`
(örnek tanıma bir `'para'` sütunu: "Tutar") · `apps/web/tests/ui/yazdirma-tablosu.test.tsx` (+1 `it`).
- `hucreMetni`: `typeof deger === 'number'` → `tip === 'para' ? parayiBicimle(deger) : tip === 'sayi' ? sayiyiBicimle(deger) :
  String(deger)`; `th`/`td` sağa hizalama `kolon.tip === 'sayi' || kolon.tip === 'para'`.
- [ ] Kırmızı test: `it("'para' kolonu iki ondalık + ₺ ile ve sağa hizalı basılır")` → hücre `'1.250,50 ₺'`, `text-right`.

### T5b — Menü: klavye odağı, hata sınırı, test kapsamı (Sonnet-B)

**Files:** Modify `apps/web/src/components/ui/disa-aktar-menusu.tsx` · `apps/web/tests/ui/disa-aktar-menusu.test.tsx` (+5 `it`:
odak 1, hata sınırı 2, kapsam 2 — B-0 denetçisi düzeltti).
1. **Odak iadesi (orta):** `Button`a `tetikRef = useRef<HTMLButtonElement>(null)`; `DropdownMenuContent
   onCloseAutoFocus={(e) => { if (kilit.current) { e.preventDefault(); odakBekliyor.current = true; } }}`; `calisan`ı izleyen
   `useEffect`: `calisan === null && odakBekliyor.current` → `odakBekliyor.current = false; if (!document.activeElement ||
   document.activeElement === document.body) tetikRef.current?.focus()`. Escape ile kapanış (işlem yok) değişmez.
   Test (önce kırmızı): tetiğe `tetik.focus()` → `user.keyboard('{Enter}')` → `{ArrowDown}` → `{Enter}` (CSV) →
   `await waitFor(() => expect(csvIndir).toHaveBeenCalled())` → `expect(tetik).toHaveFocus()`.
2. **Hata sınırı (düşük):** PDF dalında `ozet` ve hücre değerleri `calistir`'in `try` bloğunda üretilir: `const ozet =
   tanim.ozetOlustur?.(sonuc.satirlar); for (const s of sonuc.satirlar) for (const k of tanim.kolonlar) k.deger(s);`
   (doğrulama geçişi) → `setYazdirilacak({ satirlar: sonuc.satirlar, ozet })`; portal `ozet={yazdirilacak.ozet}` kullanır,
   render anında `ozetOlustur` ÇAĞRILMAZ. Test: fırlatan `ozetOlustur` → hata toast'ı görünür, `[data-print-area]` hiç
   mount olmaz, `belgeAdiylaYazdir` çağrılmaz, bileşen render'da kalır; fırlatan `deger` için aynı.
3. **Test kapsamı (düşük):** `baslikSatirlariUret` iki bağımsız `toEqual` (sabit tarih `'14.10.2026'`): kampüslü + süzgeçli
   `['Aidat Listesi', 'Demo Anaokulu — Merkez', 'Filtre: Durum: Gecikmiş', 'Tarih: 14.10.2026']` ve kampüssüz + `filtreOzeti:
   null` `['Aidat Listesi', 'Demo Anaokulu', 'Filtre uygulanmadı', 'Tarih: 14.10.2026']`; `secenekler={{ csv: false }}` → 2 öğe
   (Excel, PDF) + 1 ayraç (`role="separator"`); `secenekler={{ excel: false, csv: false }}` + 1 ek öğe → öğeler [PDF, ek] +
   1 ayraç.

### Koşu B-0 kabul ölçütleri

1. `npx tsc --noEmit` 0.
2. `npx vitest run tests/lib/csv.test.ts tests/lib/disa-aktarim.test.ts tests/lib/indir.test.ts tests/ui/disa-aktar-menusu.test.tsx
   tests/ui/yazdirma-tablosu.test.tsx tests/ui/showcase.test.tsx tests/excel.test.tsx tests/lib/excel-sayfa.test.ts
   tests/design-guard.test.ts tests/features/finance-excel.test.ts tests/features/data-export-uret.test.ts
   tests/features/drivers-excel-tarih.test.ts tests/routes/reports-analytics.test.tsx` yeşil; `it` sayıları csv 6 → 8,
   disa-aktarim 11 → 12, disa-aktar-menusu 8 → 13 (B-0 denetçisi düzeltti: beş `it`), yazdirma-tablosu 4 → 5, excel 32 → 35
   (mevcut iddialar gevşemeden).
3. `grep -cF "#,##0.##" apps/web/src/lib/excel.ts` 1 → 0; `grep -cF "'para'" apps/web/src/lib/excel.ts` 0 → ≥ 2;
   `grep -cF "'para'" apps/web/src/lib/csv.ts` 0 → ≥ 1; `grep -cF "'para'" apps/web/src/components/ui/yazdirma-tablosu.tsx` 0 → ≥ 1;
   `grep -cF "onCloseAutoFocus" apps/web/src/components/ui/disa-aktar-menusu.tsx` 0 → 1.
4. Satır sonları: `lib/excel.ts` ve `tests/excel.test.tsx` CRLF korunur; diğer dosyalar LF; `git diff --check` temiz;
   `git diff --numstat` yalnız kapsam.
5. `satir-atif-tara` üç modda isaretsiz 0.

**Koşu B-0 kapsamı:** `apps/web/src/lib/excel.ts` · `apps/web/src/lib/csv.ts` · `apps/web/src/lib/disa-aktarim.ts` ·
`apps/web/src/components/ui/disa-aktar-menusu.tsx` · `apps/web/src/components/ui/yazdirma-tablosu.tsx` ·
`apps/web/src/routes/dev/showcase/disa-aktar-section.tsx` · `apps/web/tests/lib/csv.test.ts` · `apps/web/tests/lib/disa-aktarim.test.ts`
· `apps/web/tests/ui/disa-aktar-menusu.test.tsx` · `apps/web/tests/ui/yazdirma-tablosu.test.tsx` · `apps/web/tests/excel.test.tsx`.
**Yasaklar:** `components/ui/messages.ts`, `dropdown-menu.tsx`, `button.tsx`, `toast.tsx`, `print.css`, `features/**`, rota
dosyaları (showcase bölümü hariç), e2e, `npm run build`; mevcut iddiaları gevşetmek.

## 5. Koşu B — Aidatlar, Yoklama Geçmişi (Sonnet-A) ‖ Öğrenciler (+acil liste taşıma), Personel (Sonnet-B)

Ortak kalıp (her ekran): `features/<x>/disa-aktarim.ts` saf tanım + `features/<x>/messages.ts` `disaAktar` bloğu +
rota `actions` içine `<DisaAktarMenusu tanim={tanim} disabled={…} disabledNedeni={…} />` + `tests/features/<x>-disa-aktarim.test.ts`
+ rota testine `describe('… — Dışa aktar menüsü (G109)')`. Rota testlerinde `vi.mock('../../src/lib/excel')` /
`'../../src/lib/csv'` / `'../../src/lib/print'` eklenir (menü gerçek bileşen, indirme uçları taklit). Menü tetiği
locator: `getByRole('button', { name: UI_METIN.disaAktar.tetik })`.

### Koşu B-0 sonuç kaydı (2026-10-15)

`wf_d7905172-bfc` — **kabul tur 0**, 4 ajan, ≈ 1,03 M token, 52,7 dk; devir 0. `it` sayıları csv 8 · disa-aktarim 12 ·
disa-aktar-menusu 13 · yazdirma-tablosu 5 · excel 35. Fable bulgusu (düşük): plan §T5b `+4 it` / kabul `8 → 12` yanlıştı →
`+5` / `8 → 13` (düzeltildi). Ret dışı düşük bulgular → Koşu B kartları T3d ve T5c (aşağıda).

### T3d — B-0 bulgusu: Excel sütun genişliği biçimlenmiş uzunlukla (Sonnet-A)

**Files:** Modify `apps/web/src/lib/excel.ts` (CRLF) · `apps/web/tests/excel.test.tsx` (CRLF; +1 `it`).
Bulgu: `genislikHesapla` → `degerUzunlugu` sayıyı `String(deger).length` ile ölçer; Excel `'para'` hücresini `#,##0.00` ile
binlik ayraçlı basar (1 250 000 → `1.250.000,00`, 12 karakter) → sütun 10 geniş kalır, hücre `####` görünür. Düzeltme:
`degerUzunlugu(deger, tip)` — `number` için `tip === 'para'` → `deger.toLocaleString('tr-TR', { minimumFractionDigits: 2,
maximumFractionDigits: 2 }).length`; `tip === 'sayi'` → `Number.isInteger(deger) ? deger.toLocaleString('tr-TR').length :
deger.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).length`; tarih/metin/null AYNEN.
`genislikHesapla` çağrısına `kolon.tip` geçirilir. Kırmızı test (`tests/excel.test.tsx`): `it("'para' kolonunun genişliği
biçimlenmiş uzunluğa göre ölçülür (1.250.000,00 sığar)")` — satır `{ tutar: 1250000 }` → `worksheet.getColumn(1).width` ≥ 12.
Taban: `grep -cF "toLocaleString('tr-TR'" apps/web/src/lib/excel.ts` 0 → ≥ 2.

### T5c — B-0 bulgusu: odak iadesi tetiğin canlı DOM durumuna bağlı (Sonnet-B)

**Files:** Modify `apps/web/src/components/ui/disa-aktar-menusu.tsx` (yalnız `onCloseAutoFocus` koşulu + yorum).
Bulgu: işlem mikro görevlerde bitince (`satirlariGetir` hazır Promise, hemen reddetme, eşzamanlı `excelIndir`) kapanış odak
olayında `kilit.current` çoktan false olur ama tetik DOM'da hâlâ `disabled` → Radix odağı veremez, `odakBekliyor`
işaretlenmez. Düzeltme: `if (kilit.current || tetikRef.current?.disabled) { e.preventDefault(); odakBekliyor.current = true; }`
(`onCloseAutoFocus` dizesi dosyada yine TAM 1 kez). Mevcut 13 `it` aynen yeşil; deterministik regresyon testi zamanlayıcı
sırasını denetlemeyi gerektirdiğinden (react-dom yüklenmeden `setImmediate`/`MessageChannel` kaldırma) bu koşuda test EKLENMEZ —
rapora "ölçüm notu" olarak yazılır. Taban: `grep -cF "tetikRef.current?.disabled" apps/web/src/components/ui/disa-aktar-menusu.tsx` 0 → 1.

### T6 — Aidatlar `/fees` (Sonnet-A)

**Files:** Create `apps/web/src/features/fees/disa-aktarim.ts` · Modify `apps/web/src/features/fees/messages.ts`
(`faturalar` bloğunun kardeşi olarak `disaAktar`) · Modify `apps/web/src/routes/fees/index.tsx` (`actions` bloğu:
"Planlar" ile primary arasına menü) · Test `apps/web/tests/features/fees-disa-aktarim.test.ts` (yeni) ·
`apps/web/tests/routes/fees-index.test.tsx` (+describe).

**Interfaces — Produces:**
```ts
// features/fees/messages.ts
disaAktar: {
  belgeAdi: 'Aidat Listesi', dosyaAdiGovdesi: 'aidat-listesi',
  kolonlar: { ogrenci: 'Öğrenci', sinif: 'Sınıf', plan: 'Plan', vadeTarihi: 'Vade Tarihi', tutar: 'Tutar', odenen: 'Ödenen', kalan: 'Kalan', durum: 'Durum', not: 'Not', kampus: 'Kampüs' },
  sinifYok: 'Sınıf yok', planYok: '—',
  ozet: { toplam: 'Toplam tutar', odenen: 'Ödenen', kalan: 'Kalan' },
  filtre: { durum: 'Durum', sinif: 'Sınıf', ay: 'Ay', kampus: 'Kampüs' },
},
// features/fees/disa-aktarim.ts
export interface AidatTanimArgs {
  orgId: string; okulAdi: string; logoUrl: string | null; yazdiran?: string;
  filters: InvoiceFilters; isAccounting: boolean; locationId: string | undefined;
  kampusEtiketi: string | undefined; kampusGorunur: boolean; kampusAdi: (locationId: string | undefined) => string;
  sinifAdi: (classId: string | null) => string | null;     // null → sinifYok
  ayEtiketi: (month: string | null) => string | null;      // ekranın ay seçeneği etiketi
}
export function aidatKolonlari(args: Pick<AidatTanimArgs, 'kampusGorunur' | 'kampusAdi' | 'sinifAdi'>): ExcelKolon<InvoiceRow>[];
export function aidatFiltreOzeti(args: Pick<AidatTanimArgs, 'filters' | 'sinifAdi' | 'ayEtiketi' | 'kampusEtiketi'>): string | null;
export function aidatOzeti(satirlar: InvoiceRow[]): DisaAktarimOzetSatiri[];   // toplam/ödenen/kalan parayiBicimle
export function aidatTanimiOlustur(args: AidatTanimArgs): DisaAktarimTanimi<InvoiceRow>;
// satirlariGetir: tumSayfalariOku((imlec) => fetchInvoicesPage(args.orgId, args.filters, imlec, { isAccounting: args.isAccounting }, args.locationId))
```
Sütunlar (sırayla): Öğrenci `${childFirstName} ${childLastName}` · Sınıf `sinifAdi(classId) ?? sinifYok` · Plan
`feePlanName ?? planYok` · Vade Tarihi `new Date(dueDate)` (tarih) · Tutar `amount` (**para** — K-G109-7) · Ödenen `paidTotal`
(**para**) · Kalan `invoiceKalan(row)` (**para**) · Durum `FEE_STATUS_LABEL[status]` · Not `note` · [Kampüs
`kampusAdi(locationId)` yalnız `kampusGorunur`]. Süzgeç özeti: seçili olan parçalar ` · ` ile (`Durum: Gecikmiş · Sınıf: Papatya · Ay: Ekim
2026 · Kampüs: Merkez`), hiçbiri yoksa `null`. Rota: `disabled={rows.length === 0 || query.isPending}`,
`disabledNedeni` = `bos` / `yukleniyor`; `ayEtiketi` ekranın `ayFiltresiSecenekleri` etiketinden; `isAccounting`
rotadaki aynı değişken; `yazdiran = useProfile().fullName ?? undefined`.

- [ ] **Adım 1 — kırmızı test** (`tests/features/fees-disa-aktarim.test.ts`): `aidatKolonlari` başlıkları =
  `FEES_METIN.disaAktar.kolonlar` değerleri (kampüs açık/kapalı iki varyant); bir `InvoiceRow` için `deger`
  dönüşleri (ad soyad birleşimi, `invoiceKalan`, `FEE_STATUS_LABEL`, `Date` vade); `aidatFiltreOzeti` (hepsi boş →
  `null`; üçü seçili → birebir dize); `aidatOzeti` toplamları `parayiBicimle`; `aidatTanimiOlustur(...).satirlariGetir()`
  `fetchInvoicesPage`i (`vi.mock('../../src/features/fees/api')`) iki sayfa zincirinde `null` → imleç ile çağırır ve
  satırları birleştirir, `kirpildi: false`.
- [ ] **Adım 2 — kırmızı gör; Adım 3 — uygula; Adım 4 — yeşil + tsc.**
- [ ] **Adım 5 — rota:** `routes/fees/index.tsx` `actions` içine menü ("Planlar" düğmesinden SONRA, "Fatura Üret"ten
  ÖNCE); `tests/routes/fees-index.test.tsx` +3 `it`: menü başlıkta ve etkin (dolu liste); boş liste → tetik
  `disabled` + `title` `bos`; Excel öğesi `xlsxIndir`i `dosyaAdiGovdesi 'aidat-listesi'` ve `FEES_METIN.disaAktar.kolonlar`
  başlıklarıyla çağırır (fixture 2 fatura, `fetchInvoicesPage` taklidi tek sayfa). Mevcut 37 `it` değişmez.

### T7 — Yoklama Geçmişi `/attendance/history` (Sonnet-A)

**Files:** Create `apps/web/src/features/attendance/disa-aktarim.ts` · Modify `apps/web/src/features/attendance/messages.ts`
(`disaAktar`) · Modify `apps/web/src/routes/attendance/history.tsx` (`actions`: "Bugünkü Yoklama" düğmesinin SOLUNA menü;
`formatSaat` yerel işlevi KALIR, tanım dosyası kendi `saatMetni`sini taşır) · Test `apps/web/tests/features/attendance-disa-aktarim.test.ts`
(yeni) · `apps/web/tests/routes/attendance-history.test.tsx` (+describe).

**Interfaces — Produces:**
```ts
// features/attendance/messages.ts
disaAktar: {
  belgeAdi: 'Yoklama Çizelgesi', dosyaAdiGovdesi: 'yoklama-cizelgesi',
  kolonlar: { ogrenci: 'Öğrenci', durum: 'Durum', giris: 'Giriş', cikis: 'Çıkış', teslimAlan: 'Teslim Alan', not: 'Not' },
  sinifSecilmedi: 'Önce bir sınıf seçin',
},
// features/attendance/disa-aktarim.ts
export interface YoklamaTanimArgs {
  okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined;
  rows: DailySheetRow[]; guardianNames: Record<string, string>; contactNames: Record<string, string>;
  sinifAdi: string; tarih: string;   // 'YYYY-MM-DD'
}
export function saatMetni(iso: string | null): string;                 // date-fns format(new Date(iso), 'HH:mm'), null → ''
export function yoklamaKolonlari(args: Pick<YoklamaTanimArgs, 'guardianNames' | 'contactNames'>): ExcelKolon<DailySheetRow>[];
export function yoklamaOzeti(satirlar: DailySheetRow[]): DisaAktarimOzetSatiri[];   // Geldi/Gelmedi/Geç geldi/İzinli/İşaretlenmedi
export function yoklamaTanimiOlustur(args: YoklamaTanimArgs): DisaAktarimTanimi<DailySheetRow>;   // satirlariGetir: async () => ({ satirlar: args.rows })
```
Süzgeç özeti: `${ATTENDANCE_METIN.kontroller.sinif}: ${sinifAdi} · ${ATTENDANCE_METIN.kontroller.tarih}: ${gg.aa.yyyy}`
(tarih `tarihiBicimle(new Date(tarih + 'T00:00:00Z'))`). Durum sütunu `ATTENDANCE_METIN.durum[status ?? 'isaretsiz']`;
Teslim Alan: `pickedUpBy` → `guardianNames[...]`, yoksa `pickedUpByContact` → `contactNames[...]`, yoksa `''`.
Rota: `disabled={!classId || dailyQuery.isPending || rows.length === 0}`, nedeni sırasıyla `sinifSecilmedi` /
`yukleniyor` / `bos`.

- [ ] **Adım 1 — kırmızı test** (`tests/features/attendance-disa-aktarim.test.ts`): başlıklar; `saatMetni`
  (`null` → `''`, ISO → `HH:mm`); durum etiketi `null` → İşaretlenmedi; teslim alan çözümü (veli / kişi / yok);
  `yoklamaOzeti` sayımları; `satirlariGetir` eager.
- [ ] **Adım 2–4.** Rota testi +3 `it` (sınıf seçilmedi → disabled + title; dolu → Excel öğesi `xlsxIndir`
  `dosyaAdiGovdesi 'yoklama-cizelgesi'`; PDF öğesi `belgeAdiylaYazdir('Yoklama Çizelgesi')`). Mevcut 16 `it` değişmez.

### T7b — Koşu 0 bulgusu F1: manuel hatırlatma çıktısının belge adı (Sonnet-A)

**Files:** Modify `apps/web/src/features/reminders/messages.ts` (`taslak.belgeAdi`; dosya w/crlf, `git ls-files --eol` ile ölçüldü) ·
Test `apps/web/tests/routes/reminders-manual.test.tsx` (DEĞİŞMEZ — iddia `REMINDERS_METIN.taslak.belgeAdi('Ada Yılmaz')` anahtarı
üzerinden; yalnız yeşil kaldığı koşulur).

Kaynak (rapor 109 §6.3 F1): `/reminders/manual` gecikmiş **aidat** hatırlatmasıdır; `taslak.belgeAdi` "Evrak Hatırlatması — {isim}"
üretir — hem `document.title` ("PDF olarak kaydet" dosya adı) hem çıktı anteti (`HatirlatmaYazdirmaAlani`) yanlış belge adı taşır.

- [ ] **Adım 1:** `belgeAdi: (isim: string) => \`Evrak Hatırlatması — ${isim}\`` → `\`Ödeme Hatırlatması — ${isim}\`` (tek satır; üstündeki
  G19 Görev 6 yorumu kalır, satır numarası yazılmaz).
- [ ] **Adım 2:** `grep -cF "Evrak Hatırlatması" apps/web/src/features/reminders/messages.ts` 1 → 0; `grep -cF "Ödeme Hatırlatması"` 0 → 1.
- [ ] **Adım 3:** `npx vitest run tests/routes/reminders-manual.test.tsx` yeşil (iddia sayısı değişmez).

### T8 — Öğrenciler `/children` + Acil Durum Listesi taşıma (Sonnet-B)

**Files:** Create `apps/web/src/features/children/disa-aktarim.ts` · Modify `apps/web/src/features/children/messages.ts`
(`liste` bloğuna kardeş `disaAktar`; `liste.acilListesi.buton` metni `'Acil Durum Listesi (yazdır)'` olarak GÜNCELLENİR —
menü öğesi etiketi; eski "Acil Durum Listesi" düğmesi kalkar) · Modify `apps/web/src/routes/children/index.tsx`
(`actions`: "Excel'den içe aktar"dan SONRA menü; acil liste düğmesi + ipucu `span` + `ACIL_LISTESI_IPUCU_ID` kalkar;
`ekOgeler=[{ id: 'acil-liste', etiket: CHILDREN_METIN.liste.acilListesi.buton, ikon: <Printer size={14} aria-hidden />,
onSelect: acilListesiTikla, disabled: acilListesiPasif }]`; `emergencyQuery`, `acilYazdirTetiklendi`,
`AcilDurumListesiYazdirmaAlani`, `className={acilYazdirTetiklendi ? 'print:hidden' : undefined}` AYNEN) · Test
`apps/web/tests/features/children/disa-aktarim.test.ts` (yeni) · `apps/web/tests/routes/children-list.test.tsx`
(acil liste describe'ı menü öğesi üzerinden güncellenir + yeni describe).

**Interfaces — Produces:**
```ts
// features/children/messages.ts
disaAktar: {
  belgeAdi: 'Öğrenci Listesi', dosyaAdiGovdesi: 'ogrenci-listesi',
  kolonlar: { adSoyad: 'Ad Soyad', dogumTarihi: 'Doğum Tarihi', yas: 'Yaş', sinif: 'Sınıf', birincilVeli: 'Birincil Veli', durum: 'Durum', fotoRizasi: 'Fotoğraf Rızası', kampus: 'Kampüs' },
  evet: 'Evet', hayir: 'Hayır',
  filtre: { arama: 'Arama', sinif: 'Sınıf', durum: 'Durum', kampus: 'Kampüs' },
  ozet: { toplam: 'Toplam öğrenci' },
},
// features/children/disa-aktarim.ts
export interface OgrenciTanimArgs {
  orgId: string; okulAdi: string; logoUrl: string | null; yazdiran?: string;
  filters: ChildListFilters; locationId: string | undefined;
  kampusEtiketi: string | undefined; kampusGorunur: boolean; kampusAdi: (locationId: string | undefined) => string;
  sinifAdi: (classId: string | null) => string | null;
}
export function ogrenciKolonlari(args: Pick<OgrenciTanimArgs, 'kampusGorunur' | 'kampusAdi'>): ExcelKolon<ChildRow>[];
export function ogrenciFiltreOzeti(args: Pick<OgrenciTanimArgs, 'filters' | 'sinifAdi' | 'kampusEtiketi'>): string | null;
export function ogrenciTanimiOlustur(args: OgrenciTanimArgs): DisaAktarimTanimi<ChildRow>;
// satirlariGetir: tumSayfalariOku((imlec) => fetchChildrenPage(args.orgId, args.filters, imlec, args.locationId))
```
Sütunlar: Ad Soyad · Doğum Tarihi `new Date(birthDate)` (tarih) · Yaş `childAge(birthDate)` (sayi) · Sınıf
`className ?? CHILDREN_METIN.liste.sinifYok` · Birincil Veli `primaryGuardian?.fullName ?? CHILDREN_METIN.liste.veliYok`
(telefon YOK) · Durum `CHILDREN_METIN.durum[status]` · Fotoğraf Rızası `photoConsent ? evet : hayir` · [Kampüs].
Muhasebe dalı (`MuhasebeListe`) menü ALMAZ. Rota `disabled={rows.length === 0 || query.isPending}`.

- [ ] **Adım 1 — kırmızı test** (`tests/features/children/disa-aktarim.test.ts`): başlıklar (kampüs açık/kapalı);
  `deger` dönüşleri; telefon hiçbir sütunda yok (`kolonlar.every(k => !String(k.deger(satir)).includes('0555'))`
  fixture telefonlu); süzgeç özeti; sayfalayıcı iki sayfa.
- [ ] **Adım 2–4.** Rota: `children-list.test.tsx` acil describe'ındaki 3 `it`: düğme yerine menü öğesi
  (`user.click(tetik)` → `getByRole('menuitem', { name: CHILDREN_METIN.liste.acilListesi.buton })`); boş listede öğe
  `aria-disabled` + tetik etkin değilse (liste boşken menü de `disabled`) → senaryo: boş liste → tetik disabled,
  `fetchEmergencyContactsList` HİÇ çağrılmaz (ipucu span iddiası kalkar — ipucu artık `title`); dolu liste → öğe
  tıklanınca sorgu + `window.print`; print alanı 4 kolon AYNEN. Yeni describe +2 `it` (Excel öğesi
  `'ogrenci-listesi'`; CSV öğesi `csvIndir`). Toplam `it` 30 → 32.

### T9 — Personel `/staff` (Sonnet-B)

**Files:** Create `apps/web/src/features/staff-members/disa-aktarim.ts` · Modify `apps/web/src/features/staff-members/messages.ts`
(`disaAktar`) · Modify `apps/web/src/routes/staff/index.tsx` (`actions`: `canManage` sarmalayıcısından BAĞIMSIZ, menü
herkese; sıra: [Personel Ekle (primary)] · [Excel'den içe aktar] · Dışa aktar) · Test
`apps/web/tests/features/staff-disa-aktarim.test.ts` (yeni) · `apps/web/tests/routes/staff.test.tsx` (+describe).

**Interfaces — Produces:**
```ts
// features/staff-members/messages.ts
disaAktar: {
  belgeAdi: 'Personel Listesi', dosyaAdiGovdesi: 'personel-listesi',
  kolonlar: { adSoyad: 'Ad Soyad', gorev: 'Görev', varsayilanVardiya: 'Varsayılan Vardiya', durum: 'Durum', kampus: 'Kampüs' },
  durum: { aktif: 'Aktif', arsivli: 'Arşivli' },
  ozet: { toplam: 'Toplam personel', bugunIzinli: 'Bugün izinli' },
  filtre: { kampus: 'Kampüs' },
},
// features/staff-members/disa-aktarim.ts
export interface PersonelTanimArgs {
  okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined;
  rows: StaffMemberRow[]; bugunIzinliSayisi: number;
  kampusGorunur: boolean; kampusAdi: (locationId: string | undefined) => string;
}
export function personelKolonlari(args: Pick<PersonelTanimArgs, 'kampusGorunur' | 'kampusAdi'>): ExcelKolon<StaffMemberRow>[];
// Ad Soyad · Görev personelRolEtiket(role) · Varsayılan Vardiya vardiyaEtiket(defaultShift) · GUN_SIRASI.map(gun => ({ baslik: GUN_ETIKETLERI[gun], deger: (r) => vardiyaEtiket(fullWeeklyShifts(r)[gun]), tip: 'metin' })) · Durum · [Kampüs]
export function personelTanimiOlustur(args: PersonelTanimArgs): DisaAktarimTanimi<StaffMemberRow>;
```
Telefon/e-posta sütunu YOK (spec D7). `satirlariGetir` eager (`rows`). Özet: toplam + bugün izinli.

- [ ] **Adım 1 — kırmızı test:** başlıklar `[Ad Soyad, Görev, Varsayılan Vardiya, ...GUN_ETIKETLERI sırası, Durum]`
  (+Kampüs); `phone`/`email` değeri hiçbir sütunda görünmez; `active:false` → Arşivli.
- [ ] **Adım 2–4.** Rota testi +2 `it` (menü teacher için de görünür; Excel `'personel-listesi'`). Mevcut 24 değişmez.

### Koşu B kabul ölçütleri

1. tsc 0; hedefli vitest: `tests/features/fees-disa-aktarim.test.ts tests/features/attendance-disa-aktarim.test.ts
   tests/features/children/disa-aktarim.test.ts tests/features/staff-disa-aktarim.test.ts tests/routes/fees-index.test.tsx
   tests/routes/attendance-history.test.tsx tests/routes/children-list.test.tsx tests/routes/staff.test.tsx
   tests/print-alanlari.test.tsx tests/design-guard.test.ts` yeşil; `it` sayıları fees-index 37 → 40, attendance-history
   16 → 19, children-list 30 → 32, staff 24 → 26 (mevcut iddialar gevşemeden).
2. `grep -rcF "DisaAktarMenusu" apps/web/src/routes --include=*.tsx | grep -v ':0' | wc -l` 0 → 4
   (`fees/index.tsx`, `attendance/history.tsx`, `children/index.tsx`, `staff/index.tsx`). Ölçülen **1 → 5**: taban 0 yanlıştı,
   showcase `routes/dev/showcase/disa-aktar-section.tsx` Koşu A'dan beri sayılıyor (bölme notu; amaç dört rota, karşılandı).
3. `grep -cF "ACIL_LISTESI_IPUCU_ID" apps/web/src/routes/children/index.tsx` ≥ 1 → 0; `grep -cF "AcilDurumListesiYazdirmaAlani"`
   aynı dosyada 2 → 2 (alan KALIR); `grep -cF "fetchEmergencyContactsList"` değişmez.
4. Hiçbir `disa-aktarim.ts` `phone`/`email` alanını sütun değeri olarak OKUMAZ: `grep -cE "\.(phone|email)\b"
   apps/web/src/features/{fees,attendance,children,staff-members}/disa-aktarim.ts` her dosyada 0.
5. Satır sonları korunur (CRLF: routes ×4, messages fees/attendance/children/reminders, tests children-list; LF:
   staff-members/messages.ts); yeni dosyalar LF; `git diff --check` temiz; `satir-atif-tara --ozet` 0/0/0.
6. T7b (F1): `grep -cF "Evrak Hatırlatması" apps/web/src/features/reminders/messages.ts` 1 → 0;
   `grep -cF "Ödeme Hatırlatması" apps/web/src/features/reminders/messages.ts` 0 → 1; `npx vitest run
   tests/routes/reminders-manual.test.tsx` yeşil (20 `it`), dosya DEĞİŞMEZ (`git diff --name-only` listesinde yok).
7. T3d / T5c (B-0 bulguları): `grep -cF "toLocaleString('tr-TR'" apps/web/src/lib/excel.ts` 0 → ≥ 2; `tests/excel.test.tsx`
   35 → 36 `it`, `npx vitest run tests/excel.test.tsx tests/lib/excel-sayfa.test.ts` yeşil; `grep -cF "tetikRef.current?.disabled"
   apps/web/src/components/ui/disa-aktar-menusu.tsx` 0 → 1; `grep -cF "onCloseAutoFocus"` aynı dosyada 1 → 1;
   `npx vitest run tests/ui/disa-aktar-menusu.test.tsx` 13 `it` yeşil (DEĞİŞMEZ).

**Koşu B kapsamı:** `apps/web/src/lib/excel.ts` (yalnız T3d) · `apps/web/tests/excel.test.tsx` (yalnız T3d) ·
`apps/web/src/components/ui/disa-aktar-menusu.tsx` (yalnız T5c) · `apps/web/src/features/reminders/messages.ts` (yalnız T7b) ·
`apps/web/src/features/fees/disa-aktarim.ts` · `apps/web/src/features/fees/messages.ts` ·
`apps/web/src/routes/fees/index.tsx` · `apps/web/src/features/attendance/disa-aktarim.ts` ·
`apps/web/src/features/attendance/messages.ts` · `apps/web/src/routes/attendance/history.tsx` ·
`apps/web/src/features/children/disa-aktarim.ts` · `apps/web/src/features/children/messages.ts` ·
`apps/web/src/routes/children/index.tsx` · `apps/web/src/features/staff-members/disa-aktarim.ts` ·
`apps/web/src/features/staff-members/messages.ts` · `apps/web/src/routes/staff/index.tsx` ·
`apps/web/tests/features/fees-disa-aktarim.test.ts` · `apps/web/tests/features/attendance-disa-aktarim.test.ts` ·
`apps/web/tests/features/children/disa-aktarim.test.ts` · `apps/web/tests/features/staff-disa-aktarim.test.ts` ·
`apps/web/tests/routes/fees-index.test.tsx` · `apps/web/tests/routes/attendance-history.test.tsx` ·
`apps/web/tests/routes/children-list.test.tsx` · `apps/web/tests/routes/staff.test.tsx`.
**Yasaklar:** `components/ui/**`, `lib/**` (Koşu A çıktıları salt kullanılır), `features/*/api.ts`,
`muhasebe-liste.tsx`, `personel-listesi.tsx`, e2e, `npm run build`.

### Koşu B sonuç kaydı (2026-10-15)

`wf_f76e1430-391` — **kabul tur 1**, 7 ajan, ≈ 2,29 M token, 96,1 dk, 623 araç çağrısı; commit `516466cd`. Kapı: tsc 0 ·
lint 0 · vitest 22 dosya / 502 test · build 0 · giriş paketi 248,96 KB ("Dışa aktar" giriş paketinde 0) · atıf 0/0/0. `it`
sayıları: fees-index 40 · attendance-history 19 · children-list 32 · staff 26 · fees-disa-aktarim 11 · attendance 8 · children 11
· staff 10 · excel 36 · disa-aktar-menusu 13 · reminders-manual 20 (değişmedi).

**Tur 0 reti (11 bulgu):** üç kapsam dışı rota testi (`fees-kart` 5 `it`, `children-kart` 4 `it`, `staff-vurgu-tekrar` 1 `it`)
rotalara eklenen `useProfile()` yüzünden "useSession yalnız <SessionProvider> içinde" hatasıyla kırıldı (bölme notu ÖNCEDEN
bildirdi; kabul listesinde olmadıkları için kart dışıydı) → **devir ×3** (fees-kart → Sonnet-A; children-kart ve
staff-vurgu-tekrar → Sonnet-B): her dosyaya düz işlevli `use-profile` taklidi (`vi.resetAllMocks()` yüzünden `vi.fn()` olmaz);
1 düşük test bulgusu (fees-disa-aktarim yuvarlama testi iddiasını ölçmüyordu → düzeltildi). **Ders (kart yazımı):** rotaya hook
ekleyen her kart, o rotayı render eden TÜM test dosyalarını (`grep -rl "routes/<x>" apps/web/tests`) kapsama alır — Koşu C'ye
uygulandı (§6 "Ortak kalıp").

**Bölme Opus'unun inceltmeleri (sapma değil):** rota tanımları `useMemo` yerine düz nesne (erken dönüşten sonra hook yasağı);
`AidatTanimArgs.queryClient?` (muhasebe roster RPC'si sayfa başına önbelleksiz çağrılmasın); aidat `sinifAdi` `classById` yerine
ekranın `sinifSecenekleri` haritasından (muhasebede `classById` G04 kararıyla boş); yoklama `kampusEtiketi` seçili sınıfın
kampüsünden (`useLocations()` history'ye eklendi; test dosyasına düz işlevli taklit); yoklama `tarih` arayüzü `Date`
(rota `new Date(dateStr + 'T00:00:00Z')` geçirir); children-list'te `lib/print` taklidi YOK (acil liste testleri gerçek
`window.print` casusuna dayanır).

**Fable bulguları (8) ve kararları:**
1. (orta) Menü yerleşimi spec §4.1 ile çelişiyor: history menüyü secondary "Bugünkü Yoklama"nın SOLUNA, children primary
   "Öğrenci Ekle"nin SAĞINA koydu; fees/staff uyumlu → **Koşu C kartları T7c / T8b** (spec kuralı kazanır: dört ekranda aynı düzen).
2. (düşük) Kabul 2 tabanı 0 değil 1 (showcase) → Koşu B ölçütüne not; Koşu C `4 → 10` → `5 → 11`, Koşu D `10 → 12` → `11 → 13`.
3. (düşük) Spec §4.1 "Ekran verisi yükleniyor → tetik disabled" satırı fees/children/staff'ta ölü dal (rota iskelette menüyü
   hiç çizmez; yalnız history'de `dailyQuery.isPending` etkin) → spec'e not; dal savunma amaçlı KALIR.
4. (düşük) Spec §4.2 E2 "Giriş (HH:mm, İstanbul)" ↔ T7 cihaz saati (`format(new Date(iso), 'HH:mm')`, ekrandaki `formatSaat`
   ile aynı) → **Fable kararı: dosya ekranla aynı (cihaz saati)**; spec E2 metni düzeltildi. Gerekçe: dosya ile ekran farklı
   saat gösteremez; okul cihazları İstanbul saatindedir. Kullanıcı isterse İstanbul'a çevirme tek yardımcı işlevdir.
5. (düşük) `tests/routes/reminders-manual.test.tsx` yorumunda bayat örnek ("Evrak Hatırlatması — Ada Yılmaz") → T7c'ye tek satır.
6. (düşük) `CHILDREN_METIN.liste.acilListesi.hataMesaji` "Butona tekrar tıklayarak…" (eylem artık menü öğesi) ve `bosAciklama`
   ölü anahtar (rota render etmiyor; children-list'teki iki `queryByText` iddiası her durumda geçer) → **T8b**: metin
   "… \"Dışa aktar\" menüsünden yeniden deneyin.", anahtar ve iki iddia kaldırılır (görünür metin — kullanıcıya raporlanır).
7. (düşük) T3d hücre başına `toLocaleString` (10 000 satır × 3 para sütunu ≈ 0,4 sn) → kabul edilebilir; değişiklik yok.
8. (düşük, tur 1) Personel PDF özeti "Bugün izinli", izin sorgusu beklerken/hata verirken "0" basıyor (ekran `BugunIzinliKarti`
   hata metni gösterir) → **T9b**: `bugunIzinliSayisi: number | null`; `null` → `UI_METIN.disaAktar.bosDeger` ('—').

**Bölme notundan kullanıcıya:** (a) aidat PDF özeti iptal faturaları toplamlara katıyor (ekranla aynı; "iptal alacak sayılmaz"
istenirse tek fonksiyon) — karar kullanıcıda; (b) G22 Faz 5 MINOR 4 kararı tersine döndü: boş listenin nedeni artık görünür
metin değil, kapalı tetiğin `title`'ı (spec D9; klavye/dokunmatikte görünmez) — erişilebilirlik ödünleşimi, rapor 109 §5;
(c) yoklama: veli/kişi adı sorguları bitmeden indirilen dosyada "Teslim Alan" boş kalabilir → **T7c** `disabled` iki ad sorgusunun
`isLoading` durumunu da bekler; (d) T5c artığı: menü açıkken `disabled` true olursa `odakBekliyor` bir işlem olmadan true kalır,
sonraki işlem bitiminde odak gövdedeyse tetiğe verilir — zararsız, değişiklik yok.

---

## 6. Koşu C — Sınıf Listesi, Servis, İzinler (Sonnet-A) ‖ Takvim, Öğretmen Özeti, Veli Özeti (Sonnet-B)

**Ortak kalıp (Koşu B dersi — HEAD `516466cd`):** her rota `yazdiran` için `useProfile()` çağırır (hook'lar bileşenin
üstünde, İLK erken dönüşten ÖNCE; tanım `useMemo`suz düz nesne). `useProfile` → `useSession` SessionProvider ister; o rotayı
render eden HER test dosyasına düz işlevli taklit eklenir: `vi.mock('../../src/features/auth/hooks/use-profile', () => ({
useProfile: () => ({ fullName: 'Ayşe Yönetici', status: 'ready' }) }))` (hepsi `beforeEach`te `vi.resetAllMocks()` çağırır;
`vi.fn()` sıfırlanır — DÜZ İŞLEV). `grep -rl` ile ölçülen dosyalar (hiçbirinde `use-profile` taklidi YOK; hepsinde
`use-locations` taklidi var): `tests/routes/classes-detail.test.tsx` (19 `it`), `tests/routes/transport.test.tsx` (22),
`tests/routes/transport-soforler.test.tsx` (kapsam DIŞI ekran testi, 20 `it` — YALNIZ taklit eklenir, iddialar değişmez),
`tests/routes/leave.test.tsx` (27), `tests/routes/calendar.test.tsx` (27), `tests/routes/ozet-ogretmen.test.tsx` (12),
`tests/routes/ozet-veli.test.tsx` (16), `tests/features/summaries/ogretmen-ozet-tablosu-kart.test.tsx` (kapsam DIŞI, 2 `it` —
YALNIZ taklit; yol `'../../../src/features/auth/hooks/use-profile'`). Rota testlerinde `vi.mock('../../src/lib/excel')` /
`'../../src/lib/csv'` / `'../../src/lib/print'` eklenir; menü tetiği locator `getByRole('button', { name:
UI_METIN.disaAktar.tetik })`. Satır sonları (HEAD `516466cd`, `git ls-files --eol`): CRLF — `routes/classes/detail.tsx`,
`routes/transport/index.tsx`, `routes/leave/index.tsx`, `routes/calendar/index.tsx`, `routes/ozet/ogretmen.tsx`,
`routes/ozet/veli.tsx`, `features/{classes,calendar,summaries}/messages.ts`,
`tests/routes/{classes-detail,transport,calendar,ozet-ogretmen,ozet-veli}.test.tsx`; LF — `features/{leave,transport}/messages.ts`,
`tests/routes/leave.test.tsx`; `transport-soforler` ve `ogretmen-ozet-tablosu-kart` test dosyalarını Opus ölçer. Yeni dosyalar LF.

### T10 — Sınıf Listesi `/classes/:classId` (Sonnet-A)

**Files:** Create `apps/web/src/features/classes/disa-aktarim.ts` · Modify `apps/web/src/features/classes/messages.ts`
(`disaAktar`; vardiya etiketi `detay.bilgi` altında varsa o kullanılır, yoksa `disaAktar.vardiya: { sabah: 'Sabah', ogle: 'Öğle' }`)
· Modify `apps/web/src/routes/classes/detail.tsx` (`actions`: menü `canManage`den BAĞIMSIZ; spec §4.1 gereği Düzenle · Sınıfı Sil secondary'lerinden SONRA — primary yok; Fable düzeltmesi 2026-10-15, ilk metin Düzenle'den ÖNCE idi) ·
Test `apps/web/tests/features/classes-disa-aktarim.test.ts` (yeni) · `apps/web/tests/routes/classes-detail.test.tsx` (+describe).

```ts
disaAktar: { belgeAdi: 'Sınıf Listesi', dosyaAdiGovdesi: 'sinif-listesi',
  kolonlar: { adSoyad: 'Ad Soyad', dogumTarihi: 'Doğum Tarihi', yas: 'Yaş', durum: 'Durum', birincilVeli: 'Birincil Veli' },
  filtre: { egitimYili: 'Eğitim yılı', vardiya: 'Vardiya' }, ozet: { mevcut: 'Mevcut', kapasite: 'Kapasite' }, kapasiteYok: '—' },
export interface SinifTanimArgs { orgId: string; okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined; sinif: ClassSummary }
export function sinifKolonlari(): ExcelKolon<ChildRow>[];
export function sinifTanimiOlustur(args: SinifTanimArgs): DisaAktarimTanimi<ChildRow>;
// belgeAdi `${belgeAdi} — ${sinif.name}`; dosyaAdiGovdesi `sinif-listesi-${dosyaAdiSlug(sinif.name)}`;
// satirlariGetir: tumSayfalariOku((imlec) => fetchChildrenPage(args.orgId, { search: '', classId: args.sinif.id, status: null }, imlec))
// ozetOlustur: [{ Mevcut: satirlar.length }, { Kapasite: capacity ?? kapasiteYok }]
```
Rota `disabled={childrenQuery.isPending || (childrenQuery.data?.rows.length ?? 0) === 0}`.

- [ ] Test: başlıklar; `belgeAdi`/`dosyaAdiGovdesi` türetimi (`'Papatya'` → `sinif-listesi-papatya`); sayfalayıcı iki
  sayfa; özet. Rota +2 `it`. Mevcut 19 değişmez.

### T11 — Servis Güzergâhları `/transport` (Sonnet-A)

**Files:** Create `apps/web/src/features/transport/disa-aktarim.ts` · Modify `apps/web/src/features/transport/messages.ts`
(`disaAktar`) · Modify `apps/web/src/routes/transport/index.tsx` (`actions`: menü yalnız `aktifSekme === 'guzergahlar'`
iken, "+ Güzergâh" primary'den ÖNCE; teacher dahil) · Test `apps/web/tests/features/transport-disa-aktarim.test.ts` (yeni)
· `apps/web/tests/routes/transport.test.tsx` (+describe).

```ts
disaAktar: { belgeAdi: 'Servis Listesi', dosyaAdiGovdesi: 'servis-listesi',
  kolonlar: { guzergah: 'Güzergâh', plaka: 'Plaka', sofor: 'Şoför', soforTelefonu: 'Şoför Telefonu', kapasite: 'Kapasite', ogrenci: 'Öğrenci', durum: 'Güzergâh Durumu' },
  ozet: { guzergah: 'Güzergâh sayısı', tasinan: 'Taşınan öğrenci' }, filtre: { kampus: 'Kampüs' } },
export interface ServisSatiri { route: ServiceRouteRow; child: TransportChildRow | null }
export function servisSatirlariOlustur(routes: ServiceRouteRow[], children: TransportChildRow[]): ServisSatiri[];
// her güzergâh için rotayaAtanmisCocuklar(children, route.id); boşsa { route, child: null } tek satır
export function servisKolonlari(): ExcelKolon<ServisSatiri>[];
// Güzergâh name · Plaka plate ?? '' · Şoför driverName ?? TRANSPORT_METIN.liste.soforYok · Şoför Telefonu phone ?? '' · Kapasite capacity (sayi, null → null) · Öğrenci child ? `${firstName} ${lastName}` : '' · Durum TRANSPORT_METIN.liste.durum[active ? 'active' : 'inactive']
export interface ServisTanimArgs { okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined; routes: ServiceRouteRow[]; children: TransportChildRow[] }
export function servisTanimiOlustur(args: ServisTanimArgs): DisaAktarimTanimi<ServisSatiri>;
```
Şoför telefonu ekranda maskesiz → dosyada da var (spec D7). Rota `disabled` = üç sorgudan biri `isPending` ya da
`routes.length === 0`.

- [ ] Test: düzleştirme (2 güzergâh, biri boş → satır sayısı 1 + atanan sayısı; sıra güzergâh adı → öğrenci);
  başlıklar; özet (`routes.length`, `children.filter(c => c.routeId !== null).length`). Rota +3 `it` (Güzergâhlar
  sekmesinde menü var; Şoförler sekmesinde YOK; teacher görünür). Mevcut 22 değişmez.

### T12 — İzinler `/leave` (Sonnet-A)

**Files:** Create `apps/web/src/features/leave/disa-aktarim.ts` · Modify `apps/web/src/features/leave/messages.ts`
(`disaAktar`) · Modify `apps/web/src/routes/leave/index.tsx` (`actions`: menü + mevcut primary) · Test
`apps/web/tests/features/leave-disa-aktarim.test.ts` (yeni) · `apps/web/tests/routes/leave.test.tsx` (+describe).

```ts
disaAktar: { belgeAdi: 'İzin Listesi', dosyaAdiGovdesi: 'izin-listesi',
  kolonlar: { personel: 'Personel', tur: 'İzin Türü', baslangic: 'Başlangıç', bitis: 'Bitiş', gun: 'Gün', durum: 'Durum', not: 'Not', kararVeren: 'Karar Veren', kararNotu: 'Karar Notu', talepTarihi: 'Talep Tarihi' },
  ozet: { bekleyen: 'Bekleyen', onayli: 'Onaylı', reddedilen: 'Reddedilen' }, filtre: { kampus: 'Kampüs' } },
export function izinKolonlari(): ExcelKolon<StaffLeaveRow>[];
// staffName · izinTuruEtiket(type) · new Date(startDate) · new Date(endDate) · leaveSureGunSayisi(startDate, endDate) (sayi) · LEAVE_METIN.durum[status] · note ?? '' · resolvedByName ?? '' · resolutionNote ?? '' · new Date(createdAt)
export interface IzinTanimArgs { okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined; leaves: StaffLeaveRow[] }
export function izinTanimiOlustur(args: IzinTanimArgs): DisaAktarimTanimi<StaffLeaveRow>;
```
- [ ] Test: başlıklar; değerler (gün sayısı, etiketler, tarih tipi); özet sayımları. Rota +2 `it`. Mevcut 27 değişmez.

### T13 — Takvim `/calendar` (Sonnet-B)

**Files:** Create `apps/web/src/features/calendar/disa-aktarim.ts` · Modify `apps/web/src/features/calendar/messages.ts`
(`disaAktar`) · Modify `apps/web/src/routes/calendar/index.tsx` (`actions`: menü; mevcut "Yeni Etkinlik" koşulu AYNEN;
`actions` artık her zaman bir fragment döner: `<>{menü}{canManage && events.length > 0 ? … : null}</>`) · Test
`apps/web/tests/features/calendar-disa-aktarim.test.ts` (yeni) · `apps/web/tests/routes/calendar.test.tsx` (+describe).

```ts
disaAktar: { belgeAdi: 'Etkinlik Listesi', dosyaAdiGovdesi: 'etkinlik-listesi',
  kolonlar: { tarih: 'Tarih', baslik: 'Başlık', tur: 'Tür', yer: 'Yer', aciklama: 'Açıklama', kaynak: 'Kaynak' },
  kaynak: { okul: 'Okul', meb: 'MEB' }, filtre: { tur: 'Tür', arama: 'Arama' }, ozet: { toplam: 'Toplam etkinlik' } },
export interface TakvimTanimArgs { okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined; events: EventRow[]; turEtiketi: string | null; arama: string }
export function takvimKolonlari(): ExcelKolon<EventRow>[];
// new Date(eventDate) · title · EVENT_TYPE_LABELS[type] · location ?? '' · description ?? '' · source === 'meb' ? kaynak.meb : kaynak.okul
export function takvimFiltreOzeti(args: Pick<TakvimTanimArgs, 'turEtiketi' | 'arama' | 'kampusEtiketi'>): string | null;
export function takvimTanimiOlustur(args: TakvimTanimArgs): DisaAktarimTanimi<EventRow>;
```
`events` = rotadaki `filtrelenmis`; `turEtiketi = sekme === TUM_TURLER ? null : EVENT_TYPE_LABELS[sekme]` (rotadaki
`sekme` state'i `'tumu' | EventType`; `TUM_TURLER = 'tumu'`). Rota `disabled={filtrelenmis.length === 0}`.

- [ ] Test: başlıklar; kaynak etiketi; süzgeç özeti (`Tür: Veli Toplantısı · Arama: 'kermes'`); Rota +2 `it`. Mevcut 27 değişmez.

### T14 — Öğretmen Özeti `/ozet/ogretmen` (Sonnet-B)

**Files:** Create `apps/web/src/features/summaries/disa-aktarim.ts` (T14 + T15 birlikte bu dosyada) · Modify
`apps/web/src/features/summaries/messages.ts` (`disaAktar` — `ogretmen` ve `veli` için iki alt blok) · Modify
`apps/web/src/routes/ozet/ogretmen.tsx` (hazır dal `PageContainer`a `actions={<DisaAktarMenusu …/>}`) · Test
`apps/web/tests/features/summaries-disa-aktarim.test.ts` (yeni) · `apps/web/tests/routes/ozet-ogretmen.test.tsx` (+describe).

```ts
disaAktar: {
  ogretmen: { belgeAdi: 'Öğretmen Özeti', dosyaAdiGovdesi: 'ogretmen-ozeti', rapor: { yazildi: 'Yazıldı', yazilmadi: 'Yazılmadı' }, filtre: { tarih: 'Tarih' }, ozet: { gorevde: 'Görevdeki öğretmen', bekleyenMazeret: 'Bekleyen mazeret' } },
  veli: { belgeAdi: 'Veli Özeti', dosyaAdiGovdesi: 'veli-ozeti', kolonlar: { olcut: 'Ölçüt', deger: 'Değer' }, olcut: { veliSayisi: 'Kayıtlı veli', davetBekleyen: 'Davet bekleyen', kvkkBekleyen: 'Fotoğraf izni bekleyen', aidatGuncel: 'Aidatı güncel oranı', okumaOrani: 'Günlük akış okuma oranı (son 30 gün)', bekleyenDekont: 'Bekleyen dekont' }, hesaplanamadi: '—' },
},
export function ogretmenOzetKolonlari(): ExcelKolon<SinifSatiri>[];   // SUMMARIES_METIN.ogretmen.tablo.kolonlar başlıkları: ogretmenAdi · className · gelenSayisi · izinliSayisi · yokSayisi · raporYazildiMi ? yazildi : yazilmadi
export interface OgretmenOzetTanimArgs { okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined; satirlar: SinifSatiri[]; gorevdeSayisi: number; bekleyenMazeret: number }
export function ogretmenOzetTanimiOlustur(args: OgretmenOzetTanimArgs): DisaAktarimTanimi<SinifSatiri>;   // filtreOzeti `Tarih: bugün`
```
- [ ] Test: başlıklar = `ogretmen.tablo.kolonlar` değerleri; rapor etiketi; özet. Rota +2 `it`. Mevcut 12 değişmez.

### T15 — Veli Özeti `/ozet/veli` (Sonnet-B)

**Files:** (T14 dosyaları) · Modify `apps/web/src/routes/ozet/veli.tsx` (hazır dal `actions`) ·
`apps/web/tests/routes/ozet-veli.test.tsx` (+describe).

```ts
export interface OlcutSatiri { olcut: string; deger: string }
export function veliOzetSatirlari(args: { veliSayisi: number; davetBekleyen: number; kvkkBekleyenSayisi: number; aidatGuncelOrani: number | null; okumaOrani: number | null; bekleyenDekont: number }): OlcutSatiri[];
// oran null → hesaplanamadi ('—'); oran sayı → `%${oran}` (veli-ozet-bloklari.tsx Stat değeriyle BİREBİR AYNI biçim; sayiyiBicimle KULLANILMAZ); sayılar String(n)
export function veliOzetKolonlari(): ExcelKolon<OlcutSatiri>[];
export interface VeliOzetTanimArgs { okulAdi: string; logoUrl: string | null; yazdiran?: string; kampusEtiketi: string | undefined; satirlar: OlcutSatiri[] }
export function veliOzetTanimiOlustur(args: VeliOzetTanimArgs): DisaAktarimTanimi<OlcutSatiri>;   // filtreOzeti null
```
- [ ] Test: altı satır sırası ve `null` oran → `—`. Rota +2 `it`. Mevcut 16 değişmez.

### T7c — B bulguları: Yoklama Geçmişi yerleşim + ad sorguları + bayat yorum (Sonnet-A)

**Files:** Modify `apps/web/src/routes/attendance/history.tsx` (CRLF; yalnız `actions` bloğu) · Modify
`apps/web/tests/routes/attendance-history.test.tsx` (CRLF; `describe('AttendanceHistoryPage — Dışa aktar menüsü (G109)')`
+2 `it`) · Modify `apps/web/tests/routes/reminders-manual.test.tsx` (CRLF; TEK yorum satırı).

- [ ] `actions` sırası spec §4.1 (menü secondary eylemlerin SAĞINDA): önce `<Button asChild variant="secondary"><Link
  to="/attendance">{ATTENDANCE_METIN.bugunkuYoklamaAksiyonu}</Link></Button>`, sonra `<DisaAktarMenusu …/>`.
- [ ] Tetik, teslim alan adları çözülmeden açılmaz: `disabled={!classId || dailyQuery.isPending || rows.length === 0 ||
  guardianNamesQuery.isLoading || contactNamesQuery.isLoading}`; `disabledNedeni`: `!classId` →
  `ATTENDANCE_METIN.disaAktar.sinifSecilmedi`; `dailyQuery.isPending || guardianNamesQuery.isLoading ||
  contactNamesQuery.isLoading` → `UI_METIN.disaAktar.yukleniyor`; değilse `UI_METIN.disaAktar.bos`. **`isLoading` KULLANILIR,
  `isPending` DEĞİL:** TanStack Query v5'te `enabled: false` sorgu (teslim alan veli yokken `guardianIds.length === 0`)
  `isPending: true` / `isLoading: false` döner — `isPending` menüyü sonsuza dek kapatırdı. Kısa yorum (satır numarası yok).
- [ ] Test +2 `it` (G109 describe'ına): (a) `'başlık eylemlerinin sırası: "Bugünkü Yoklama" bağlantısı menü tetiğinden önce
  gelir'` — `const baglanti = screen.getByRole('link', { name: ATTENDANCE_METIN.bugunkuYoklamaAksiyonu }); const tetik =
  screen.getByRole('button', { name: UI_METIN.disaAktar.tetik }); expect(baglanti.compareDocumentPosition(tetik) &
  Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();` (b) `'teslim alan adı sorgusu sürerken tetik kapalıdır (title "Veriler
  yükleniyor")'` — satır `pickedUpBy: 'g-1'`, `vi.mocked(fetchGuardianNames).mockReturnValue(new Promise(() => {}))`; öğrenci adı
  görününce `expect(tetik).toBeDisabled(); expect(tetik).toHaveAttribute('title', UI_METIN.disaAktar.yukleniyor)`. Mevcut 19 `it`
  ve iddiaları değişmez (19 → 21).
- [ ] `tests/routes/reminders-manual.test.tsx`: yorumdaki bayat örnek `("Evrak Hatırlatması — Ada Yılmaz")` → `("Ödeme
  Hatırlatması — Ada Yılmaz")`; başka satır değişmez; 20 `it` yeşil.

### T8b — B bulguları: Öğrenciler yerleşim + bayat metinler (Sonnet-B)

**Files:** Modify `apps/web/src/routes/children/index.tsx` (CRLF; yalnız `actions` bloğu) · Modify
`apps/web/src/features/children/messages.ts` (CRLF; `liste.acilListesi`) · Modify `apps/web/tests/routes/children-list.test.tsx`
(CRLF; iki iddia kalkar, +1 `it`).

- [ ] `actions` sırası spec §4.1 ve `/staff` ile aynı: [İçe aktar (secondary)] [Dışa aktar] [Öğrenci Ekle (primary)] —
  `canCreate && rows.length > 0 ? <Button …>{CHILDREN_METIN.liste.yeniCocuk}</Button> : null` bloğu (üstündeki açıklama yorumu
  ile birlikte) `<DisaAktarMenusu …/>`den SONRAYA taşınır; koşullar ve metinler aynen.
- [ ] `messages.ts` `liste.acilListesi`: `hataMesaji` → `'Acil durum listesi hazırlanamadı. "Dışa aktar" menüsünden yeniden
  deneyin.'`; üstündeki G22 yorumunda `AÇIKÇA "aynı butona tekrar tıkla"` ifadesi `menüden yeniden dene` olur (öğe hata yüzünden
  kilitli KALMAZ cümlesi kalır). `bosAciklama` anahtarı ve ona ait yorum satırları (G22 MINOR 4 üç satır + G109 "Anahtar KALIR"
  üç satır) SİLİNİR; yerine tek satır tarihçe yorumu: `// G22 Faz 5 MINOR 4'ün görünür "boş liste" açıklaması G109'da
  kaldırıldı: neden artık menü tetiğinin title'ında (UI_METIN.disaAktar.bos).` (tanımlayıcı adı yazılmaz — ölçüm).
- [ ] `children-list.test.tsx`: `expect(screen.queryByText(CHILDREN_METIN.liste.acilListesi.bosAciklama)).not.toBeInTheDocument();`
  iki iddia SİLİNİR (anahtar kalkınca tsc kırmızı olur — ölçüt). +1 `it`: `'başlık eylemlerinin sırası: İçe aktar → Dışa aktar →
  Öğrenci Ekle'` — dolu liste, `canCreate` rolü; `compareDocumentPosition` ile `getByRole('button', { name:
  CHILDREN_METIN.iceAktar.dugme })` → tetik → `getByRole('button', { name: CHILDREN_METIN.liste.yeniCocuk })`. Mevcut iddialar
  değişmez (32 → 33).

### T9b — B bulgusu: Personel özeti "Bugün izinli" veri yokken '—' (Sonnet-B)

**Files:** Modify `apps/web/src/features/staff-members/disa-aktarim.ts` (LF) · Modify `apps/web/src/routes/staff/index.tsx`
(CRLF; yalnız `bugunIzinliSayisi` satırı) · Modify `apps/web/tests/features/staff-disa-aktarim.test.ts` (LF; +1 `it`).

- [ ] `PersonelTanimArgs.bugunIzinliSayisi: number | null` (`null` = izin verisi yok: sorgu sürüyor ya da hata — ekrandaki
  `BugunIzinliKarti` ile aynı dürüstlük, D4-G5 "yanlış-pozitif yok"). `ozetOlustur`: `deger: args.bugunIzinliSayisi === null ?
  UI_METIN.disaAktar.bosDeger : String(args.bugunIzinliSayisi)`; `import { UI_METIN } from '../../components/ui/messages'`
  (features → components/ui yönü serbest; tersi yasak).
- [ ] Rota: `bugunIzinliSayisi: leaveQuery.isPending || leaveQuery.isError ? null : todayLeaves.length`.
- [ ] Test +1 `it`: `'izin verisi yokken (null) özetin "Bugün izinli" satırı "—" basar'`; mevcut 10 değişmez (10 → 11).

### Koşu C kabul ölçütleri

1. tsc 0; hedefli vitest (6 yeni feature testi + 6 rota testi + `transport-soforler` + `summaries/ogretmen-ozet-tablosu-kart`
   + T7c/T8b/T9b testleri `attendance-history`, `reminders-manual`, `children-list`, `children-kart`, `staff-disa-aktarim`,
   `staff`, `staff-vurgu-tekrar` + `design-guard` + `print-alanlari`) yeşil; `it` sayıları classes-detail
   19 → 21, transport 22 → 25, leave 27 → 29, calendar 27 → 29, ozet-ogretmen 12 → 14, ozet-veli 16 → 18; `transport-soforler`
   20 → 20 ve `ogretmen-ozet-tablosu-kart` 2 → 2 (yalnız `use-profile` taklidi; iddialar değişmez).
2. `grep -rcF "DisaAktarMenusu" apps/web/src/routes --include=*.tsx | grep -v ':0' | wc -l` 5 → 11 (showcase dahil; Koşu B
   bulgusu 2).
3. `grep -cE "\.(phone|email)\b" apps/web/src/features/{classes,leave,calendar,summaries}/disa-aktarim.ts` her birinde 0;
   `transport/disa-aktarim.ts`te yalnız `route.phone` (`grep -cF "route.phone"` 1, `grep -cF ".email"` 0).
4. Satır sonları (CRLF: routes ×6, messages calendar/classes/summaries; LF: leave/transport messages) korunur;
   yeni dosyalar LF; `git diff --check` temiz; `satir-atif-tara --ozet` 0/0/0.
5. T7c: `grep -cF "guardianNamesQuery.isLoading" apps/web/src/routes/attendance/history.tsx` 0 → ≥ 1; `grep -cF
   "contactNamesQuery.isLoading"` aynı dosyada 0 → ≥ 1; attendance-history 19 → 21 `it`; `grep -cF "Evrak Hatırlatması"
   apps/web/tests/routes/reminders-manual.test.tsx` 1 → 0, reminders-manual 20 `it` yeşil.
6. T8b: `grep -cF "bosAciklama" apps/web/src/features/children/messages.ts` 1 → 0; `grep -cF "acilListesi.bosAciklama"
   apps/web/tests/routes/children-list.test.tsx` 2 → 0; `grep -cF "Butona tekrar" apps/web/src/features/children/messages.ts`
   1 → 0; children-list 32 → 33 `it`; `tests/routes/children-kart.test.tsx` 4 `it` yeşil (değişmez).
7. T9b: `grep -cF "bugunIzinliSayisi: number | null" apps/web/src/features/staff-members/disa-aktarim.ts` 0 → 1;
   staff-disa-aktarim 10 → 11 `it`; `tests/routes/staff.test.tsx` 26 ve `staff-vurgu-tekrar` 1 `it` yeşil (değişmez).
8. Yerleşim (spec §4.1 — menü varsa primary'nin hemen solunda, secondary'lerin sağında) dosya sırasıyla ölçülür: history'de
   `grep -nF "DisaAktarMenusu" apps/web/src/routes/attendance/history.tsx` kullanım satırı `grep -nF "bugunkuYoklamaAksiyonu"`
   satırından SONRA; children'da `<DisaAktarMenusu` satırı `iceAktar.dugme` satırından SONRA ve `liste.yeniCocuk` satırından ÖNCE.

**Koşu C kapsamı:** `features/{classes,transport,leave,calendar,summaries}/disa-aktarim.ts` ·
`features/{classes,transport,leave,calendar,summaries}/messages.ts` · `routes/classes/detail.tsx` ·
`routes/transport/index.tsx` · `routes/leave/index.tsx` · `routes/calendar/index.tsx` · `routes/ozet/ogretmen.tsx` ·
`routes/ozet/veli.tsx` · `tests/features/{classes,transport,leave,calendar,summaries}-disa-aktarim.test.ts` ·
`tests/routes/{classes-detail,transport,leave,calendar,ozet-ogretmen,ozet-veli}.test.tsx` ·
`tests/routes/transport-soforler.test.tsx` ve `tests/features/summaries/ogretmen-ozet-tablosu-kart.test.tsx` (YALNIZ
`use-profile` taklidi) · T7c: `routes/attendance/history.tsx`, `tests/routes/attendance-history.test.tsx`,
`tests/routes/reminders-manual.test.tsx` · T8b: `routes/children/index.tsx`, `features/children/messages.ts`,
`tests/routes/children-list.test.tsx` · T9b: `features/staff-members/disa-aktarim.ts`, `routes/staff/index.tsx`,
`tests/features/staff-disa-aktarim.test.ts` (hepsi `apps/web/src` / `apps/web/tests` altında).
**Yasaklar:** Koşu A/B dosyaları (T7c/T8b/T9b'de sayılanlar hariç), `features/*/api.ts`, liste bileşenleri
(`guzergah-listesi.tsx`, `izin-listesi.tsx`, `ogretmen-ozet-tablosu.tsx`, `veli-ozet-bloklari.tsx`), e2e, `npm run build`.

### Koşu C sonuç kaydı (2026-10-15)

`wf_2fe5e762-21d` — **kabul tur 0**, 4 ajan, ≈ 1,72 M token, 66,1 dk, 500 araç çağrısı; devir 0; commit `a0634e85`. Kapı: tsc 0 ·
lint 0 · vitest 26 dosya / 555 test · build 0 · giriş paketi 248,99 KB ("Dışa aktar" giriş paketinde 0) · atıf 0/0/0. `it`
sayıları: classes-detail 21 · transport 25 · transport-soforler 20 · leave 29 · calendar 29 · ozet-ogretmen 14 · ozet-veli 18 ·
ogretmen-ozet-tablosu-kart 2 · attendance-history 21 · reminders-manual 20 · children-list 33 · children-kart 4 · staff 26 ·
staff-vurgu-tekrar 1 · staff-disa-aktarim 11; yeni birim testleri classes 11 · transport 12 · leave 8 · calendar 12 · summaries 14.
Kabul 1–9 Fable ölçümüyle doğrulandı (yerleşim satır sıraları dahil).

**Bölme Opus'unun inceltmeleri (sapma değil; kodda geçerli sözleşme — §6 T-blokları yerine bunlar okunur):**
(a) T11 `kampusCiktiEtiketi` kalıbı aynen (tek kampüs → undefined; 2+ kampüs + 'all' → 'Tüm kampüsler'); koşu kartındaki "all →
undefined" yanlıştı. (b) T10 `ChildRow.birthDate` string (null dalı yok). (c) T10 vardiya: `detay` bloğunda etiket yok →
`disaAktar.vardiya` {sabah:'Sabah', ogle:'Öğle'} uygulandı (Koşu D T10b ile 'Grup' sözcüğüne hizalanır). (d) T15 `filtreOzeti`
kampüs varsa 'Kampüs: …' (spec E10 'null' yazıyordu → spec düzeltildi). (e) T12 kampüs etiketi yalnız `canManage` iken (teacher'ın
listesi kampüse göre daraltılmıyor). (f) T11 menü üç sorgunun `isSuccess`'ine bağlı; PDF özeti tablo satırlarından (listede
olmayan güzergâha atanmış öğrenci özeti şişirmez). (g) T14 Günlük Rapor hücresi `SUMMARIES_METIN.ogretmen.tablo.raporYazildi /
raporYazilmadi` (plan bloğundaki `disaAktar.ogretmen.rapor` eklenmedi); öğretmensiz sınıf `tablo.ogretmenYok` ('Atanmamış').
(h) T13/T14/T15 `filtre.kampus` anahtarı. (i) T15 `veliOzetSatirlari` isteğe bağlı `davetOkulGeneli` → kampüs seçiliyken 'Davet
bekleyen (okul geneli)' (`olcut.davetBekleyenOkulGeneli`). (j) Rota testlerinin "etkin" `it`'leri Excel öğesine tıklayıp
`xlsxIndir` argümanını ölçer; yerleşim DOM'da `compareDocumentPosition` ile.

**Fable bulguları (4, düşük) ve kararları:**
1. Plan §6 blokları uygulanan sözleşmeyle uyuşmuyor → yukarıdaki (a)–(j) listesi geçerli; bloklar yeniden yazılmadı.
2. Spec E10 'null', E8 kampüssüz → spec koda göre düzeltildi (spec §10 değişiklik kaydı).
3. Sınıf Listesi süzgeç özeti 'Vardiya: Sabah/Öğle'; uygulama aynı alana 'Grup' / 'Sabah Grubu' / 'Öğle Grubu' diyor, 'vardiya'
   personel çalışma vardiyasıdır → **Fable kararı: sınıf formunun sözcükleri** (`CLASSES_METIN.form.alanlar.shift`) — **Koşu D
   T10b**; kullanıcıya raporlanır (geri alınabilir).
4. Spec §4.1 matrisinde "sorgu hata verdi, başlık görünür" satırı yoktu; transport/history/classes bu durumda 'Dışa aktarılacak
   kayıt yok' diyor (yanıltıcı) → **Fable kararı: `UI_METIN.disaAktar.yuklenemedi` 'Veriler yüklenemedi' — Koşu D T5d**; spec
   matrisine satır eklendi.

**Kullanıcıya raporlanacak görünür metinler:** T15 'Davet bekleyen (okul geneli)' (kampüs seçiliyken); T12 teacher çıktısında
kampüs satırı yok; T10b 'Grup: Sabah Grubu' (Koşu D); T5d 'Veriler yüklenemedi' (Koşu D).

**Tarayıcı turu (Fable, 2026-10-15; önizleme + yerel Supabase, kurucu; rapor 109 §6.5):** T7c/T8b yerleşimleri doğru ([Bugünkü
Yoklama][Dışa aktar]; [İçe aktar][Dışa aktar][Öğrenci Ekle]); Sınıf Listesi (Lale: [Düzenle][Sınıfı Sil][Dışa aktar]; Excel + CSV +
PDF "Sınıf Listesi — Lale — 15.10.2026", Mevcut 1 / Kapasite 20), Servis ([Dışa aktar][Güzergah Ekle]; Şoförler sekmesinde tetik
yok; şoför telefonu dosyada — izinli), İzinler ([Dışa aktar][İzin Talebi Oluştur]; Bekleyen 1), Takvim ([Dışa aktar][Yeni
Etkinlik]; 4 etkinlik, Kaynak Okul/MEB; 'Tür: Veli Toplantısı' süzgeci; boş süzgeçte kapalı + 'Dışa aktarılacak kayıt yok'),
Öğretmen Özeti ('Atanmamış' satırı; Görevde 1 / Bekleyen mazeret 1), Veli Özeti (6 satır; '%67'; okuma oranı '—'). Ekran
görüntüleri `.playwright-mcp/g109-kosu-c/`. Toast yok.

---

## 7. Koşu D — Veliler (Sonnet-A) ‖ Gelir-Gider taşıma (Sonnet-B)

**Ortak kalıp (Koşu B/C dersi — HEAD `a0634e85`):** rotalar `yazdiran` için `useProfile()` çağırır; rotayı render eden HER
test dosyasına düz işlevli `use-profile` taklidi (`vi.resetAllMocks()` var): `tests/routes/guardians.test.tsx` (12 `it`, LF;
`usePermission` GERÇEK — rol `membership(role)` yardımcısı + `useOrganization` taklidi), `tests/routes/finance-analytics.test.tsx`
(76 `it`, CRLF; `finans-excel` modülü `finansDefteriIndir: vi.fn()` ile taklit), `tests/routes/finance-analytics-kart.test.tsx`
(2 `it`, LF — kapsam DIŞI ekran testi, YALNIZ taklit). `routes/guardians.tsx`te `useLocations` YOK (veli listesi kampüse göre
süzülmüyor → `kampusEtiketi: undefined`); `routes/finance/analytics.tsx`te `useLocations` VAR. `finans-excel.ts` (salt ithal)
zaten `DefterSatiri`, `FinansDefteriOpts`, `defterSatirlari(rows, items, tur)`, `defterKolonlari()`, `toplamSatiri`,
`finansDefteriIndir` dışa aktarır — T17 bunları YENİDEN YAZMAZ, ithal eder. `PortalDurumu` = 'portalda' | 'davet_gonderildi' |
'davet_yok' (snake) ↔ `GUARDIANS_METIN.portal.{portalda, davetGonderildi, davetYok}` (camel) → eşleme işlevi.
`LogOrganizationExportInput { organizationId; paketler: PaketKimligi[]; hassas: HassasSecim { tckn; saglik } }`
(`features/data-export/tipler.ts`). `features/analytics/components/excel-aktar-dugmesi.tsx` AYRI bir bileşendir (analitik) —
DOKUNULMAZ; silinen yalnız `features/finance/components/excel-aktar-dugmesi.tsx`. Satır sonları: CRLF —
`features/guardians/messages.ts`, `tests/routes/finance-analytics.test.tsx`, `routes/transport/index.tsx`,
`routes/attendance/history.tsx`, `routes/classes/detail.tsx`, `tests/routes/transport.test.tsx`,
`tests/routes/attendance-history.test.tsx`, `tests/routes/classes-detail.test.tsx`, `features/classes/messages.ts`; LF —
`routes/guardians.tsx`, `routes/finance/analytics.tsx`, `features/finance/messages.ts`,
`features/finance/components/excel-aktar-dugmesi.tsx`, `tests/routes/guardians.test.tsx`,
`tests/routes/finance-analytics-kart.test.tsx`, `features/classes/disa-aktarim.ts`, `tests/features/classes-disa-aktarim.test.ts`,
`components/ui/messages.ts`. Yeni dosyalar LF.

### T16 — Veliler `/guardians` (Sonnet-A)

**Files:** Create `apps/web/src/features/guardians/disa-aktarim.ts` (LF) · Modify `apps/web/src/features/guardians/messages.ts`
(CRLF; `disaAktar`) · Modify `apps/web/src/routes/guardians.tsx` (LF; `useProfile()` eklenir — `usePermission` zaten var;
`PageContainer` `actions`: menü yalnız `can('org.audit') && v.sekme === 'veliler'`; başka eylem yok) · Create
`apps/web/tests/features/guardians/disa-aktarim.test.ts` (LF, node; yol `../../../src`) · Modify
`apps/web/tests/routes/guardians.test.tsx` (LF; use-profile + `data-export/api` taklidi; +describe 3 `it`).

```ts
disaAktar: { belgeAdi: 'Veli Listesi', dosyaAdiGovdesi: 'veli-listesi',
  kolonlar: { adSoyad: 'Ad Soyad', telefon: 'Telefon', eposta: 'E-posta', adres: 'Adres', cocuklar: 'Çocuklar', portal: 'Portal', kayitTarihi: 'Kayıt Tarihi' },
  filtre: { arama: 'Arama', portal: 'Portal durumu', sinif: 'Sınıf', cokCocuk: 'Çok çocuklu', evet: 'Evet' }, ozet: { toplam: 'Toplam veli' },
  hatalar: { mfaGerekli: 'Veli listesini dışa aktarmak için iki aşamalı doğrulama gerekir.', hizSiniri: 'Çok sık dışa aktarım yapıldı; bir süre sonra yeniden deneyin.' } },
export function portalEtiketi(durum: PortalDurumu): string;   // 'portalda' → GUARDIANS_METIN.portal.portalda · 'davet_gonderildi' → portal.davetGonderildi · 'davet_yok' → portal.davetYok (üst düzey `portal` bloğu)
export interface VeliTanimArgs { orgId: string; okulAdi: string; logoUrl: string | null; yazdiran?: string; suzgecler: GuardianFilters; sinifAdi: (classId: string | null) => string | null }
export function veliKolonlari(): ExcelKolon<GuardianRow>[];
// fullName · phone · email ?? '' · address ?? '' · cocuklar.map((c) => c.ad).join(', ') · portalEtiketi(portalDurumu) · new Date(createdAt) (tarih)
export function veliFiltreOzeti(args: Pick<VeliTanimArgs, 'suzgecler' | 'sinifAdi'>): string | null;   // `Arama: '…' · Portal durumu: … · Sınıf: … · Çok çocuklu: Evet` — boş/çözülemeyen parçalar atlanır; hiç yoksa null
export function veliHataMetni(hata: unknown): string;   // Error.message 'mfa_gerekli' → hatalar.mfaGerekli; 'hiz_siniri' → hatalar.hizSiniri; diğer → mapDataExportError(hata)
export function veliTanimiOlustur(args: VeliTanimArgs): DisaAktarimTanimi<GuardianRow>;
// kampusEtiketi: undefined; oncesi: () => logOrganizationExport({ organizationId: args.orgId, paketler: ['veliler'], hassas: { tckn: false, saglik: false } })
// satirlariGetir: tumSayfalariOku((imlec: GuardianCursor | null) => fetchGuardiansPage(args.orgId, args.suzgecler, imlec)); hataMetni: veliHataMetni; ozetOlustur: [{ Toplam veli: String(satirlar.length) }]
```
Rota `disabled={v.veliler.isPending || v.veliler.satirlar.length === 0}`; `disabledNedeni` yükleniyor / bos. Telefon ve e-posta
BİLİNÇLİ dosyada (spec D7: yalnız kurucu + denetim kaydı).

- [ ] Birim test (önce KIRMIZI): `oncesi` `logOrganizationExport`i tam argümanla çağırır (`vi.mock('../../../src/features/data-export/api')`);
  `veliHataMetni(new Error('mfa_gerekli'))` = `hatalar.mfaGerekli`, `'hiz_siniri'` = `hatalar.hizSiniri`, diğer → `mapDataExportError`;
  `portalEtiketi` üç değer; sayfalayıcı iki sayfa (`fetchGuardiansPage` taklidi; imleç zinciri); sütunlar `telefon`/`eposta` İÇERİR.
  Rota +3 `it`: kurucu (`membership('owner')`) → menü var, Excel öğesi tıklanınca `logOrganizationExport` `xlsxIndir`den ÖNCE
  çağrılır; `membership('admin')` → menü YOK; Kişiler sekmesi (`?sekme=kisiler`) → menü YOK. Mevcut 12 değişmez (12 → 15).

### T17 — Gelir-Gider `/finance/analytics` taşıma (Sonnet-B)

**Files:** Create `apps/web/src/features/finance/disa-aktarim.ts` (LF) · Modify `apps/web/src/features/finance/messages.ts` (LF;
`excel.tetik`, `excel.basarili`, `excel.hata` SİLİNİR — tüketicileri yalnız silinen bileşen ve rota testi; `excel.tumKampusler`,
`excel.sayfa`, `excel.kolonlar`, `excel.baslikSatirlari` KALIR; `disaAktar` eklenir) · Modify `apps/web/src/routes/finance/analytics.tsx`
(LF; `ExcelAktarDugmesi` ithali + kullanımı kalkar; AYNI konuma `DisaAktarMenusu` — sıra Gelir Ekle · Gider Ekle · Dışa aktar ·
Kalemler; `useProfile()` eklenir) · **Delete** `apps/web/src/features/finance/components/excel-aktar-dugmesi.tsx` (K-G109-5 onayı;
`git rm`) · Create `apps/web/tests/features/finance-disa-aktarim.test.ts` (LF, node) · Modify `apps/web/tests/routes/finance-analytics.test.tsx`
(CRLF; use-profile taklidi + `vi.mock('../../src/lib/csv')` + `'../../src/lib/print'`; Koşu D describe'ı menüye uyarlanır — aşağıda) ·
Modify `apps/web/tests/routes/finance-analytics-kart.test.tsx` (LF; YALNIZ use-profile taklidi).

```ts
// features/finance/messages.ts
disaAktar: { belgeAdi: 'Gelir-Gider Defteri', dosyaAdiGovdesi: 'gelir-gider-defteri', kolonlar: { tur: 'Tür' },
  tur: { gelir: 'Gelir', gider: 'Gider' }, ozet: { gelir: 'Gelir toplamı', gider: 'Gider toplamı', net: 'Net' } },
// features/finance/disa-aktarim.ts — finans-excel.ts'den İTHAL: defterSatirlari, defterKolonlari, finansDefteriIndir, type DefterSatiri, type FinansDefteriOpts
export interface DefterMenuSatiri extends DefterSatiri { tur: 'gelir' | 'gider' }
export function defterMenuSatirlari(incomes: ReadonlyArray<IncomeRow>, expenses: ReadonlyArray<ExpenseRow>, items: ReadonlyArray<FinanceItem>): DefterMenuSatiri[];
// defterSatirlari(incomes, items, 'gelir') + defterSatirlari(expenses, items, 'gider'), her satıra `tur`; birleşim `tarih` ARTAN, kararlı (eşit tarihte gelir önce)
export function defterMenuKolonlari(): ExcelKolon<DefterMenuSatiri>[];
// [{ baslik: disaAktar.kolonlar.tur, tip: 'metin', deger: (s) => disaAktar.tur[s.tur] }, ...defterKolonlari()] — Tutar sütunu (başlığı `excel.kolonlar.tutar`) `tip: 'para'` ile EZİLİR (K-G109-7); diğerleri aynen
export function defterOzeti(satirlar: DefterMenuSatiri[]): DisaAktarimOzetSatiri[];   // gelir toplamı · gider toplamı · net (gelir − gider), Math.round(x*100)/100 → parayiBicimle
export interface DefterTanimArgs extends FinansDefteriOpts { logoUrl: string | null; yazdiran?: string }
export function defterTanimiOlustur(args: DefterTanimArgs): DisaAktarimTanimi<DefterMenuSatiri>;
// belgeAdi/dosyaAdiGovdesi disaAktar'dan; okulAdi; kampusEtiketi: args.kampusAdi; filtreOzeti: args.donemOzeti; kolonlar: defterMenuKolonlari();
// satirlariGetir eager: Promise.resolve({ satirlar: defterMenuSatirlari(incomes, expenses, items) }); ozetOlustur: defterOzeti;
// excelIndir: () => finansDefteriIndir({ okulAdi, donemOzeti, kampusAdi, start, end, incomes, expenses, items }) — AYNI iki sayfalı dosya (Excel öğesi ortak xlsxIndir'i DEĞİL bunu çağırır — spec D12)
```
Rota: `<DisaAktarMenusu tanim={defterTanimiOlustur({ okulAdi, donemOzeti, kampusAdi, start, end, incomes: defterFiltrele(incomes, gelirFiltre),
expenses: defterFiltrele(expenses, giderFiltre), items, logoUrl, yazdiran })} disabled={gelirSayisi + giderSayisi === 0}
disabledNedeni={UI_METIN.disaAktar.bos} />` — eski düğmenin konumunda; `kampusAdi` bugünkü hesapla aynı (`excel.tumKampusler` dahil).

- [ ] Birim test (önce KIRMIZI; `vi.mock('../../src/features/finance/finans-excel', async (ithalAt) => ({ ...(await ithalAt<…>()),
  finansDefteriIndir: vi.fn() }))` — `defterSatirlari`/`defterKolonlari` GERÇEK): birleşim sırası (gelir 2026-10-05, gider 2026-10-03,
  gider 2026-10-05 → 03 gider, 05 gelir, 05 gider) ve `tur` etiketi; başlıklar `['Tür', ...excel.kolonlar sırası]`; Tutar sütunu
  `tip: 'para'`; özet gelir/gider/net `parayiBicimle`; `excelIndir()` `finansDefteriIndir`i AYNI nesneyle BİR KEZ çağırır.
- [ ] Rota testi (`finance-analytics.test.tsx`): sıra testi `FINANCE_METIN.excel.tetik` → `UI_METIN.disaAktar.tetik`, `sirali[2]`
  `data-testid` `'disa-aktar'`; `FINANCE_METIN.excel.tetik` düğmesine tıklayan her yer → `user.click(getByRole('button', { name:
  UI_METIN.disaAktar.tetik }))` + `user.click(getByRole('menuitem', { name: UI_METIN.disaAktar.excel }))` (`findByRole` olanlar
  `findByRole`); `finansDefteriIndir` argüman iddiaları AYNEN; `findByText(excel.basarili)` iddiası KALKAR (spec D8: başarı toast'ı
  yok); hata testi: `finansDefteriIndir` reddedince `findByText(UI_METIN.disaAktar.hata)`; `queryByText(excel.basarili)` iddiası
  KALKAR; "düğme yok" iddiası `queryByRole('button', { name: UI_METIN.disaAktar.tetik })` ile AYNI anlamda kalır. Boş defterde
  Excel bekleyen bir test varsa menü kapalı davranışına uyarlanır (tetik `disabled` + `title` `UI_METIN.disaAktar.bos`), iddia
  SİLİNMEZ. 76 → 76. `ls apps/web/src/features/finance/components/excel-aktar-dugmesi.tsx` → yok.

### T5d — C bulgusu: sorgu hata verince tetik ipucu "Veriler yüklenemedi" (Sonnet-A)

**Files:** Modify `apps/web/src/components/ui/messages.ts` (`UI_METIN.disaAktar.yuklenemedi: 'Veriler yüklenemedi'` — `bos`
satırından sonra; TEK satır) · Modify `apps/web/src/routes/transport/index.tsx` (CRLF), `apps/web/src/routes/attendance/history.tsx`
(CRLF), `apps/web/src/routes/classes/detail.tsx` (CRLF) — yalnız `disabled` / `disabledNedeni` ifadeleri · Modify
`apps/web/tests/routes/transport.test.tsx` (CRLF; +1 `it`), `apps/web/tests/routes/attendance-history.test.tsx` (CRLF; +1 `it`),
`apps/web/tests/routes/classes-detail.test.tsx` (CRLF; +1 `it`).

- [ ] transport: `disabledNedeni` = bekleniyor → `yukleniyor`; `routesQuery.isError || childrenQuery.isError || countsQuery.isError`
  → `yuklenemedi`; değilse `bos` (`disabled` zaten üç sorgunun `isSuccess`'ine bağlı — hata → kapalı). history: `disabled` +=
  `dailyQuery.isError || guardianNamesQuery.isError || contactNamesQuery.isError`; `disabledNedeni` sırası `!classId` →
  `sinifSecilmedi`, yükleniyor → `yukleniyor`, hata → `yuklenemedi`, değilse `bos`. classes/detail: `disabled` += `childrenQuery.isError`;
  `disabledNedeni` yükleniyor → `yukleniyor`, hata → `yuklenemedi`, değilse `bos`.
- [ ] Her rota testine +1 `it`: `'… sorgusu hata verince tetik kapalıdır (title "Veriler yüklenemedi")'` — ilgili `fetch…` taklidi
  `mockRejectedValue(new Error('x'))`; başlık görünür kalır; `expect(tetik).toBeDisabled(); expect(tetik).toHaveAttribute('title',
  UI_METIN.disaAktar.yuklenemedi)`. transport 25 → 26, attendance-history 21 → 22, classes-detail 21 → 22.

### T10b — C bulgusu: Sınıf Listesi süzgeç özeti sınıf formunun sözcükleriyle ("Grup: Sabah Grubu") (Sonnet-A)

**Files:** Modify `apps/web/src/features/classes/messages.ts` (CRLF; `disaAktar.filtre.vardiya` ve `disaAktar.vardiya` SİLİNİR —
`disaAktar.filtre` yalnız `egitimYili`) · Modify `apps/web/src/features/classes/disa-aktarim.ts` (LF; `sinifFiltreOzeti` vardiya
parçası `${CLASSES_METIN.form.alanlar.shift.etiket}: ${CLASSES_METIN.form.alanlar.shift.secenekler[sinif.shift]}` → "Grup: Öğle
Grubu"; dosyada 'vardiya' sözcüğü (yorum dahil) KALMAZ — ölçüm) · Modify `apps/web/tests/features/classes-disa-aktarim.test.ts`
(LF; beklentiler 'Eğitim yılı: 2026-2027 · Grup: Sabah Grubu' / '… · Grup: Öğle Grubu' / 'Grup: Sabah Grubu'; `it` başlıkları da
'vardiya' demez; 11 `it` aynen).

- [ ] Ölçüm: `grep -ciF "vardiya" apps/web/src/features/classes/disa-aktarim.ts` ≥ 1 → 0; `grep -cF "vardiya: {"
  apps/web/src/features/classes/messages.ts` 1 → 0; `grep -cF "Grup: " apps/web/tests/features/classes-disa-aktarim.test.ts` 0 → ≥ 3.

### Koşu D kabul ölçütleri

1. tsc 0; vitest: `tests/features/guardians/disa-aktarim.test.ts tests/features/finance-disa-aktarim.test.ts
   tests/features/finance-excel.test.ts tests/features/classes-disa-aktarim.test.ts tests/routes/guardians.test.tsx
   tests/routes/finance-analytics.test.tsx tests/routes/finance-analytics-kart.test.tsx tests/routes/transport.test.tsx
   tests/routes/attendance-history.test.tsx tests/routes/classes-detail.test.tsx tests/ui/disa-aktar-menusu.test.tsx
   tests/functions/yardim-icerik.test.ts tests/design-guard.test.ts tests/print-alanlari.test.tsx tests/turkce-yerel-guard.test.ts`
   yeşil; `it` sayıları guardians 12 → 15, finance-analytics 76 → 76, finance-analytics-kart 2 → 2, finance-excel 21 → 21,
   classes-disa-aktarim 11 → 11, transport 25 → 26, attendance-history 21 → 22, classes-detail 21 → 22, disa-aktar-menusu 13 → 13.
2. `grep -rcF "DisaAktarMenusu" apps/web/src/routes --include=*.tsx | grep -v ':0' | wc -l` 11 → 13 (showcase dahil; Koşu B
   bulgusu 2).
3. `grep -cF "ExcelAktarDugmesi" apps/web/src/routes/finance/analytics.tsx` 2 → 0; `grep -rlF "finance/components/excel-aktar-dugmesi"
   apps/web/src apps/web/tests | wc -l` 1 → 0 (e2e Koşu E'de); dosya silinmiş (`git status` `D`); `features/analytics/components/
   excel-aktar-dugmesi.tsx` DEĞİŞMEZ.
4. `grep -cF "logOrganizationExport" apps/web/src/features/guardians/disa-aktarim.ts` ≥ 1; `grep -cF "'veliler'"` aynı dosyada ≥ 1;
   `grep -cF "Excel'e aktar" apps/web/src/features/finance/messages.ts` 1 → 0; `grep -cF "Defter indirildi."` aynı dosyada 1 → 0;
   `grep -cF "Defter oluşturulamadı"` 1 → 0.
5. T5d: `grep -cF "yuklenemedi" apps/web/src/components/ui/messages.ts` 0 → 1; `apps/web/src/routes/transport/index.tsx`,
   `apps/web/src/routes/attendance/history.tsx`, `apps/web/src/routes/classes/detail.tsx` her birinde `grep -cF "yuklenemedi"` 0 → ≥ 1.
6. T10b: `grep -ciF "vardiya" apps/web/src/features/classes/disa-aktarim.ts` → 0; `grep -cF "vardiya: {" apps/web/src/features/classes/messages.ts`
   1 → 0; `grep -cF "Grup: " apps/web/tests/features/classes-disa-aktarim.test.ts` 0 → ≥ 3.
7. Yerleşim: finance sıra testi (Gelir Ekle · Gider Ekle · Dışa aktar · Kalemler) yeşil; guardians'ta menü tek eylem.
8. Satır sonları (§7 ortak kalıp listesi) korunur; yeni dosyalar LF; `git diff --check` temiz; `git diff --numstat` yalnız kapsam;
   `satir-atif-tara --ozet` / `--basliklar --ozet` 0/0.

**Koşu D kapsamı:** `apps/web/src/features/guardians/disa-aktarim.ts` · `apps/web/src/features/guardians/messages.ts` ·
`apps/web/src/routes/guardians.tsx` · `apps/web/tests/features/guardians/disa-aktarim.test.ts` · `apps/web/tests/routes/guardians.test.tsx`
· `apps/web/src/features/finance/disa-aktarim.ts` · `apps/web/src/features/finance/messages.ts` · `apps/web/src/routes/finance/analytics.tsx`
· `apps/web/src/features/finance/components/excel-aktar-dugmesi.tsx` (silme) · `apps/web/tests/features/finance-disa-aktarim.test.ts`
· `apps/web/tests/routes/finance-analytics.test.tsx` · `apps/web/tests/routes/finance-analytics-kart.test.tsx` (yalnız use-profile)
· T5d: `apps/web/src/components/ui/messages.ts`, `apps/web/src/routes/transport/index.tsx`, `apps/web/src/routes/attendance/history.tsx`,
`apps/web/src/routes/classes/detail.tsx`, `apps/web/tests/routes/transport.test.tsx`, `apps/web/tests/routes/attendance-history.test.tsx`,
`apps/web/tests/routes/classes-detail.test.tsx` · T10b: `apps/web/src/features/classes/messages.ts`,
`apps/web/src/features/classes/disa-aktarim.ts`, `apps/web/tests/features/classes-disa-aktarim.test.ts`.
**Yasaklar:** `finans-excel.ts` (salt ithal), `data-export/**`, `use-veliler.ts`, `features/analytics/**`, `lib/**`,
`components/ui/**` (yalnız `messages.ts` T5d satırı hariç), e2e (gelir-gider.spec Koşu E'de), `npm run build`.

### Koşu D sonuç kaydı (2026-10-15)

`wf_0eb707c1-48a` — **kabul tur 0**, 4 ajan, ≈ 1,53 M token, 66,7 dk, 456 araç çağrısı; devir 0; commit `be592ce7`. Kapı: tsc 0 ·
lint 0 · vitest 28 dosya / 689 test · build 0 · giriş paketi 249,05 KB ("Dışa aktar" giriş paketinde 0) · atıf 0/0/0. `it`:
guardians 15 · finance-analytics 76 · finance-analytics-kart 2 · finance-excel 21 · classes-disa-aktarim 11 · transport 26 ·
attendance-history 22 · classes-detail 22 · disa-aktar-menusu 13; yeni birim testleri guardians 17 · finance 17. Kabul 1–9 Fable
ölçümüyle doğrulandı; kabul 4'ün tabanı 1 değil 2 idi (rota ithali + silinen dosyanın kendi başlık yorumu; hedef 0 karşılandı).

**Bölme inceltmeleri (sapma değil):** (1) T16 sayfalayıcı: `fetchGuardiansPage` davet/çok çocuklu süzgeçlerini SAYFA İÇİNDE uygular
ve imleci ham satırlardan kurar → süzülmüş sayfa `rows: []` + dolu imleçle dönebilir; `tumSayfalariOku` boş sayfada zinciri
bitirdiğinden dışa aktarım sessizce eksik kalırdı → `guardians/disa-aktarim.ts` içinde boş sayfayı atlayan, imleç ilerlemezse
kıran sarmalayıcı (lib değişmedi; +2 birim test; children/classes/fees sayfalayıcılarında sayfa içi süzgeç yok — ölçüldü).
(2) T16 tetik `v.veliler.isError` iken kapalı + 'Veriler yüklenemedi' (T5d ilkesi). (3) `portalEtiketi` mevcut `PORTAL_ETIKET`
eşlemesini kullanır. (4) `useProfile` `VelilerEkrani` bileşeninde (rota iki bileşen; `GuardiansPage` yetkisizken sorgu açmaz);
`okulAdi`/`logoUrl`/`disaAktarabilir` prop olarak iner. (5) T17 rota testinde finans-excel taklidi KISMİ (rota render'da
`defterKolonlari` çağırır). (6) "boş defterde Excel bekleyen test" cümlesi harfiyen uygulanmadı — üç bloğa veri verildi
(`ikiGelir()`), kapalı tetik iddiası sıra testine eklendi; 76 `it` korundu. (7) `excelIndir` `finansDefteriIndir`i TAM sekiz alanla
çağırır (`logoUrl`/`yazdiran` sızmaz; rotadaki `kampusAdi` Map → tanıma `excelKampusAdi` dizesi). (8) Bayat yorum kapıları:
analytics.tsx "Excel'e" 2 → 0, test `ExcelAktarDugmesi` 1 → 0, classes 'vardiya' 4/7 → 0.

**Denetim bulgusu (Sonnet, düşük, ret dışı — düzeltilmedi):** Veliler tetiği yüklü satır sayısına bakıyor; süzgeçle ilk 25 kayıtlık
ham sayfa boş ama `v.veliler.dahaVar` true iken tetik 'kayıt yok' der (oysa sonraki sayfalarda eşleşen veli var) → **Koşu E T16b**.

**Fable bulguları (4, düşük) ve kararları:** (1) kabul 4 tabanı → bu kayıtta düzeltildi. (2) Spec↔kod farkları → spec koda göre
güncellendi: D7 metinleri 'Veli listesini dışa aktarmak için iki aşamalı doğrulama gerekir.' / 'Çok sık dışa aktarım yapıldı; bir
süre sonra yeniden deneyin.' (G69 `DATA_EXPORT_METIN` ile aynı sözcükler); E11 süzgeç özeti "Portal durumu: … · Çok çocuklu: Evet";
§5 Gelir-Gider CSV/PDF sütunları Tür · Tarih · Kalem · Grup · THP kodu · Açıklama · Karşı taraf · Ödeme yöntemi · Belge türü ·
Belge no · Dosya · Tutar (para); risk satırı: `mfa_gerekli` yalnız toast, `/auth/dogrulama` yönlendirmesi YOK — **Fable kararı:**
yönlendirme eklenmez (toast metni ne gerektiğini söyler; kullanıcı isterse tek satır). (3) PDF'te Tutar başlığı 'Tutar (₺)' + hücre
'1.800,00 ₺' → ₺ iki kez → **Koşu E T17b** (menü tablosunda başlık 'Tutar'; Excel'in kendi başlığı değişmez). (4) Gelir-Gider süzgeç
özeti yalnız dönem + kampüs; defter süzgeçleri (grup / kalem / arama) özette görünmüyor → **kabul edildi** (G99 Excel'i ile aynı; spec
§5 böyle); ayrı iş olarak rapora not.

**Tarayıcı turu (Fable, 2026-10-15; rapor 109 §6.6):** Veliler (tek eylem; 3 öğe; `veli-listesi_2026-10-15.xlsx` + CSV; PDF "Veli
Listesi — 15.10.2026" 7 sütun, Toplam veli 2; Kişiler sekmesinde tetik yok), Gelir-Gider ([Gelir Ekle][Gider Ekle][Dışa
aktar][Kalemler]; Excel `gelir-gider-defteri_2025-11-01_2026-10-15_2026-10-15.xlsx` — eski adlandırma korundu; CSV
`gelir-gider-defteri_2026-10-15.csv`; PDF antet 'Merkez', Filtre '01.11.2025 – 15.10.2026', özet Gelir 7.700,00 ₺ · Gider
11.810,00 ₺ · Net -4.110,00 ₺; 'Tutar (₺)' başlığı — T17b), Sınıf Listesi PDF 'Grup: Öğle Grubu' (T10b ✓). Toast yok. Denetim kaydı
(`data.exported`) Koşu E T18'de e2e ile ölçülür.

---

## 8. Koşu E — e2e (Sonnet-A) ‖ yardım merkezi + belgeler (Sonnet-B)

### T18 — `apps/web/e2e/disa-aktarim.spec.ts` + `gelir-gider.spec.ts` locator (Sonnet-A; KENDİ spec'ini koşma izni VAR)

**Files:** Create `apps/web/e2e/disa-aktarim.spec.ts` · Modify `apps/web/e2e/gelir-gider.spec.ts` (Excel adımı:
`page.getByTestId('excel-aktar').click()` → `await page.getByRole('button', { name: 'Dışa aktar', exact: true }).click();
await page.getByRole('menuitem', { name: 'Excel dosyası (.xlsx)', exact: true }).click();`; `bildirim(page, 'Defter
indirildi.')` beklentisi KALKAR (D8); dosya adı iddiası AYNEN).

Spec (kurucu `demo-mudur@ornek.local`; `uiGirisYap`; metin kaynağı: `UI_METIN` (`../src/components/ui/messages`, ithalsiz
yaprak) İTHAL EDİLİR; `FEES_METIN` İTHAL EDİLMEZ (`features/fees/messages.ts` → `@shared/fees` → `zod` zinciri, K1 bekçisi
KIRMIZI olur) — Aidat sütun başlıkları ve 'Acil Durum Listesi (yazdır)' spec içinde DİZE SABİTİ olarak yazılır
(`platform-export.spec.ts` kalıbı, gerekçe yorumu); locator kuralı: `getByRole('button', { name, exact: true })` +
`getByRole('menuitem', { name, exact: true })`; çıplak `getByText` YASAK):
1. `/fees` → Excel: `download.suggestedFilename()` `/^aidat-listesi_\d{4}-\d{2}-\d{2}\.xlsx$/`; `await download.path()`
   → ExcelJS `workbook.xlsx.readFile`: sayfa adı `'Aidat Listesi'`, A1 `'Aidat Listesi'`, tablo başlığı satırı
   `FEES_METIN.disaAktar.kolonlar` sırası (kampüs sütunu tek kampüste YOK), veri satırı 3.
2. `/fees` → CSV: dosya metni `readFileSync(path, 'utf8')` `﻿` ile başlar, ilk satır
   `'Öğrenci;Sınıf;Plan;Vade Tarihi;Tutar;Ödenen;Kalan;Durum;Not'`, `\r\n` ile 4 satır (başlık + 3) + sondaki boş.
3. `/fees` → PDF: `page.addInitScript(() => { (window as any).__yazdirma = { sayac: 0, baslik: '' }; window.print = () => {
   (window as any).__yazdirma.sayac += 1; (window as any).__yazdirma.baslik = document.title; }; })` → tıklama sonrası
   `page.evaluate(() => (window as any).__yazdirma)` `{ sayac: 1, baslik: /^Aidat Listesi — \d{2}\.\d{2}\.\d{4}$/ }`;
   `page.locator('[data-print-area]')` `toHaveCount(0)`; `document.title` eski değere döndü (`afterprint` jsdom değil
   gerçek tarayıcı: `window.dispatchEvent(new Event('afterprint'))` evaluate ile tetiklenir).
4. `/children` → menü → `'Acil Durum Listesi (yazdır)'` → sayaç 1 ve `baslik` `/^Acil Durum Listesi/`.
5. `/guardians` → Excel indirmesi (`veli-listesi_…xlsx`) + `audit_log`da `data.exported` kaydı (`veri-disa-aktarma.spec.ts`
   kalıbı: service_role PostgREST `GET /rest/v1/audit_log?organization_id=eq.…&action=eq.data.exported`); seed'de yönetici
   hesabı YOK → negatif rol kontrolü vitest'te (T16), e2e'de yapılmaz (karta açıkça yazılır).
6. `/staff` → CSV indirmesi `personel-listesi_…csv` (öğretmen hesabıyla: menü görünür — `demo-ogretmen@ornek.local`).
Koşu: `npx playwright test --config=e2e/playwright.config.ts e2e/disa-aktarim.spec.ts e2e/gelir-gider.spec.ts`
(önce `docker restart supabase_edge_runtime_anaokulu`; `dist/` Fable'ın Koşu D sonrası build'i — bu koşuda UI
değişmediğinden güncel).

- [ ] Kırmızı-önce: spec yazılır, `gelir-gider.spec.ts` güncellenir, koşulur → 2/2 yeşil (kanıt: komut + özet).

### T19 — Yardım merkezi + belgeler (Sonnet-B)

**Files:** Modify `supabase/functions/help-center/icerik/konular-yonetici.ts` (`/fees` 223, `/attendance/history` 135,
`/children` 65, `/staff` 299, `/classes` 93, `/transport` 338, `/leave` 324, `/calendar` 207, `/guardians` 79,
`/finance/analytics` 255, `/ozet/ogretmen` 617, `/ozet/veli` 628 konularına `adimlar` sonuna `'Dışa aktar düğmesiyle listeyi Excel, CSV ya da PDF olarak alabilirsiniz.'`
+ `etiketler` dizisine `'Dışa aktar'`; Gelir-Gider konusunun "Excel'e aktar ile seçili dönemin defterini indirin."
cümlesi `'Dışa aktar düğmesiyle defteri Excel, CSV ya da PDF olarak alabilirsiniz.'`, etiket `"Excel'e aktar"` →
`'Dışa aktar'`; Analitik konusu DEĞİŞMEZ) · `konular-muhasebe.ts` (`/fees` 35, `/finance/analytics` 69 aynı değişiklik;
`/children` 112 DEĞİŞMEZ — muhasebe listesi menü almaz) · `konular-ogretmen.ts` (`/classes` 95, `/calendar` 229,
`/leave` 246, `/staff` 260, `/transport` 274) · `teknik-mimari.md` (§9.3 Grup 3 satırına `DisaAktarMenusu`/`YazdirmaTablosu`
cümlesi; §9.4 md.15'in ardına **md.16 "Liste ekranı dışa aktarma deseni (G109, 2026-10-14)"**: tek menü, tek tanım,
CSV kuralları, KVKK sınırı, tavan; `### 7.2ad` bölümünün SONUNA (satır 5355'ten sonra, `## 8.`ten önce) **`### 7.2ae G109 —
Dışa aktarma standardı`** (dosyalar, sözleşme, ekran tablosu, testler); §11.1 satırları #7/#11/#13/#18a/#18b/#18c/#25/#25a/#32a/#34/#37b/#37c'ye
"(G109: Dışa aktar menüsü — Excel/CSV/PDF)" notu; §19 sonuna `| 2026-10-14 | **G109 — Dışa aktarma standardı KAPANDI …** |`
satırı — Fable kapanış sayılarını doldurur, Sonnet taslağı yazar) · `CLAUDE.md` (Tasarım sistemi özetine tek cümle:
"Liste ekranında dışa aktarma yalnız `components/ui/disa-aktar-menusu.tsx` ile (G109); CSV/Excel/PDF tek tanımdan.").

- [ ] Kapı: `npx vitest run tests/functions/yardim-icerik.test.ts tests/features/help-api.test.ts` yeşil (etiket
  `'Dışa aktar'` `components/ui/messages.ts`te AYNEN var; her etiket kendi adımında geçer); `npx -y deno@2.9.6 check
  --quiet supabase/functions/help-center/index.ts` 0; `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` 0.

### T16b — D bulgusu: Veliler tetiği ilk sayfa boş ama devamı varken açık (Sonnet-A)

**Files:** Modify `apps/web/src/routes/guardians.tsx` (LF; `disabled={v.veliler.isPending || v.veliler.isError ||
(v.veliler.satirlar.length === 0 && !v.veliler.dahaVar)}` — `disabledNedeni` zinciri aynen) · Modify
`apps/web/tests/routes/guardians.test.tsx` (LF; G109 describe'ına +1 `it`: `fetchGuardiansPage` taklidi ilk sayfada `{ rows: [],
nextCursor: { createdAt: '…', id: '…' } }` döndürür → tetik ETKİN (süzgeçle ilk ham sayfa boş, devamı var); 15 → 16).

### T17b — D bulgusu: Gelir-Gider menü tablosunda Tutar başlığı ₺ işaretsiz (Sonnet-B)

**Files:** Modify `apps/web/src/features/finance/messages.ts` (LF; `disaAktar.kolonlar` → `{ tur: 'Tür', tutar: 'Tutar' }`) · Modify
`apps/web/src/features/finance/disa-aktarim.ts` (LF; `defterMenuKolonlari` Tutar sütununu `{ ...kolon, baslik:
FINANCE_METIN.disaAktar.kolonlar.tutar, tip: 'para' }` ile ezer — Excel'in kendi 'Tutar (₺)' başlığı `finansDefteriIndir`de
DEĞİŞMEZ) · Modify `apps/web/tests/features/finance-disa-aktarim.test.ts` (LF; başlık beklentisi `['Tür', …excel.kolonlar değerleri,
tutar yerine 'Tutar']`; 17 `it` aynen). Ölçüm: `grep -cF "tutar: 'Tutar'" apps/web/src/features/finance/messages.ts` 0 → 1;
`grep -cF "'Tutar (₺)'" apps/web/tests/features/finance-disa-aktarim.test.ts` → 0.

### Koşu E kabul ölçütleri

1. `ls apps/web/e2e/*.spec.ts | wc -l` 32 → 33; `tests/e2e-import-zinciri-bekcisi.test.ts` yeşil (+1 `it`); T16b/T17b: `tests/routes/guardians.test.tsx`
   15 → 16 `it`, `tests/features/finance-disa-aktarim.test.ts` 17 → 17 yeşil; `grep -cF "tutar: 'Tutar'" apps/web/src/features/finance/messages.ts` 0 → 1.
2. e2e `disa-aktarim.spec.ts` + `gelir-gider.spec.ts` 2/2 yeşil (Sonnet-A kanıtı + Fable kapısında tam e2e).
3. `grep -cF "Dışa aktar" supabase/functions/help-center/icerik/konular-yonetici.ts` 0 → ≥ 12 (özet konuları dahil; muhasebe 0 → ≥ 2,
   ogretmen 0 → ≥ 5); `grep -cF "\"Excel'e aktar\"" …konular-yonetici.ts` 2 → 1 (yalnız Analitik etiketi kalır);
   `grep -cF "\"Excel'e aktar\"" …konular-muhasebe.ts` 1 → 0; `grep -cF "defterini indirin"` yonetici 1 → 0, muhasebe 1 → 0.
4. `grep -cF "G109" teknik-mimari.md` 0 → ≥ 15; `grep -cF "7.2ae" teknik-mimari.md` ≥ 1; `grep -cF "G109" CLAUDE.md` 0 → 1.
5. `git diff --check` temiz; LF korunur; belge modu atıf bekçisi 0.

**Koşu E kapsamı:** `apps/web/e2e/disa-aktarim.spec.ts` · `apps/web/e2e/gelir-gider.spec.ts` ·
`supabase/functions/help-center/icerik/konular-yonetici.ts` · `…/konular-muhasebe.ts` · `…/konular-ogretmen.ts` ·
`teknik-mimari.md` · `CLAUDE.md` · T16b: `apps/web/src/routes/guardians.tsx`, `apps/web/tests/routes/guardians.test.tsx` · T17b:
`apps/web/src/features/finance/messages.ts`, `apps/web/src/features/finance/disa-aktarim.ts`, `apps/web/tests/features/finance-disa-aktarim.test.ts`.
**Yasaklar:** `apps/web/src/**` (T16b/T17b dosyaları hariç — UI değişmez), `e2e/helpers/**`, `e2e/global-*.ts`, diğer spec'ler, `docs/audit/**`
(Fable yazar), `npm run build`.

### Koşu E sonuç kaydı (2026-10-15)

`wf_3d4c19ec-d8e` — **kabul tur 0**, 4 ajan, ≈ 1,62 M token, 62,1 dk, 455 araç çağrısı; devir 0; commit `3e3cdeaa`. Kapı: tsc 0 ·
lint 0 · vitest 9 dosya / 367 test · build 0 · giriş paketi 249,02 KB ("Dışa aktar" giriş paketinde 0) · deno check 0 · atıf 0/0/0.
`it`: guardians 16 · finance-disa-aktarim 17 · finance-analytics 76; e2e spec 32 → 33 (`disa-aktarim.spec.ts`); Opus iki spec'i
kendisi koştu (2/2 yeşil). Kabul 1–7 Fable ölçümüyle doğrulandı ("Dışa aktar" yonetici 24 · muhasebe 4 · ogretmen 12; "Excel'e
aktar" yonetici 1 (Analitik) · muhasebe 0; G109 teknik-mimari 26 · CLAUDE.md 1; 7.2ae 4; tüm dosyalar LF).

**Bölme inceltmeleri:** (1) `features/*/disa-aktarim.ts` sayısı 13 değil 11 (summaries iki özeti taşır) — belgeye 11 yazıldı.
(2) Öğretmen konuları 5 → 6 (`ogretmen-ogrenciler` eklendi; öğretmen /children'a erişir, menü rolsüz). (3) kabul 5'teki
`'Tutar (₺)'` ölçütünün tabanı zaten 0'dı → bölme Opus'u güçlü ölçüt ekledi (`disaAktar.kolonlar.tutar` kaynakta 1, testte 3).
(4) §19 satırları 3 hücreli. (5) PDF sondası tipli (`(window as any)` eslint'i kırardı). (6) §9.7 Gelir-Gider maddesine G109
parantezi. (7) Veliler yardım cümlesi 'kurucu hesabıyla'. (8) `docker restart supabase_edge_runtime_anaokulu` bu iki spec için
gereksiz; kapanış tam e2e'sinden önce (`yardim-merkezi.spec.ts`) yapılır.

**Denetim bulguları (ret dışı; kabul tur 0 — düzeltme turu açılmadı):** orta ×2 (Sonnet-B, `teknik-mimari.md`: §7.2ae "Testler"
listesinde `print-alanlari` ve `check:bundle` iddiaları yanlış; §9.4 md.16 'Zorlayıcı kapılar' ve 'md.15 ile tek primary' yanlış) ·
düşük ×3 (Sonnet-A: `gelir-gider.spec.ts` yorum gerekçesi; `disa-aktarim.spec.ts` heading locator `exact` eksik; `guardians.test.tsx`
kapalı dal iddiası yok) → **Koşu E-1** (§8b).

**Fable bulguları (2, düşük):** (1) T16b ürün kenarı: süzgeç hiçbir sayfada eşleşmezken ilk ham sayfa imleç taşır → tetik açık,
dışa aktarım sessizce boş dosya üretir (D8: başarı bildirimi yok) → **Fable kararı: boş sonuçta bilgi bildirimi
`toast.info(UI_METIN.disaAktar.kayitYok)` — Koşu E-1 T5e** (dosya yine üretilir, D9). (2) kabul 5 `'Tutar (₺)'` ölçütü boş
(taban 0) — ders: her sayısal grep ölçütünün tabanı ölçülür.

## 8b. Koşu E-1 — Koşu E bulguları (Sonnet-A: e2e yorum/locator + guardians testi ‖ Sonnet-B: teknik-mimari düzeltmeleri + boş sonuç bildirimi)

### T18b — E bulguları: e2e yorum gerekçesi + `exact: true` + Veliler testinin öbür dalı (Sonnet-A)

**Files:** Modify `apps/web/e2e/gelir-gider.spec.ts` (LF; YALNIZ dosya başı yorumu: "Dışa aktar menüsünün metinleri … aynı
gerekçeyle LİTERAL" cümlesinin gerekçesi düzeltilir — `components/ui/messages.ts` ithalsiz yapraktır, zod zincirine uzanmaz
(`disa-aktarim.spec.ts` onu ithal eder); menü metinleri bu dosyada ithal listesini `@playwright/test` + `./helpers/giris` ile sınırlı
tutmak için literal; zod gerekçesi yalnız `FINANCE_METIN` için) · Modify `apps/web/e2e/disa-aktarim.spec.ts` (LF; `girisYapVeBekle`
içindeki `getByRole('heading', { name: 'Genel Durum' })` → `{ name: 'Genel Durum', exact: true }`; başka değişiklik yok) · Modify
`apps/web/tests/routes/guardians.test.tsx` (LF; G109 describe'ına +1 `it`: `fetchGuardiansPage` `{ rows: [], nextCursor: null }` →
tetik `toBeDisabled()` ve `title` `UI_METIN.disaAktar.bos`; 16 → 17).

- [ ] Ölçüm: `grep -cF "exact: true" apps/web/e2e/disa-aktarim.spec.ts` artar (heading satırı dahil); `grep -cF "toBeDisabled"
  apps/web/tests/routes/guardians.test.tsx` 0 → ≥ 1; `npx vitest run tests/routes/guardians.test.tsx tests/e2e-import-zinciri-bekcisi.test.ts`
  yeşil; e2e Fable kapanış koşusunda (tam e2e).

### T19b — E bulguları: `teknik-mimari.md` iki yanlış iddia (Sonnet-B)

**Files:** Modify `teknik-mimari.md` (LF): (1) §7.2ae "Testler" maddesindeki bekçi listesinden `print-alanlari` '(menü PDF alanı
yalnız yazdırma anında)' anışı kalkar — menünün yazdırma alanı davranışını ölçen test `tests/ui/disa-aktar-menusu.test.tsx`;
`check:bundle` yalnız giriş paketinin gzip bütçesini (260 KB) ölçer, "Dışa aktar" dizgesinin giriş paketinde olmadığı kapanışta elle
`grep -c "Dışa aktar" dist/assets/index-*.js` ile ölçülür (otomatik bekçisi yok) — cümle buna göre yazılır. (2) §9.4 md.16: 'Zorlayıcı
kapılar: design-guard, print-alanlari, showcase, yardim-icerik' ifadesi, bu testlerin gerçekte ölçtüğüyle değiştirilir (design-guard: ham
`<button>`/hex/px/`dark:` yasağı; showcase: bölüm başlığı; yardim-icerik: etiket ↔ messages; menü davranışı `tests/ui/disa-aktar-menusu.test.tsx`)
ve "ekran başına ayrı Excel/Yazdır düğmesi yazılmaz" kuralının otomatik bekçisi OLMADIĞI açıkça yazılır (kod incelemesi + bu madde);
'(primary yoksa en sonda; md.15 ile tek primary korunur)' parçasındaki 'md.15 ile tek primary korunur' kaldırılır (md.15 kenarlık
kuralıdır; Gelir-Gider'de iki primary var). Belgeye satır numarası yazılmaz.

- [ ] Ölçüm: `grep -cF "md.15 ile tek primary" teknik-mimari.md` 1 → 0; `grep -cF "menü PDF alanı yalnız yazdırma anında" teknik-mimari.md`
  1 → 0; `node .claude/araclar/satir-atif-tara.js --belgeler --ozet` 0.

### T5e — E bulgusu: boş sonuçta bilgi bildirimi (Sonnet-B)

**Files:** Modify `apps/web/src/components/ui/disa-aktar-menusu.tsx` (LF; `satirlariGetir()` sonucu 0 satırsa — Excel, CSV ve PDF
yollarının üçünde — dosya/çıktı yine üretilir (spec D9) ama `toast.info(UI_METIN.disaAktar.kayitYok)` gösterilir; tavan bilgisi
(`tavan(n)`) ile aynı kalıp) · Modify `apps/web/tests/ui/disa-aktar-menusu.test.tsx` (LF; +1 `it`: `satirlariGetir` boş dizi döndürünce
Excel öğesi `xlsxIndir`i yine çağırır ve `toast.info` `UI_METIN.disaAktar.kayitYok` ile çağrılır; 13 → 14).

- [ ] Gerekçe (Koşu E Fable bulgusu): Veliler'de süzgeç hiçbir sayfada eşleşmezken ilk ham sayfa imleç taşır → tetik açık (T16b), dışa
  aktarım sessizce boş dosya üretirdi; başarı bildirimi olmadığından (D8) kullanıcı fark etmezdi. Ölçüm: `grep -cF "kayitYok"
  apps/web/src/components/ui/disa-aktar-menusu.tsx` 0 → ≥ 1; `npx vitest run tests/ui/disa-aktar-menusu.test.tsx tests/routes/fees-index.test.tsx
  tests/routes/guardians.test.tsx` yeşil.

### Koşu E-1 kabul ölçütleri

1. tsc 0; `npx vitest run tests/routes/guardians.test.tsx tests/ui/disa-aktar-menusu.test.tsx tests/e2e-import-zinciri-bekcisi.test.ts
   tests/routes/fees-index.test.tsx tests/design-guard.test.ts` yeşil; `it` guardians 16 → 17, disa-aktar-menusu 13 → 14.
2. T18b: `grep -cF "exact: true" apps/web/e2e/disa-aktarim.spec.ts` artar; `grep -cF "toBeDisabled" apps/web/tests/routes/guardians.test.tsx`
   0 → ≥ 1; `grep -cF "zod" apps/web/e2e/gelir-gider.spec.ts` dosya başı yorumunda menü metinleri için GEÇMEZ (yalnız FINANCE_METIN gerekçesi).
3. T19b: `grep -cF "md.15 ile tek primary" teknik-mimari.md` 1 → 0; `grep -cF "menü PDF alanı yalnız yazdırma anında" teknik-mimari.md` 1 → 0.
4. T5e: `grep -cF "kayitYok" apps/web/src/components/ui/disa-aktar-menusu.tsx` 0 → ≥ 1.
5. `git diff --check` temiz; tüm dosyalar LF; `satir-atif-tara` 0/0/0; `git diff --numstat` yalnız kapsam.

**Koşu E-1 kapsamı:** `apps/web/e2e/gelir-gider.spec.ts` · `apps/web/e2e/disa-aktarim.spec.ts` · `apps/web/tests/routes/guardians.test.tsx` ·
`teknik-mimari.md` · `apps/web/src/components/ui/disa-aktar-menusu.tsx` · `apps/web/tests/ui/disa-aktar-menusu.test.tsx`.
**Yasaklar:** diğer tüm dosyalar; e2e koşulmaz (Fable kapanış koşusu); `npm run build`.

### Koşu E-1 sonuç kaydı (2026-10-15)

`wf_ea977b66-b98` — **kabul tur 0**, 4 ajan, ≈ 0,91 M token, 49,9 dk, 238 araç çağrısı; devir 0; commit `6dfeb63a`. Kapı: tsc 0 ·
lint 0 · vitest 8 dosya / 278 test · build 0 · giriş paketi 249,03 KB ("Dışa aktar" giriş paketinde 0) · atıf 0/0/0. `it`: guardians 17 ·
disa-aktar-menusu 14; `exact: true` 7; `toBeDisabled` 1; 'md.15 ile tek primary' 0; 'otomatik bekçisi' 2; `kayitYok` bileşende 1
(`toast.info(UI_METIN.disaAktar.kayitYok)`); altı dosya LF; `git diff --numstat` yalnız kapsam.

**Bölme inceltmeleri:** `tests/ui/disa-aktar-menusu.test.tsx`te toast taklidi yok (gerçek `<Toaster />`) → T5e testi `vi.spyOn(toast,
'info')` ile ölçer; kırpılma bildirimi `tavan(sonuc.satirlar.length)` ile çağrılır; mevcut "kirpildi" `it`i artık iki bilgi bildirimi
üretir ama iddiası geçer (gerçekte kırpılma ile boş küme birlikte oluşmaz); `gelir-gider.spec.ts` paragrafındaki '`../src/**` ve
`@shared/**` DEĞER importunu kırmızıya boyar' cümlesi 'o zincire uzanan …' ile daraltıldı.

**Denetim bulgusu (Sonnet-B, düşük, ret dışı):** raporda `git diff --check` kanıtının çıkış kodu başka koşudan aktarılmıştı
("her kanıt yalnız kendi komutunun çıktısı" ihlali) — Fable kapısı `git diff --check`i kendisi koştu (temiz).

**Fable bulguları (2, düşük):** (1) T19b ölçütü `grep -cF "menü PDF alanı yalnız yazdırma anında"` tabanı 1 değil 0 (ifade iki satıra
bölünmüştü) → boş ölçüt; bölme Opus'u boşluk-normalize ölçümle değiştirdi (1 → 0) — ders: belge ölçütlerinde taban satır kırılımına
dayanıklı ölçümle alınır. (2) §7.2ae 'Akış' cümlesi boş sonuç bildirimini anmıyor ve D9 özeti spec D9'un ikinci yarısını taşımıyor →
Fable kapanışta tamamladı (`tm-uygula.js`).

## 8c. Koşu F — kapanış sonrası kullanıcı kararları (K-G109-8…13; Sonnet-A: aidat özeti + Öğrenciler boş arama ‖ Sonnet-B: Gelir-Gider süzgeç özeti + F2/F3)

**Kararlar (2026-10-15, AskUserQuestion, birebir):** K-G109-8 "İptal faturalar özete girmesin (Recommended)" · K-G109-9 "Olduğu gibi
kalsın (Recommended)" (kapalı tetik ipucu) · K-G109-10 "Süzgeçler de başlıkta yazılsın (Recommended)" (Gelir-Gider) · K-G109-11 "Hepsi
kalsın (Recommended)" (Fable'ın beş kararı) · K-G109-12 "Şimdi düzeltelim (Recommended)" (Öğrenciler boş arama metni) · K-G109-13 "Şimdi
düzeltelim (Recommended)" (F2 evrak Excel tarih sütunu, F3 veli paketi JSON adı) · K-G109-14 "Koşular bitince dev'e push + yayın PR'ı
(Recommended)".

### TF1 — K-G109-8: Aidat PDF özeti iptal faturaları saymaz (Sonnet-A)

**Files:** Modify `apps/web/src/features/fees/disa-aktarim.ts` (LF; `aidatOzeti` `status === 'cancelled'` satırlarını üç toplamdan da
atlar — satır düzeyi `Kalan` sütunu ekranla aynı kalır; başlık yorumu "TÜM satırların (iptal edilenler dahil)" → "iptal olmayan
satırların") · Modify `apps/web/tests/features/fees-disa-aktarim.test.ts` (LF; `describe('aidatOzeti')` +1 `it`: iptal fatura
(`status: 'cancelled'`, amount 1000, paidTotal 0) özete GİRMEZ; mevcut ilk `it` başlığı "iptal olmayan satırların…" olur; 11 → 12).

### TF2 — K-G109-10: Gelir-Gider süzgeç özeti defter süzgeçlerini yazar (Sonnet-B)

**Files:** Modify `apps/web/src/features/finance/messages.ts` (LF; `disaAktar.filtre: { gelir: 'Gelir süzgeci', gider: 'Gider süzgeci',
grup: 'Grup', kalem: 'Kalem', arama: 'Arama' }`) · Modify `apps/web/src/features/finance/disa-aktarim.ts` (LF; `DefterTanimArgs` +
`gelirFiltre: DefterFiltresi`, `giderFiltre: DefterFiltresi`; `export function defterFiltreOzeti(args: Pick<DefterTanimArgs, 'donemOzeti' |
'gelirFiltre' | 'giderFiltre' | 'items'>): string` — `donemOzeti` + süzgeci dolu her tür için ` · ${Gelir/Gider süzgeci}: Grup: <etiket>,
Kalem: <etiket>, Arama: '<metin>'` (yalnız dolu alanlar, `, ` ile); grup etiketi `INCOME_CATEGORIES` / `EXPENSE_CATEGORIES`
(`@shared/finance`, `slug → etiket`, `defter-filtre.tsx` kalıbı), kalem etiketi `items.find(i => i.slug === kalem)?.etiket ?? kalem`;
`filtreOzeti: defterFiltreOzeti(args)`) · Modify `apps/web/src/routes/finance/analytics.tsx` (LF; `defterTanimiOlustur({ …, gelirFiltre,
giderFiltre })`) · Modify `apps/web/tests/features/finance-disa-aktarim.test.ts` (LF; +2 `it`: süzgeç yokken yalnız dönem; iki süzgeç
doluyken birebir dize; 17 → 19) · `apps/web/tests/routes/finance-analytics.test.tsx` koşulur (76, değişmez).

### TF3 — K-G109-12: Öğrenciler arama/süzgeç sonucu boşken ayrı boş durum (Sonnet-A)

**Files:** Modify `apps/web/src/features/children/messages.ts` (CRLF; `liste.bosSuzgec: { baslik: 'Aramaya uyan öğrenci yok', aciklama:
'Arama ya da süzgeçleri değiştirin.', eylem: 'Süzgeci temizle' }`) · Modify `apps/web/src/routes/children/index.tsx` (CRLF;
`const suzgecAktif = search !== '' || classId !== null || status !== null`; `suzgeciTemizle()` → `setSearchInput('')`, `setSearch('')`,
`setClassId(null)`, `setStatus(null)`; boş dalda `suzgecAktif` ise `EmptyState` `bosSuzgec` metinleri + `Button variant="secondary"`
"Süzgeci temizle", değilse mevcut `liste.bos`; başlıktaki "Öğrenci Ekle" koşulu `canCreate && (rows.length > 0 || suzgecAktif)` — süzgeçli
boş durumda EmptyState'te "Öğrenci Ekle" olmadığından iki özdeş düğme oluşmaz) · Modify `apps/web/tests/routes/children-list.test.tsx`
(CRLF; +2 `it`: arama 'zzz' + boş sonuç → `bosSuzgec` metinleri, "Süzgeci temizle" tıklanınca süzgeçsiz sorgu; süzgeçli boşken başlıkta
"Öğrenci Ekle" görünür; 33 → 35).

### TF4 — K-G109-13: F2 evrak Excel'inde "En Yakın Son Tarih" tarih tipi; F3 veli paketi JSON adı (Sonnet-B)

**Files:** Modify `apps/web/src/features/documents/components/evrak-ozet.tsx` (LF; `kolonSonTarih` sütunu `tip: 'tarih'`, değer
`t ? new Date(`${t}T00:00:00Z`) : null` — `Z` BİLİNÇLİ (`lib/excel.ts` `hucreDegeri` tarih hücresini UTC'den İstanbul gününe yazar; G99-H /
Koşu B yoklama kalıbı); eski "formatEvrakTarihi ile metin" yorumu buna göre; sütun listesi test için dışa aktarılır) · Create
`apps/web/tests/features/documents/evrak-excel-kolonlari.test.ts` (LF, node; 2 `it`: "En Yakın Son Tarih" sütunu `tip: 'tarih'` ve değer
`new Date('2026-11-13T00:00:00Z')`; eksik yokken `null`) · Modify `apps/web/src/features/parent-portal/api.ts` (CRLF; `link.download =
`veri-paketi_${tarih}.json`` — Excel adıyla aynı `_` ayracı) · Modify `apps/web/tests/features/parent-portal-api.test.ts` (LF; `it` başlığı ve
iddiası `veri-paketi_2026-10-02.json`; 46 `it` aynen).

### Koşu F kabul ölçütleri

1. tsc 0; vitest: `tests/features/fees-disa-aktarim.test.ts tests/features/finance-disa-aktarim.test.ts
   tests/features/documents/evrak-excel-kolonlari.test.ts tests/features/parent-portal-api.test.ts tests/routes/children-list.test.tsx
   tests/routes/children-kart.test.tsx tests/routes/finance-analytics.test.tsx tests/routes/documents.test.tsx tests/routes/fees-index.test.tsx
   tests/design-guard.test.ts tests/turkce-yerel-guard.test.ts` yeşil; `it` fees-disa-aktarim 11 → 12, finance-disa-aktarim 17 → 19,
   children-list 33 → 35, parent-portal-api 46 → 46, evrak-excel-kolonlari 2 (yeni), finance-analytics 76 → 76, documents 72 → 72.
2. `grep -cF "'cancelled'" apps/web/src/features/fees/disa-aktarim.ts` 0 → ≥ 1; `grep -cF "bosSuzgec" apps/web/src/features/children/messages.ts`
   0 → 1 ve `apps/web/src/routes/children/index.tsx` 0 → ≥ 1; `grep -cF "gelirFiltre" apps/web/src/features/finance/disa-aktarim.ts` 0 → ≥ 1;
   `grep -cF "tip: 'tarih'" apps/web/src/features/documents/components/evrak-ozet.tsx` 0 → 1; `grep -cF 'veri-paketi_${tarih}'
   apps/web/src/features/parent-portal/api.ts` 0 → 1 ve `grep -cF 'veri-paketi-${tarih}'` 1 → 0.
3. Satır sonları korunur (CRLF: `features/children/messages.ts`, `routes/children/index.tsx`, `tests/routes/children-list.test.tsx`,
   `features/parent-portal/api.ts`, `tests/routes/finance-analytics.test.tsx`; LF: diğerleri); yeni dosya LF; `git diff --check` temiz;
   `satir-atif-tara` 0/0/0; `git diff --numstat` yalnız kapsam.

**Koşu F kapsamı:** `apps/web/src/features/fees/disa-aktarim.ts` · `apps/web/tests/features/fees-disa-aktarim.test.ts` ·
`apps/web/src/features/children/messages.ts` · `apps/web/src/routes/children/index.tsx` · `apps/web/tests/routes/children-list.test.tsx` ·
`apps/web/src/features/finance/messages.ts` · `apps/web/src/features/finance/disa-aktarim.ts` · `apps/web/src/routes/finance/analytics.tsx` ·
`apps/web/tests/features/finance-disa-aktarim.test.ts` · `apps/web/src/features/documents/components/evrak-ozet.tsx` ·
`apps/web/tests/features/documents/evrak-excel-kolonlari.test.ts` · `apps/web/src/features/parent-portal/api.ts` ·
`apps/web/tests/features/parent-portal-api.test.ts`.
**Yasaklar:** `components/ui/**`, `lib/**`, `features/*/api.ts` (parent-portal/api.ts tek satır hariç), `finans-excel.ts`, `filtre.ts`,
`defter-filtre.tsx`, `muhasebe-liste.tsx`, e2e, `npm run build`.

### Koşu F sonuç kaydı (2026-10-15)

`wf_23916266-b59` — **KABUL tur 1**, 7 ajan, ≈ 1,82 M token, 85,3 dk; devir 2; commit `5e6ef806`. Kapı (Fable, bayraklı build):
tsc 0 · lint 0 · vitest 13 dosya / 501 test · build 0 · giriş paketi 249,04 KB · 'Dışa aktar' giriş paketinde 0 · atıf 0/0/0.
`it`: fees-disa-aktarim 12 · finance-disa-aktarim 19 · children-list 35 · parent-portal-api 46 · evrak-excel-kolonlari 2 (yeni) ·
finance-analytics 76 · documents 72 · excel 36.
- **Tur 0 ret (iki bulgu, ikisi de devir):** F2 (`evrak-ozet.tsx` tarih tipi) `tests/excel.test.tsx`teki iki `it`i kırdı (yüksek →
  Sonnet-B; `formatEvrakTarihi` beklentisi tarih hücresine uyarlandı, ithal kaldırıldı, 36 `it` korundu); `teknik-mimari.md` §7.2ae
  Aidatlar "PDF özeti" ve Gelir-Gider "süzgeç özeti" hücreleri kodla çelişti (orta → Sonnet-A). İkisi de kart dışı dosya — devir kuralı,
  koşu sonunda kullanıcıya raporlandı.
- **Fable bulguları (4):** (1) Excel defterinin başlığı süzgeç satırı almıyor (orta) → kullanıcı kararı **K-G109-15** → Koşu G TG1;
  (2) aidat özet etiketleri iptalin hariç olduğunu söylemiyor (düşük) → **K-G109-16** → Koşu G TG2; (3)/(4) kabul ölçütü 3'teki
  "numstat yalnız kapsam (13 yol)" izlenmeyen yeni dosyayı sayamaz (düşük; ders: numstat yalnız izlenen yolları sayar — yeni dosya
  `git status --porcelain` `??` satırıyla ölçülür, devirler numstat'a eklenir).
- **Ders:** denetçinin "PDF ve CSV süzgeç satırı" ifadesi yalnız PDF için doğruydu — CSV tablo dışında satır taşımaz (D4); çıktı türü
  iddiası `csvIndir` / `baslikSatirlariUret` çağrılarına karşı ölçülür.

## 8d. Koşu G — Koşu F denetçisinin iki Fable bulgusu (K-G109-15/16; Sonnet-A: Excel defteri başlığına süzgeç satırı ‖ Sonnet-B: aidat özet etiketlerine "(iptal hariç)")

**Kararlar (2026-10-15, AskUserQuestion, birebir):** K-G109-15 "Evet, Excel başlığına da eklensin (Recommended)" — Gelir-Gider
menüsünün Excel öğesi (iki sayfalı defter) başlığında yalnız dönem ve kampüs yazıyordu; PDF raporunun antet satırı K-G109-10'dan beri
dolu defter süzgeçlerini yazıyor, iki çıktı tutarsızdı · K-G109-16 "Etiketlere not eklensin (Recommended)" — aidat PDF özeti
K-G109-8'den beri iptal faturaları saymıyor, tablo iptal satırlarını "İptal" durumuyla listelemeye devam ediyor, etiketler bunu
söylemiyordu. Ölçüm notu (Fable): CSV hiçbir ekranda tablo dışında satır taşımaz (`csvIndir` yalnız sütun + satır alır); süzgeç
özeti PDF antetinde ve ortak Excel'in `baslikSatirlariUret` başlık satırındadır; Gelir-Gider'in Excel öğesi `excelIndir` ile
`finansDefteriIndir`e gittiğinden o satırı almıyordu. Koşu F denetçisinin "PDF ve CSV" ifadesi bu yüzden yalnız PDF için doğrudur.

### TG1 — K-G109-15: Excel defterinin başlığına süzgeç satırı (Sonnet-A)

**Files:** Modify `apps/web/src/features/finance/messages.ts` (LF; `excel.baslikSatirlari: (okul: string, donem: string, kampus:
string, suzgecOzeti = '') =>` — üç satır aynen; `suzgecOzeti !== ''` ise DÖRDÜNCÜ satır olarak dizenin kendisi (ön ek yok — parçalar
zaten "Gelir süzgeci: …" / "Gider süzgeci: …" etiketlidir); `excel:` üstündeki "üç satırı verir (okul, dönem özeti, kampüs)" yorumu
"+ dolu defter süzgeci varsa dördüncü satır (K-G109-15)"; `disaAktar` üstündeki `filtre` yorumundaki "(CSV + PDF; K-G109-10)" →
PDF raporunun antet satırı ve Excel defterinin dördüncü başlık satırı (K-G109-10/15); CSV tablo dışında satır taşımaz) · Modify
`apps/web/src/features/finance/finans-excel.ts` (LF; `FinansDefteriOpts.suzgecOzeti?: string` — `undefined` ya da `''` → satır yok;
`finansDefteriIndir` başlığı `METIN.baslikSatirlari(opts.okulAdi, opts.donemOzeti, opts.kampusAdi, opts.suzgecOzeti ?? '')` ile kurar;
dosya başı "her sayfa üç başlık satırı (okul, dönem, kampüs)" cümlesi dördüncü satırı anlatır; sütunlar, TOPLAM satırı ve dosya adı
DEĞİŞMEZ) · Modify `apps/web/src/features/finance/disa-aktarim.ts` (LF; `export function defterSuzgecOzeti(args:
Pick<DefterTanimArgs, 'gelirFiltre' | 'giderFiltre' | 'items'>): string` — yalnız dolu defterlerin "Gelir süzgeci: …" /
"Gider süzgeci: …" parçaları ` · ` ile, ikisi de boşsa `''` (mevcut `defterSuzgecAltOzeti` korunur); `defterFiltreOzeti` artık
`donemOzeti` + (boş değilse ` · ` + `defterSuzgecOzeti`) → ÇIKTISI DEĞİŞMEZ; `excelIndir` `finansDefteriIndir`e DOKUZUNCU alan
`suzgecOzeti: defterSuzgecOzeti(args)` geçirir; dosya başı "Excel defterinin başlığı yalnız dönemi yazar ve `excelIndir` süzgeçleri
görmez" ve `excelIndir` üstündeki "(Excel defterinin başlığı yalnız dönemi yazar)" yorumları yeni davranışa göre yazılır) · Modify
`apps/web/src/routes/finance/analytics.tsx` (LF; YALNIZ yorum: "Excel defteri onları görmez" → Excel defterinin dördüncü başlık
satırını da besler (K-G109-15); kod değişmez) · Modify `apps/web/tests/features/finance-excel.test.ts` (LF; mevcut `it`ler aynen —
`opts()` `suzgecOzeti` vermez, üç satır; `describe('finansDefteriIndir')` içine +1 `it`: `opts({ suzgecOzeti: "Gelir süzgeci: Grup:
Bağış · Gider süzgeci: Arama: 'kırtasiye'" })` → iki sayfanın da `baslikSatirlari` DÖRT satır, ilk üçü `M.baslikSatirlari('Demo
Anaokulu', '01.10.2026 – 31.10.2026', 'Tüm kampüsler')`, dördüncüsü dizenin kendisi; `opts({ suzgecOzeti: '' })` → üç satır; 21 → 22) ·
Modify `apps/web/tests/features/finance-disa-aktarim.test.ts` (LF; iki anahtar listesinde `'start'`tan sonra `'suzgecOzeti'`
(dokuz anahtar); ilk `it` başlığı "argüman TAM dokuz alandır (süzgeç özeti dahil; logoUrl ve yazdiran sızmaz)" ve `toEqual`
nesnesine `suzgecOzeti: ''` (BOS_FILTRE); K-G109-10 `it`indeki "Süzgeç durumları Excel defterine SIZMAZ" yorumu ve iddiası tersine
döner: `suzgecOzeti` `"Gelir süzgeci: Grup: Bağış, Kalem: Nakdi bağış, Arama: 'kermes' · Gider süzgeci: Arama: 'kırtasiye'"` olarak
GEÇER; `describe('defterFiltreOzeti')`e +1 `it`: `defterSuzgecOzeti` boş süzgeçlerde `''`, dolu süzgeçlerde dönemsiz dize ve
`defterFiltreOzeti` = `${donemOzeti} · ${defterSuzgecOzeti(...)}`; 19 → 20) · Modify
`apps/web/tests/routes/finance-analytics.test.tsx` (CRLF; "SÜZÜLMÜŞ giderler" `it`inde anahtar listesi dokuz (`'suzgecOzeti'`
`'start'`tan sonra) ve `toEqual` nesnesine `suzgecOzeti: "Gider süzgeci: Arama: 'elektrik'"`; `it(` 76 → 76).

### TG2 — K-G109-16: aidat PDF özeti etiketlerine "(iptal hariç)" (Sonnet-B)

**Files:** Modify `apps/web/src/features/fees/messages.ts` (CRLF; `disaAktar.ozet` → `toplam: 'Toplam tutar (iptal hariç)'`,
`odenen: 'Ödenen (iptal hariç)'`, `kalan: 'Kalan (iptal hariç)'`; `disaAktar` üstündeki yorumdaki "PDF özet etiketleri" ibaresine
"(iptal hariç notu — K-G109-8/16)"; `faturalar.ozet` (ödeme paneli, `payment-sheet.tsx`) DOKUNULMAZ) · Modify
`apps/web/src/features/fees/disa-aktarim.ts` (LF; YALNIZ `aidatOzeti` üstündeki yorum: etiketler iptalin hariç olduğunu söyler
(K-G109-16); kod değişmez) · Modify `apps/web/tests/features/fees-disa-aktarim.test.ts` (LF; `describe('aidatOzeti')`e +1 `it`:
`aidatOzeti([...])` sonucunun üç etiketi literal `'Toplam tutar (iptal hariç)'` / `'Ödenen (iptal hariç)'` / `'Kalan (iptal hariç)'`
ile pinlenir (mevcut `it`ler `FEES_METIN` anahtarını kullandığından değişmez); 12 → 13).

### Koşu G kabul ölçütleri

1. tsc 0; vitest: `tests/features/finance-excel.test.ts tests/features/finance-disa-aktarim.test.ts tests/routes/finance-analytics.test.tsx
   tests/features/fees-disa-aktarim.test.ts tests/routes/fees-index.test.tsx tests/ui/yazdirma-tablosu.test.tsx tests/design-guard.test.ts
   tests/turkce-yerel-guard.test.ts` yeşil; `grep -cE "^\s*it\("`: finance-excel 21 → 22, finance-disa-aktarim 19 → 20, finance-analytics
   76 → 76, fees-disa-aktarim 12 → 13.
2. `grep -cF "suzgecOzeti"`: `features/finance/finans-excel.ts` 0 → ≥ 2, `features/finance/messages.ts` 0 → ≥ 1,
   `features/finance/disa-aktarim.ts` 0 → ≥ 1; `grep -cF "'suzgecOzeti',"`: `tests/features/finance-disa-aktarim.test.ts` 0 → 2,
   `tests/routes/finance-analytics.test.tsx` 0 → 1; `grep -cF "sekiz" tests/features/finance-disa-aktarim.test.ts` 3 → 0;
   `grep -cF "yalnız dönemi yazar" features/finance/disa-aktarim.ts` 2 → 0; `grep -cF "CSV + PDF; K-G109-10" features/finance/messages.ts`
   1 → 0; `grep -cF "Excel defteri onları görmez" routes/finance/analytics.tsx` 1 → 0; `grep -cF "(iptal hariç)"`:
   `features/fees/messages.ts` 0 → 3, `tests/features/fees-disa-aktarim.test.ts` 0 → ≥ 1.
3. `defterFiltreOzeti` çıktısı değişmez (mevcut iki `it` aynen yeşil); Excel sütunları, TOPLAM satırı ve dosya adı değişmez
   (finance-excel mevcut 21 `it` aynen); satır sonları korunur (CRLF — CR sayısı = satır sayısı: `features/fees/messages.ts`,
   `tests/routes/finance-analytics.test.tsx`; LF — CR 0: diğer sekiz dosya); `git diff --check` temiz; `satir-atif-tara` 0/0/0;
   `git diff --numstat` yalnız kapsamdaki on yol (+ raporlanan devirler).

**Koşu G kapsamı:** `apps/web/src/features/finance/messages.ts` · `apps/web/src/features/finance/finans-excel.ts` ·
`apps/web/src/features/finance/disa-aktarim.ts` · `apps/web/src/routes/finance/analytics.tsx` ·
`apps/web/tests/features/finance-excel.test.ts` · `apps/web/tests/features/finance-disa-aktarim.test.ts` ·
`apps/web/tests/routes/finance-analytics.test.tsx` · `apps/web/src/features/fees/messages.ts` · `apps/web/src/features/fees/disa-aktarim.ts` ·
`apps/web/tests/features/fees-disa-aktarim.test.ts`.
**Yasaklar:** `components/ui/**`, `lib/**`, `features/finance/filtre.ts`, `features/finance/api.ts`, `features/fees/api.ts`, `routes/fees/**`,
e2e, yardım merkezi içeriği, `npm run build`; yeni mesaj anahtarı yalnız kartlarda yazılanlar; Excel sütunu / dosya adı /
`defterFiltreOzeti` çıktısı değişmez; `faturalar.ozet` değişmez.

### Koşu G sonuç kaydı (2026-10-15)

`wf_52495c3b-26f` — **KABUL tur 0**, 4 ajan, ≈ 0,89 M token, 43,3 dk; devir 0; commit `5a3d66dd`. Kapı: tsc 0 · lint 0 · TAM vitest 514 dosya / 9 538 test (124 s) · bayraklı build 0 · giriş paketi 249,06 KB · 'Dışa aktar' giriş paketinde 0 · atıf 0/0/0.
`it`: finance-excel 21 → 22 · finance-disa-aktarim 19 → 20 · finance-analytics 76 · fees-disa-aktarim 12 → 13. Tur 0 kabul, devir yok. 3 Fable bulgusu — hepsi `teknik-mimari.md`: §7.2ae Gelir-Gider hücresi "defter süzgeçlerini yazmaz" (orta), §9.7 G99 cümlesi "3 başlık satırı" (düşük), §7.2ae Aidatlar "PDF özeti" eski etiketler (düşük); kartlar belgeleri yasakladığından Sonnet'ler engellere yazdı, Fable belge commit'inde düzeltti (Koşu E-1 emsali). Sonnet-A tasarım kararı (kabul): `DefterTanimArgs extends Omit<FinansDefteriOpts, 'suzgecOzeti'>` — çağıran süzgeç özetini veremez, tanım onu süzgeç durumlarından kurar. Bölme notu / ders: Bash'te `grep -c $'\r'` LF dosyada da satır sayısı döndürür; CR sayımı `tr -cd '\r' | wc -c` ya da `git ls-files --eol` (Fable `grep -c -U` ile doğru ölçmüştü, `-U` şart).

---

## 9. Kapanış (Fable)

- [ ] Her koşu sonrası kapı: `npx tsc --noEmit` · `npm run lint` · hedefli vitest · `npm run build` · `npm run
  check:bundle` (giriş paketinde `grep -c "Dışa aktar" dist/assets/index-*.js` → 0; giriş-paketi dersi) · commit
  (Türkçe, `feat(g109)`/`test(g109)`/`docs(g109)`, trailer).
- [ ] Koşu D sonrası: tam `npx vitest run` (beklenen 9 317 + yeni testler; yeni e2e spec Koşu E'de +1) · `db reset`
  → `test db` → TÜM e2e (33 spec; `operasyon`/`saglik-kayit`/`yardim-merkezi`/`gelir-gider` seed'e yazar — ikinci koşu
  öncesi `db reset`) · görsel tur: 11 ekran × 3 öğe × iki tema, `emulateMedia print` görüntüleri
  (`.playwright-mcp/g109-kapanis/`), menü 375 px'te sarma.
- [ ] Rapor `docs/audit/109-disa-aktarma-standardi.md` (Koşu 0 tablosu, koşular, kapılar, devirler/bulgular, görsel
  tur, 🔒 kullanıcı adımları: canlıda gerçek yazıcı/iOS Safari dumanı, kurucu MFA'lı hesapla Veliler dışa aktarımı).
- [ ] Hafıza: `g109-disa-aktarma-standardi.md` + `MEMORY.md` satırı; teknik-mimari §19 satırı sayılarla tamamlanır.
- [ ] Push YOK (aşama kapanışı kuralı); yayın PR'ı ayrı kullanıcı kararı.

### Kapanış kaydı (2026-10-15)

- Kapılar: tam `npx vitest run` 513 dosya / 9 528 test yeşil, 118,6 s (2026-10-15, HEAD `6dfeb63a`) · lint 0 · build 0 · `check:bundle` 249,03 KB (bayraklı build 249,04 KB) ("Dışa aktar" giriş paketinde 0) · pgTAP
  `db reset` → `test db` 145 dosya / 7 099 test PASS (edge runtime yeniden başlatıldı) · e2e 33 spec / 61 test: 60 yeşil + `giris-google.spec.ts` (G108) 1 kırmızı — yerel build `VITE_GOOGLE_GIRIS` bayrağı olmadan alınmıştı (ortam; CI bayrağı `saas-e2e.yml` verir); `VITE_GOOGLE_GIRIS=1 npm run build` sonrası aynı spec 5/5 yeşil (6,3 dk + 17 s; `db reset` + pgTAP sonrası, edge runtime taze) · atıf bekçisi 0/0/0 · deno check 0.
- Görsel tur: §6.2 (Koşu 0, 16 nokta) + §6.4–6.6 (B/C/D, 13 ekran) + kapanış koyu tema `.dark` (fees / guardians / finance: tetik ve menü token renkleri tutarlı; `*-koyu-menu.png`) · 375 px (fees / children / staff: başlık eylemleri iki satıra sarar, yatay kaydırma yok — içerik 366 px; menü öğeleri ekran içinde; `*-375-menu.png`) · yazdırma: alan yalnız `window.print()` çağrısı sürerken DOM'da (çağrı dönünce kalkar, başlık `afterprint` ile geri gelir) — emülasyon ekran görüntüsü bu yüzden alınamaz; sonda içinde alan + başlık ("Aidat Listesi — 15.10.2026") doğrulandı, çağrı sonrası alan 0 / gövde işareti 0 / başlık geri; dosyalar `.playwright-mcp/g109-kapanis/` (rapor §6.7).
- Rapor `docs/audit/109-disa-aktarma-standardi.md` §1/§2/§4/§5/§7 dolduruldu; teknik-mimari §19 satırı tamamlandı; hafıza güncellendi.
- Push YOK (aşama kapanışı kuralı); yayın PR'ı ayrı kullanıcı kararı. Kapanış commit'i `bu belgenin commit'i`.

### Yayın kaydı (2026-10-15, K-G109-14)

Kapanış sonrası kapılar (Koşu F + G, Fable): tsc 0 · lint 0 · TAM vitest 514 dosya / 9 538 test (124 s) · bayraklı build 0 · giriş paketi 249,06 KB (≤ 260) · 'Dışa aktar' giriş paketinde 0 · atıf 0/0/0 · e2e 33 spec / 61 test yeşil (6,7 dk; `db reset` sonrası, `VITE_GOOGLE_GIRIS=1` build) · pgTAP: migration değişmedi, kapanıştaki 145 dosya / 7 099 test ölçümü geçerli. Tarayıcı turu: rapor 109 §6.8. yerel `dev` 22 commit ile `origin/dev`e push edildi (`b533e113..5a3d66dd`, 2026-10-15); yayın PR'ı **#138** (dev→main) açıldı, bu belge commit'i de aynı PR'dadır; CI koşusu `38762011341` (push) + PR koşusu PR sayfasında; birleştirme KULLANICI ONAYIYLA, deploy Actions (`saas-deploy.yml`) ile → **BİRLEŞTİ ve CANLIDA 2026-10-15:** PR CI koşusu `38762156391` yeşil (31 dk 53 s), merge commit `deba999c` (kullanıcı kararı "CI yeşil olunca birleştir ve yayına al"), deploy `38766943498` yeşil 12/12 adım (3 dk 11 s); kimliksiz duman: `/`, `/login`, `/hukuki/gizlilik` 200 ve canlı tembel parçalarda sürüm metinleri ("Aramaya uyan öğrenci yok", "(iptal hariç)", "Gider süzgeci", menü öğeleri) doğrulandı; 🔒 kimlikli duman kullanıcıda
