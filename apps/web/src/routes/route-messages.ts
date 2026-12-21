// apps/web/src/routes/route-messages.ts — router seviyesinde, herhangi bir
// feature'a bağlı OLMAYAN ekran metinleri (ör. bilinmeyen rota/wildcard-404).
// features/*/messages.ts kalıbının rota-seviyesi karşılığı — CLAUDE.md
// "ekran metinleri feature messages.ts'inde Türkçe" kuralının bu tür
// feature-bağımsız ekranlar için en yakın karşılığı (Aşama 12 Görev 14a,
// final triyaj #1: G11 incelemesinde canlı kanıtlandı — bilinmeyen bir URL
// React Router'ın İngilizce ham hata/404 ekranına düşüyordu).
//
// Aşama 16 Dalga 2 Görev 4 — eski `messages.ts` adından `route-messages.ts`ye
// TAŞINDI: aynı klasördeki Mesaj Merkezi ekran dizini ile modül çözümünde ad
// çakışması vardı (Node/Vite uzantılı dosyayı dizin/`index` çözümünden ÖNCE
// dener, dizin sessizce gölgeleniyordu). Bu dosyanın içeriği (ROTA_METIN)
// mesajlaşmayla İLGİSİZDİR (404 ekranı ve rota korumalarının metinleri).
// Y4-9a — Mesaj Merkezi rotası kalktı (`/messages` görüşme notlarına yönlenir);
// dosya adı korunur.
export const ROTA_METIN = {
  bulunamadi: {
    baslik: 'Sayfa bulunamadı',
    // G15 Görev 4 (03 rapor Bulgu #14) — personel yüzeylerinin baskın
    // hitabı "sen"; tek başına sizli kalmıştı.
    aciklama: 'Aradığın sayfa taşınmış, kaldırılmış ya da hiç var olmamış olabilir.',
    // Sözlük "Panele dönüş" (03 rapor §2) — ekran adı "Genel Durum",
    // buton yakinda.tsx'teki AYNI kalıba hizalanır.
    paneleDon: 'Genel Durum’a dön',
  },
  // G15 Görev 4 (03 rapor §3.1) — guards.tsx'teki FullPageLoading aria-label'ı
  // route-guard seviyesinde, feature'a bağlı değil; bu dosyanın kapsamına girer.
  yukleniyor: 'Yükleniyor',
  // G113 dalga 1 · T9 — kök hata ekranı (routes/kok-hata.tsx): bir ekran çizilirken hata fırlarsa ya da
  // tembel ekran parçası bir yenilemeden sonra da indirilemezse görünür. Hata nesnesinin metni
  // kullanıcıya gösterilmez. `anaSayfa` bulunamadi.paneleDon ile aynı yazımdır (tipografik kesme).
  kokHata: {
    baslik: 'Sayfa yüklenemedi',
    aciklama: 'Beklenmeyen bir sorun oluştu. Yeniden yüklemek genellikle çözer.',
    yenidenYukle: 'Yeniden yükle',
    anaSayfa: 'Genel Durum’a dön',
  },
  // G48 — RequireOrg: üyelik sorgusu HATA verdiğinde "okul yok" ile
  // KARIŞTIRILMAZ (eskiden hata da boş liste sayılıp okulsuz hesap sayfasına,
  // oradan "Okulunu Kur"a düşüyordu — mükerrer okul kapısı). Fail-closed.
  uyelikHatasi: {
    baslik: 'Okul bilgin yüklenemedi',
    // Düzeltme turu 1 (inceleme bulgusu) — metin "çıkış yapıp yeniden gir"
    // DEMEZ: bu ekran RequireOrg'un erken dönüşüdür, AppShell/Topbar'ın
    // ÖNCESİNDE render edilir — yapılamayan bir yönerge verilmez.
    aciklama: 'Bağlantıda bir sorun oldu, bu yüzden okul bilgin yüklenemedi.',
    tekrarDene: 'Tekrar dene',
  },
  // Y7-7 (G1, A1) — RequireAuth: oturum kurulamadıysa (anonim) tam sayfa ekran. "Tekrar dene" kapı
  // sayfasına giden bir bağlantıdır; kapı gerçek durumu bilir ve doğru ekrana götürür.
  oturumHatasi: {
    baslik: 'Oturum açılamadı',
    aciklama: 'Okul bilgilerine ulaşılamadı. Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
  // Y7-7 (G2, A1) — RequireOrg: üyelik listesi boşsa tam sayfa ekran; düğme üyeliği yeniden sorar.
  okulYok: {
    baslik: 'Okul kaydı bulunamadı',
    aciklama: 'Tekrar deneyin. Sorun sürerse uygulamayı kapatıp yeniden açın.',
    tekrarDene: 'Tekrar dene',
  },
};
