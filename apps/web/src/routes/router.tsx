import { Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate, Outlet, type RouteObject } from 'react-router';
import {
  RequireAuth,
  RequireOrg,
  FullPageLoading,
} from './guards';
import { EskiRotaYonlendirmesi } from './settings/eski-rota-yonlendirmesi';
import { OgretmenOdasiYonlendirmesi } from './portal/ogretmen-odasi-yonlendirmesi';
import { GrupYonlendirmesi } from './settings/grup-yonlendirmesi';
import { eskiRotaYonlendirmeleri, grupKokleri, grupRotasi } from '../features/settings/ayar-rotalari';
// G113 dalga 1 (T9) — tembel ekran yüklemesi: aşağıdaki lazy çağrıları React.lazy ile aynı
// sözleşmeyi taşıyan bu işlevi kullanır; tek fark ekran parçası indirilemezse sayfayı bir
// kez yenilemesidir (lib/tembel-yukle.ts). Kök hata ekranı, yükleme kapısı sağlayıcısı ve iki
// fallback bileşeni giriş paketinde KALIR (statik içe aktarma); kök rota createAppRouter içindedir.
import { tembelLazy as lazy } from '../lib/tembel-yukle';
import { KokHataEkrani } from './kok-hata';
import { YuklemeKapisiProvider, KapiYukleniyorTetik } from '../components/layout/yukleme-kapisi';
import { IcerikIskeleti } from '../components/layout/icerik-iskeleti';

// G28 Adım 3 ön-adımı (K4-C) — adlandırılmış export
// `lazy(() => import(...).then((m) => ({ default: m.X })))`
// ile alınır (AppShell `app-shell.tsx`'te adlandırılmış export). Route-level
// `lazy:` alanı BİLEREK kullanılmadı — depo 22+ rotada zaten bu React.lazy +
// `suspended()` kalıbını kullanıyor; fallback kaynakları aşağıdaki iki
// sarmalayıcıdır (kabuk düzeyi ve içerik düzeyi). Yeni bir ikinci kalıp
// açmak tutarlılığı bozardı.
const AppShell = lazy(() => import('../components/layout/app-shell').then((m) => ({ default: m.AppShell })));

// Aşama 12 sertleştirme — rota bazlı kod bölünmesi (teknik-mimari.md §10.4b:
// ilk yükleme JS bütçesi). Kritik yol olarak
// entry'de KALANLAR: guard'lar (`RequireAuth`/`RequireOrg`, `guards.tsx`) + `FullPageLoading`
// — ilk boyanın hızını hiçbir tembel-yükleme gecikmesi etkilemesin diye (Y7-7: giriş
// ekranı ve kabukları kalktı). **REVİZYON 2026-08-18, G28 Adım 3 ön-adımı
// (K4-C):** `AppShell` (→ Sidebar + Topbar + nav-items + nav ikonları zinciri)
// artık entry'de DEĞİL — kendi tembel chunk'ına çıkarıldı (259.83→218.45 KB,
// boşluk 0.17→41.55 KB; o tarihteki bütçe ölçümü, teknik-mimari.md
// §10.4b). Lazy sınırı guard zincirinin
// EN İÇİNDE, `AppShell`'in kendi `element`'i üstünde (aşağıda `suspended(
// <AppShell />)`) — tüm guard'lar (RequireAuth→RequireOrg) ÖNCE çalışır;
// guard kendi tam sayfa ekranını döndürürse AppShell chunk'ı hiç istenmez.
// Girişten kabuğa ilk geçişte AppShell'in `children`'ı (dashboard vb.) de
// kendi chunk'ında olduğundan
// seri (waterfall) bir ek indirme doğar — BİLİNÇLİ kabul, yalnız girişte bir
// kez (raporda ölçüldü). Geri kalan TÜM ekranlar `React.lazy` ile ayrı
// chunk. G113 dalga 1 (T9) sonrası iki Suspense sarmalayıcısı vardır:
// kabuk düzeyindeki `suspended()` fallback olarak yükleme kapısını tetikler
// (kapı zincirindeki guard'lar da aynı kapıyı kullanır; tek tam sayfa
// Skeleton-tabanlı `FullPageLoading` kaplamasını kök rotadaki sağlayıcı
// çizer — spinner YASAK, §10.3 tasarım kuralı; görsel süreklilik, düzen
// sıçraması yok); içerik düzeyindeki `suspendedIcerik()` ise menü ve üst
// çubuk görünür kalırken yalnız içerik alanında iskelet gösterir.
//
// Y7-7 (K-Y7-29) — giriş ekranı, okulsuz hesap sayfası, hukuki onay sayfası, okul kurulum
// sihirbazı sayfası ve giriş sonrası kapı kalktı: eski adresleri "Sayfa bulunamadı" ekranına düşer.
// G55 Dalga 1 — Ayarlar grup rotaları; tarihçe docs/route-redirects.md.
// Dosyalar `routes/settings/<grup>/<sayfa>.tsx` altına taşındı (git mv);
// bileşen adları AYNEN kalır, yalnız lazy import yolları değişti.
const OrganizationSettingsPage = lazy(() => import('./settings/okul/bilgiler'));
// G16 — sidebar'daki tek "Ayarlar" öğesinin hedefi: çıplak /settings, rolün
// erişebildiği ilk sekmeye yönlendirir (routes/settings/index.tsx).
const SettingsIndexPage = lazy(() => import('./settings/index'));
const ProfileSettingsPage = lazy(() => import('./settings/hesabim/profil'));
const PrivacySettingsPage = lazy(() => import('./settings/kayit/kvkk'));
const LocationsSettingsPage = lazy(() => import('./settings/okul/kampusler'));
// G67-C Görev 2 (Sonnet-B) — /settings/okul/egitim-yili (cari eğitim yılı + yıl devri sihirbazı).
const EgitimYiliSettingsPage = lazy(() => import('./settings/okul/egitim-yili'));
// Y8-3 (G16) — /settings/okul/yedekleme (son yedek, yedek klasörü, "Şimdi yedekle").
const YedeklemeSettingsPage = lazy(() => import('./settings/okul/yedekleme'));
// Y8-5 (G16) — /settings/okul/guncelleme (kurulu sürüm, "Denetle", güncellemeyi kurma).
const GuncellemeSettingsPage = lazy(() => import('./settings/okul/guncelleme'));
const BulletinSettingsPage = lazy(() => import('./settings/isleyis/gunluk-akis'));
const AttendanceAlertsSettingsPage = lazy(() => import('./settings/isleyis/devamsizlik'));
const EvrakSettingsPage = lazy(() => import('./settings/kayit/evrak'));
const ClassesPage = lazy(() => import('./classes'));
const ClassDetailPage = lazy(() => import('./classes/detail'));
const ChildrenPage = lazy(() => import('./children'));
const ChildFormPage = lazy(() => import('./children/form'));
const ChildDetailPage = lazy(() => import('./children/detail'));
// G64 — exceljs bu chunk'ta dinamik (şablon üretimi/ayrıştırma), ayrı lazy chunk.
const ChildImportPage = lazy(() => import('./children/import'));
const AttendancePage = lazy(() => import('./attendance'));
const AttendanceHistoryPage = lazy(() => import('./attendance/history'));
// G24 Görev 5 — /attendance/alerts (owner ve admin uyarı onay kuyruğu ekranı,
// `attendance.alerts`). AttendanceHistoryPage satırının HEMEN ARDI (kart §3.3).
const AttendanceAlertsPage = lazy(() => import('./attendance/alerts'));
// Y4-3 — /attendance/excuses (Mazeret Kayıtları; kurucu + yönetici, `org.admin`).
const AttendanceExcusesPage = lazy(() => import('./attendance/excuses'));
const ReportsNewPage = lazy(() => import('./reports/new'));
// G87 Dalga B — /reports/analytics (owner ve admin analitik raporlar). ReportsNewPage'in
// HEMEN ARDINDA (kart §"Dalga B" adım 7).
const ReportsAnalyticsPage = lazy(() => import('./reports/analytics'));
const ReportViewPage = lazy(() => import('./reports/view'));
const AnnouncementsPage = lazy(() => import('./announcements'));
const AnnouncementFormPage = lazy(() => import('./announcements/new'));
const FeesPage = lazy(() => import('./fees'));
const FeePlansPage = lazy(() => import('./fees/plans'));
const LotteryApplicationsPage = lazy(() => import('./lottery/applications'));
// G45 Faz 3 Görev 8 — dört adımlı tam sayfa başvuru sihirbazı: iki rota TEK
// bileşende (routes/lottery/basvuru-sihirbazi.tsx `isEdit = Boolean(applicationId)`
// kalıbı, children/form.tsx İLE AYNI). FINAL düzeltme (Minor #7 — bayat
// yorum) Görev 11'de eski `ApplicationFormDialog` (597 satır) SİLİNDİ; her
// iki rota artık routes/lottery/applications.tsx'in liste satırlarından
// ("Başvuru Ekle"/"Düzenle") `<Link>`le DOĞRUDAN erişilir.
const BasvuruSihirbaziPage = lazy(() => import('./lottery/basvuru-sihirbazi'));
const LotteryDrawPage = lazy(() => import('./lottery/draw'));
const LotteryResultsPage = lazy(() => import('./lottery/results'));
const DashboardPage = lazy(() => import('./dashboard'));
// G41 Görev 18 / Y7-4 — kura töreni Sahne sayfası (salonda yansıtılan görünüm);
// kendi lazy chunk'ı (Sahne/kanit-karti gibi ağır sahne bileşenleri entry
// bundle'a GİRMEZ — yalnız bu rota ziyaret edildiğinde indirilir).
const LotterySahnePage = lazy(() => import('./lottery/sahne'));
// G108 — herkese açık hukuki metin sayfası (iki rota, tek bileşen; metin türü
// rota prop'u): LotterySahnePage İLE AYNI gerekçeyle kendi lazy chunk'ı — metin
// gövdesi (metinler.ts) giriş paketine GİRMEZ. Rotalar aşağıda, tüm auth
// ağaçlarının dışında. Kaynak bekçisi tests/legal-lazy-guard.test.ts.
const HukukiMetinPage = lazy(() => import('./hukuki/metin'));
const NotFoundPage = lazy(() => import('./not-found'));
// G15 Görev 1 — son iki `YakindaPage` yer tutucusu (/reminders/rules,
// /branches) redirect'e döndü (aşağıda); bileşen dosyası (routes/yakinda.tsx)
// kullanıcı onayıyla G15 kapanışında silindi.
//
// Y4-9a (F3) — veli portalı (kabuk + Bugün + 11 alt sayfa) ve Mesajlar ekranı kalktı; eski adresleri
// aşağıdaki rota ağacında yönlendirme olarak yaşar (docs/route-redirects.md).
// Y4-6 (F1) — Öğretmen Odası dağıtıldı: Günlük Akış ve Galeri kendi sayfalarında.
const DailyFlowPage = lazy(() => import('./daily-flow'));
const GalleryPage = lazy(() => import('./gallery'));
// Dalga 2 (iletişim) Görev 11 — /calendar (sayfa H1'i hâlâ "Eğitim Takvimi")
// artık gerçek sayfaya bağlanır (aşağıda, YakindaPage'in YERİNE) —
// o tarihteki Mesaj Merkezi sayfasıyla AYNI kalıp. G15 Görev 1 — nav'daki etiket "Takvim"e
// KISALTILDI (nav-items.ts); sayfanın KENDİ H1'i (features/calendar/
// messages.ts) bu görevin kapsamı DIŞINDA, DEĞİŞMEDİ.
const CalendarPage = lazy(() => import('./calendar'));
// Dalga 3 (sağlık & kayıt) Görev 4 — /health (sayfa H1'i hâlâ "Sağlık & Özel
// Durum") artık gerçek sayfaya bağlanır (aşağıda, YakindaPage'in YERİNE) —
// CalendarPage İLE AYNI kalıp. G15 Görev 1 — nav'daki etiket "Sağlık"a
// KISALTILDI; sayfanın KENDİ H1'i bu görevin kapsamı DIŞINDA, DEĞİŞMEDİ.
const HealthPage = lazy(() => import('./health'));
// Dalga 3 (sağlık & kayıt) Görev 14 — /documents (sayfa H1'i hâlâ "Evrak
// Takibi") artık gerçek sayfaya bağlanır (aşağıda, YakindaPage'in YERİNE) —
// HealthPage İLE AYNI kalıp. G15 Görev 1 — nav'daki etiket "Evrak"a
// KISALTILDI; sayfanın KENDİ H1'i bu görevin kapsamı DIŞINDA, DEĞİŞMEDİ.
const DocumentsPage = lazy(() => import('./documents'));
// Dalga 4 (operasyon) Görev 3 — /staff YENİ bir rota (DocumentsPage'in
// aksine BURADA daha önce bir YakindaPage yer tutucusu YOKTU — nav eskiden
// doğrudan gerçek /settings/members ekranına gidiyordu; o ekran Y4-9c'de kalktı). G1'in staff_members
// tablosu + G2'nin save_staff_member/archive_staff_member RPC'leri
// TÜKETİLİR. G15 Görev 1 — nav'daki etiket
// "Personel"e KISALTILDI (eskiden "Personel & Vardiya").
const StaffPage = lazy(() => import('./staff'));
// G85-B — exceljs bu chunk'ta dinamik (şablon üretimi/ayrıştırma), ChildImportPage
// İLE AYNI ayrı lazy chunk gerekçesi (`const ChildImportPage` üstündeki G64 yorumu).
const StaffImportPage = lazy(() => import('./staff/import'));
// Dalga 4 (operasyon) Görev 5 — /leave (sayfa H1'i hâlâ "İzin Yönetimi")
// artık gerçek sayfaya bağlanır (aşağıda, YakindaPage'in YERİNE) — StaffPage
// İLE AYNI kalıp; İzin dikeyinin (G4 staff_leaves şeması + G5 ekranı) SON
// görevi. G15 Görev 1 — nav'daki etiket "İzinler"e KISALTILDI; sayfanın
// KENDİ H1'i bu görevin kapsamı DIŞINDA, DEĞİŞMEDİ.
const LeavePage = lazy(() => import('./leave'));
// Dalga 4 (operasyon) Görev 7 — /transport (sayfa H1'i hâlâ "Servis &
// Taşıma") artık gerçek sayfaya bağlanır (aşağıda, YakindaPage'in YERİNE) —
// LeavePage İLE AYNI kalıp; G6'nın service_routes şeması TÜKETİLİR. G15
// Görev 1 — nav'daki etiket "Servis"e KISALTILDI; sayfanın KENDİ H1'i bu
// görevin kapsamı DIŞINDA, DEĞİŞMEDİ.
const TransportPage = lazy(() => import('./transport'));
// Dalga 4 (operasyon) Görev 10 — /finance/analytics (sayfa H1'i hâlâ
// "Gelir-Gider Analizi") artık gerçek sayfaya bağlanır (aşağıda,
// YakindaPage'in YERİNE) — TransportPage İLE AYNI kalıp; G9'un expenses
// şeması TÜKETİLİR. Finans dikeyinin (G9 şema + G10 ekran) SON görevi;
// recharts YALNIZ bu rotanın chunk'ında (finans-grafikler.tsx). G15 Görev 1
// — nav'daki etiket "Gelir-Gider"e KISALTILDI; sayfanın KENDİ H1'i
// DEĞİŞMEDİ.
const FinanceAnalyticsPage = lazy(() => import('./finance/analytics'));
// Dalga 4 (operasyon) Görev 13 — /reminders/manual (sayfa H1'i hâlâ "Manuel
// Hatırlatma") artık gerçek sayfaya bağlanır (aşağıda, YakindaPage'in
// YERİNE) — FinanceAnalyticsPage İLE AYNI kalıp; G11'in communication_logs
// günlüğü TÜKETİLİR. G15 Görev 1 —
// nav'daki etiket "Hatırlatmalar"a KISALTILDI; `/reminders/rules` artık
// YakindaPage DEĞİL, `/reminders/manual`'a YÖNLENDİRİR (aşağıda,
// docs/route-redirects.md).
const RemindersManualPage = lazy(() => import('./reminders/manual'));
// G30 Faz 6 — /ozet/ogretmen + /ozet/veli (Rol Özet Raporları, yalnız
// yönetici, `summaries.view`). RemindersManualPage satırının HEMEN ARDI —
// bu iki rota AppShell çocuklarının SONUNDA (aşağıda; Ayarlar rotaları ve eski yol yönlendirmelerinin ardında) kaydedilir (K-E4:
// "yönetici menüsünün SONUNA" — nav-items.ts'teki AYNI sıralama kararı).
const OgretmenOzetiPage = lazy(() => import('./ozet/ogretmen'));
const VeliOzetiPage = lazy(() => import('./ozet/veli'));
// G66 Dalga C — /branches (Şube Dağıtımı sihirbazı) artık gerçek sayfaya
// BAĞLANDI, LeavePage/TransportPage İLE AYNI kalıp; yetki kapısı (`class.
// manage`) sayfanın KENDİSİNDE (routes/branches.tsx), Navigate yönlendirmesi
// KALKTI (aşağıda, eski "G15 Görev 1" yorumu güncellendi).
const BranchesPage = lazy(() => import('./branches'));
// G68-C2 — /guardians (Veliler ekranı) BranchesPage İLE AYNI kalıp: yetki
// kapısı (`child.create`) sayfanın KENDİSİNDE (routes/guardians.tsx).
const GuardiansPage = lazy(() => import('./guardians'));
// G96-D2 — /help (Yardım Merkezi). Eski `/assistant`in YERİNE: AppShell'in
// DOĞRUDAN çocuğu, öbür ekranlar gibi RequireOrg'un arkasında —
// bkz. aşağıdaki `/settings/hesabim` satırının hemen ardı.
const HelpPage = lazy(() => import('./help'));
// Y4-2 — /meeting-notes (Görüşme Notları): GuardiansPage İLE AYNI kalıp; yetki kapısı
// (`org.admin`) sayfanın KENDİSİNDE (routes/meeting-notes/index.tsx).
const MeetingNotesPage = lazy(() => import('./meeting-notes/index'));

/**
 * Kabuk düzeyi tembel öğeler (AppShell, Sahne ve kamu sayfaları):
 * fallback yükleme kapısını tetikler, tek tam sayfa kaplamayı kök rotadaki sağlayıcı çizer.
 */
function suspended(node: ReactNode) {
  return <Suspense fallback={<KapiYukleniyorTetik />}>{node}</Suspense>;
}

/**
 * İçerik düzeyi tembel öğeler (AppShell altındaki ekranlar): kabuk görünür kalır, yalnız
 * içerik alanı iskelet olur.
 */
function suspendedIcerik(node: ReactNode) {
  return <Suspense fallback={<IcerikIskeleti />}>{node}</Suspense>;
}

export const routes: RouteObject[] = [
  // Y7-7 (G1, G2) — kapı zinciri RequireAuth → RequireOrg → AppShell ve Sahne sayfasıdır. Kapılar
  // yönlendirmez: oturum ya da okul kaydı yoksa kendi tam sayfa ekranını çizer.
  {
    element: <RequireAuth />,
    children: [
          {
            element: <RequireOrg />,
            children: [
              {
                // G28 Adım 3 ön-adımı (K4-C) — AppShell tembel chunk;
                // guard sınırı (RequireAuth→RequireOrg)
                // AppShell'in DIŞINDA/ÖNCESİNDE kalır (yukarıdaki yorum).
                // Y5-5b (2026-12-08) — yönetim rol kapısı ve rol dışı hesapların durum ekranı kalktı: AppShell
                // RequireOrg'un doğrudan çocuğudur. Rota yolları ve sıraları DEĞİŞMEDİ; çocukların girintisi
                // fark küçük kalsın diye eski düzeyinde bırakıldı (Y7-7: giriş sonrası kapı katmanı da kalktı).
                element: suspended(<AppShell />),
                children: [
                      // Y4-9a (F3) — veli portalı kalktı: kökü ve altındaki her adres
                      // (bilinmeyen dahil) Genel Durum'a yönlenir (docs/route-redirects.md).
                      { path: '/portal/parent', element: <Navigate to="/" replace /> },
                      { path: '/portal/parent/*', element: <Navigate to="/" replace /> },
                      // Hesabım: Topbar'daki "Profilim" öğesinin hedefi.
                      { path: '/settings/hesabim', element: suspendedIcerik(<ProfileSettingsPage />) },
                      // G96-D2 — /help (Yardım Merkezi): ProfileSettingsPage İLE AYNI konum.
                      { path: '/help', element: suspendedIcerik(<HelpPage />) },
                      // G55 — eski /settings/profile AYNI dalda yönlendirir (guard davranışı değişmesin).
                      ...eskiRotaYonlendirmeleri('herkes').map(({ eski, yeni }) => ({
                        path: eski,
                        element: <EskiRotaYonlendirmesi hedef={yeni} />,
                      })),
                      { index: true, element: suspendedIcerik(<DashboardPage />) },
                      { path: '/children', element: suspendedIcerik(<ChildrenPage />) },
                      { path: '/fees', element: suspendedIcerik(<FeesPage />) },
                      { path: '/fees/plans', element: suspendedIcerik(<FeePlansPage />) },
                      // Y4-4 (F6) — Dekont Onayları kuyruğu kalktı; eski adres
                      // Aidatlar'a yönlendirilir (docs/route-redirects.md).
                      { path: '/fees/receipts', element: <Navigate to="/fees" replace /> },
                      // Görev 10 — YakindaPage yer tutucusu gerçek
                      // FinanceAnalyticsPage'e BAĞLANDI (4 stat kartı +
                      // AreaChart/BarChart [recharts] + gider ekle/sil,
                      // yalnız expense.manage).
                      { path: '/finance/analytics', element: suspendedIcerik(<FinanceAnalyticsPage />) },
                      // Görev 13 — YakindaPage yer tutucusu gerçek
                      // RemindersManualPage'e BAĞLANDI (gecikmiş liste +
                      // elle yazılan metin + kopyala/yazdır + Geçmiş tablosu
                      // [yalnız reminders.use]).
                      { path: '/reminders/manual', element: suspendedIcerik(<RemindersManualPage />) },
                      // G15 Görev 1 — Hatırlatmalar tek menüde birleştirildi
                      // (nav-items.ts artık "Otomatik Hatırlatma Kuralları"nı
                      // AYRI bir öğe olarak taşımıyor); eski rota /reminders/
                      // manual'a yönlendirilir (docs/route-redirects.md).
                      { path: '/reminders/rules', element: <Navigate to="/reminders/manual" replace /> },
                      // G16 — /settings index'i: sidebar tek "Ayarlar" öğesi
                      // buraya gelir, rota rol iznine göre ilk erişilebilir
                      // sekmeye <Navigate replace /> eder (docs/route-redirects.md).
                      { path: '/settings', element: suspendedIcerik(<SettingsIndexPage />) },
                      // Sayfa-içi role==='accounting' kontrolleri derinlemesine savunma olarak KALIR (Y5).
                      { path: '/children/import', element: suspendedIcerik(<ChildImportPage />) },
                      { path: '/children/new', element: suspendedIcerik(<ChildFormPage />) },
                      { path: '/children/:childId/edit', element: suspendedIcerik(<ChildFormPage />) },
                      { path: '/children/:childId', element: suspendedIcerik(<ChildDetailPage />) },
                      { path: '/classes', element: suspendedIcerik(<ClassesPage />) },
                      { path: '/classes/:classId', element: suspendedIcerik(<ClassDetailPage />) },
                      { path: '/attendance', element: suspendedIcerik(<AttendancePage />) },
                      { path: '/attendance/history', element: suspendedIcerik(<AttendanceHistoryPage />) },
                      // G24 Görev 5 — /attendance/history satırından SONRA (kart §3.3).
                      { path: '/attendance/alerts', element: suspendedIcerik(<AttendanceAlertsPage />) },
                      // Y4-3 — /attendance/alerts satırından SONRA.
                      { path: '/attendance/excuses', element: suspendedIcerik(<AttendanceExcusesPage />) },
                      { path: '/reports/new', element: suspendedIcerik(<ReportsNewPage />) },
                      // G87 Dalga B — /reports/analytics, ReportsNewPage'in YANINA (aynı guard ağacı).
                      { path: '/reports/analytics', element: suspendedIcerik(<ReportsAnalyticsPage />) },
                      { path: '/reports/:childId/:date', element: suspendedIcerik(<ReportViewPage />) },
                      { path: '/announcements', element: suspendedIcerik(<AnnouncementsPage />) },
                      { path: '/announcements/new', element: suspendedIcerik(<AnnouncementFormPage />) },
                      { path: '/lottery/applications', element: suspendedIcerik(<LotteryApplicationsPage />) },
                      // G45 Faz 3 Görev 8 — /lottery/applications'ın HEMEN
                      // ARDINDA, AYNI guard grubu: sayfa kapıları içeride
                      // BİREBİR AYNI (`lottery.manage` + `lottery` özelliği +
                      // dönem kilidi).
                      { path: '/lottery/applications/yeni', element: suspendedIcerik(<BasvuruSihirbaziPage />) },
                      {
                        path: '/lottery/applications/:applicationId/duzenle',
                        element: suspendedIcerik(<BasvuruSihirbaziPage />),
                      },
                      { path: '/lottery/draw', element: suspendedIcerik(<LotteryDrawPage />) },
                      { path: '/lottery/results', element: suspendedIcerik(<LotteryResultsPage />) },
                      // G96-D2 — eski /assistant ekranı (Görev 3, §11.1 #29)
                      // Yardım Merkezi'ne taşındı; eski adres /help'e
                      // yönlenir (geriye uyum — yer imleri/paylaşılmış
                      // bağlantılar bozulmasın).
                      { path: '/assistant', element: <Navigate to="/help" replace /> },
                      // Y4-6 (F2) — Öğretmen Odası sayfası kalktı; eski adres ve
                      // `?sekme=` değerleri yeni sayfalara yönlenir
                      // (docs/route-redirects.md).
                      { path: '/portal/teacher', element: <OgretmenOdasiYonlendirmesi /> },
                      { path: '/daily-flow', element: suspendedIcerik(<DailyFlowPage />) },
                      { path: '/gallery', element: suspendedIcerik(<GalleryPage />) },
                      // Görev 14 — YakindaPage yer tutucusu gerçek
                      // DocumentsPage'e BAĞLANDI (uyum özeti + evrak matrisi +
                      // tebligat modalı).
                      { path: '/documents', element: suspendedIcerik(<DocumentsPage />) },
                      // Aşama 16 Dalga 3 (sağlık & kayıt) Görev 4 — YakindaPage
                      // yer tutucusu gerçek HealthPage'e BAĞLANDI (4 istatistik
                      // kartı + şube özeti + arama/3-filtre + envanter tablosu +
                      // düzenle modalı + Yemekhane&Revir/Sağlık Kartı yazdırma).
                      { path: '/health', element: suspendedIcerik(<HealthPage />) },
                      // Görev 3 — nav'daki "Personel" (eskiden "Personel &
                      // Vardiya") etiketi artık BURAYA işaret eder
                      // (nav-items.ts).
                      { path: '/staff', element: suspendedIcerik(<StaffPage />) },
                      // G85-B — /staff/import (Excel'den personel toplu içe aktarma
                      // sihirbazı), /staff İLE AYNI guard dizisi.
                      { path: '/staff/import', element: suspendedIcerik(<StaffImportPage />) },
                      // Görev 5 — YakindaPage yer tutucusu gerçek LeavePage'e
                      // BAĞLANDI (rol-duyarlı talep formu + durum-filtreli
                      // liste + onay/red akışı [yalnız leave.manage]).
                      { path: '/leave', element: suspendedIcerik(<LeavePage />) },
                      // Görev 7 — YakindaPage yer tutucusu gerçek
                      // TransportPage'e BAĞLANDI (güzergah ekle/liste + aktif-
                      // pasif toggle + öğrenci ata/çıkar [yalnız transport.manage]).
                      { path: '/transport', element: suspendedIcerik(<TransportPage />) },
                      // Y4-9a (F3) — Mesaj Merkezi ekranı kalktı; eski adres
                      // karşılığı olan Görüşme Notları'na yönlenir
                      // (docs/route-redirects.md).
                      { path: '/messages', element: <Navigate to="/meeting-notes" replace /> },
                      // Görev 11 — YakindaPage yer tutucusu gerçek
                      // CalendarPage'e BAĞLANDI (5'li istatistik + arama/tip
                      // filtresi + etkinlik CRUD + MEB paneli + hatırlatıcı).
                      { path: '/calendar', element: suspendedIcerik(<CalendarPage />) },
                      // G66 Dalga C — "Şube Dağıtımı" sihirbazı (eski G15
                      // Görev 1 redirect'i KALKTI, docs/route-redirects.md).
                      { path: '/branches', element: suspendedIcerik(<BranchesPage />) },
                      // G68-C2 — "Veliler" ekranı (/guardians).
                      { path: '/guardians', element: suspendedIcerik(<GuardiansPage />) },
                      // Y4-2 — "Görüşme Notları" ekranı (/meeting-notes).
                      { path: '/meeting-notes', element: suspendedIcerik(<MeetingNotesPage />) },
                      // G55 — Ayarlar grup rotaları; tarihçe docs/route-redirects.md.
                      { path: '/settings/okul/bilgiler', element: suspendedIcerik(<OrganizationSettingsPage />) },
                      { path: '/settings/okul/kampusler', element: suspendedIcerik(<LocationsSettingsPage />) },
                      // Y4-9c (F1) — Hesaplar ve Davetler sayfası kalktı; iki eski adresi Ayarlar
                      // ana sayfasına yönlenir (docs/route-redirects.md). Sayfa sözleşmeden
                      // (ayar-rotalari.ts) çıktığı için bu iki satır elle yazılır.
                      { path: '/settings/okul/hesaplar', element: <Navigate to="/settings" replace /> },
                      { path: '/settings/members', element: <Navigate to="/settings" replace /> },
                      { path: '/settings/okul/egitim-yili', element: suspendedIcerik(<EgitimYiliSettingsPage />) },
                      // Y8-3 (G16) — Yedekleme; eski adresi yoktur.
                      { path: '/settings/okul/yedekleme', element: suspendedIcerik(<YedeklemeSettingsPage />) },
                      // Y8-5 (G16) — Güncelleme; eski adresi yoktur.
                      { path: '/settings/okul/guncelleme', element: suspendedIcerik(<GuncellemeSettingsPage />) },
                      { path: '/settings/kayit/evrak', element: suspendedIcerik(<EvrakSettingsPage />) },
                      { path: '/settings/kayit/kvkk', element: suspendedIcerik(<PrivacySettingsPage />) },
                      { path: '/settings/isleyis/gunluk-akis', element: suspendedIcerik(<BulletinSettingsPage />) },
                      {
                        path: '/settings/isleyis/devamsizlik',
                        element: suspendedIcerik(<AttendanceAlertsSettingsPage />),
                      },
                      // G55 D-2 — grup kökleri (hesabim hariç: kökü sayfanın kendisi) ilk erişilebilir sayfaya.
                      ...grupKokleri().map((grup) => ({
                        path: grupRotasi(grup),
                        element: <GrupYonlendirmesi grup={grup} />,
                      })),
                      // G55 KARAR-023 — eski personel yolları VERİDEN üretilir; elle satır YOK (spec R2 #1).
                      ...eskiRotaYonlendirmeleri('personel').map(({ eski, yeni }) => ({
                        path: eski,
                        element: <EskiRotaYonlendirmesi hedef={yeni} />,
                      })),
                      // G30 Faz 6 — /ozet/ogretmen + /ozet/veli (Rol Özet Raporları,
                      // `summaries.view`), AppShell çocuklarının SONUNA (Ayarlar rotaları ve eski yol yönlendirmelerinin ardına).
                      { path: '/ozet/ogretmen', element: suspendedIcerik(<OgretmenOzetiPage />) },
                      { path: '/ozet/veli', element: suspendedIcerik(<VeliOzetiPage />) },
                ],
              },
              // AppShell çocukları biter — AppShell nesnesi kapanır.
              // Y7-4 — kura töreni Sahne sayfası: oturum ve okul kapılarının İÇİNDE,
              // AppShell kabuğunun DIŞINDA (salonda yansıtılır; kendi kabuğunu taşır). Kura
              // ekranından ayrı pencerede açılır. Oturumsuz açılan eski kura adresi kalktı.
              { path: '/lottery/sahne/:lotteryId', element: suspended(<LotterySahnePage />) },
            ],
          },
          // RequireOrg çocukları biter (AppShell ve Sahne sayfası).
    ],
  },
  // RequireAuth çocukları biter.
  // /hukuki/aydinlatma + /hukuki/kosullar — G108 (spec §4.7, K-G108-4): HERKESE AÇIK
  // platform hukuki metin sayfaları, TÜM auth
  // ağaçlarının DIŞINDA (oturum kurulmadan da açılabilmeli). Tek tembel
  // bileşen, metin türü prop olarak gelir; kendi kabuğu (routes/hukuki/metin.tsx) —
  // AppShell YOK.
  { path: '/hukuki/aydinlatma', element: suspended(<HukukiMetinPage tur="platform_aydinlatma" />) },
  { path: '/hukuki/kosullar', element: suspended(<HukukiMetinPage tur="kullanim_kosullari" />) },
  // Wildcard-404 (Aşama 12 Görev 14a, final triyaj #1) — hukuki
  // metinler gibi ağaçların TAMAMEN DIŞINDA: bilinmeyen bir URL oturum
  // durumundan BAĞIMSIZ olarak AYNI Türkçe "sayfa bulunamadı" ekranını
  // görmeli (React Router'ın öntanımlı İngilizce ham hata ekranına düşmek
  // YERİNE). React Router v6 rota sıralaması statik/dinamik segmentleri
  // splat'tan (`*`) HER ZAMAN daha yüksek puanlar — bu satırın array'deki
  // konumu diğer rotaların eşleşmesini ETKİLEMEZ.
  { path: '*', element: suspended(<NotFoundPage />) },
];

// /dev/showcase YALNIZ geliştirmede, ağacın DIŞINDA top-level (kendi Toaster'ı).
if (import.meta.env.DEV) {
  routes.push({
    path: '/dev/showcase',
    lazy: async () => {
      const { default: Component } = await import('./dev/showcase');
      return { Component };
    },
  });
}

// G113 dalga 1 (T9) — kök rota: tüm rotalar bu pathless rotanın çocuğudur. Öğesi yükleme kapısı
// sağlayıcısıdır: kapı zinciri ve tembel parça fallback'leri sayaca yazar, tek tam sayfa kaplamayı
// burası çizer. Hata ekranı render ve tembel yükleme hatalarını yakalar (routes/kok-hata.tsx);
// böylece React Router'ın İngilizce ham hata sayfası hiçbir yerde görünmez. 404 davranışı
// değişmedi: bilinmeyen adres yukarıdaki joker rotaya düşer, hata ekranına değil.
export function createAppRouter() {
  return createBrowserRouter([
    {
      element: (
        <YuklemeKapisiProvider kaplama={<FullPageLoading />}>
          <Outlet />
        </YuklemeKapisiProvider>
      ),
      errorElement: <KokHataEkrani />,
      children: routes,
    },
  ]);
}
