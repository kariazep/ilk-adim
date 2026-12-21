import AnnouncementsPage from './index';

// routes/announcements/new.tsx — Aşama 16 Dalga 2 (İletişim) Görev 13: rota
// KORUNUR (derin bağlantılar/eski davranış kırılmaz), ama içerik artık
// routes/announcements/index.tsx'teki İlkadım sekmeli ekranın "Oluştur"
// sekmesi AÇIK halidir — sekme çubuğu + Pano/İncele/Toplu İletişim/Analitik
// hepsi AYNI bileşende, yalnız başlangıç sekmesi farklı (brief AYNEN: "sekme
// durumu ekran-içi state, URL değişmez"). Ayrı bir form bileşeni YOK — iki
// rota AYNI React ağacını render eder, tekrar/ıraksama riski taşımaz.
export default function AnnouncementFormPage() {
  return <AnnouncementsPage baslangicSekme="olustur" />;
}
