import type { ReactNode } from 'react';
import { Outlet } from 'react-router';
import { Skeleton } from '../components/ui/skeleton';
import { EmptyState } from '../components/ui/empty-state';
import { Button } from '../components/ui/button';
import { useSession } from '../hooks/use-session';
import { useOrganization } from '../hooks/use-organization';
import { ROTA_METIN } from './route-messages';
import { useKapiYukleniyor } from '../components/layout/yukleme-kapisi';

// §10.3 yükleniyor durumu — spinner değil iskelet. G113 dalga 1 (T9): kapılar bu bileşeni
// kendileri DÖNDÜRMEZ; bekleyen kapı useKapiYukleniyor ile sayaca yazar ve null döner, bu
// iskeleti kök rotadaki yükleme kapısı sağlayıcısı TEK kez çizer (router.tsx createAppRouter).
// Böylece soğuk açılışta kapı zinciri boyunca tek bir tam sayfa iskelet görünür.
export function FullPageLoading() {
  return (
    <div
      role="status"
      aria-label={ROTA_METIN.yukleniyor}
      className="flex min-h-dvh items-center justify-center bg-natural-surface p-8"
    >
      <div className="flex w-full max-w-sm flex-col gap-3">
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
      </div>
    </div>
  );
}

// Y7-7 (G1) — oturum kurulamadıysa (anonim) kapı YÖNLENDİRMEZ: tam sayfa "Oturum açılamadı" ekranı
// çizilir. "Tekrar dene" kapı sayfasına (`/acilis.html`) giden bir bağlantıdır; kapı gerçek durumu
// bilir ve doğru ekrana götürür. Kendiliğinden yönlendirme yazılmaz (sonsuz döngü riski).
export function RequireAuth() {
  const { status } = useSession();
  // Bekleyen kapı iskelet DÖNDÜRMEZ: yükleme kapısına yazar, null döner (FullPageLoading yorumu).
  const yukleniyor = status === 'loading';
  useKapiYukleniyor(yukleniyor);
  if (yukleniyor) return null;
  if (status === 'anonymous') {
    const M = ROTA_METIN.oturumHatasi;
    return (
      <KapiEkrani
        baslik={M.baslik}
        aciklama={M.aciklama}
        eylem={
          <Button asChild>
            <a href="/acilis.html">{M.tekrarDene}</a>
          </Button>
        }
      />
    );
  }
  return <Outlet />;
}

// Org-korumalı ağacın kapısı: üyelik çözülene dek bekler. Üyelik sorgusu HATALIYKEN fail-closed
// hata ekranı çizilir (hata "üyelik yok" sayılmaz). Y7-7 (G2) — üyelik listesi boşsa okulsuz hesap
// sayfası yerine aynı kalıpta "Okul kaydı bulunamadı" ekranı çizilir; düğme üyeliği yeniden sorar.
export function RequireOrg() {
  const { status, memberships, refetch } = useOrganization();
  // `status==='loading'` penceresinde `memberships` her zaman [] görünür (query henüz
  // çözülmedi) — bu pencerede karar verilmez, kapı beklenir (G113 dalga 1 T9: bekleyen kapı
  // iskelet DÖNDÜRMEZ, yükleme kapısına yazar). G48 — 'error' ayrı dalda: hata "üyelik yok" sayılmaz.
  const yukleniyor = status === 'loading';
  useKapiYukleniyor(yukleniyor);
  if (yukleniyor) return null;
  if (status === 'error') {
    const M = ROTA_METIN.uyelikHatasi;
    return <KapiEkrani baslik={M.baslik} aciklama={M.aciklama} eylem={<Button onClick={refetch}>{M.tekrarDene}</Button>} />;
  }
  if (memberships.length === 0) {
    const M = ROTA_METIN.okulYok;
    return <KapiEkrani baslik={M.baslik} aciklama={M.aciklama} eylem={<Button onClick={refetch}>{M.tekrarDene}</Button>} />;
  }
  return <Outlet />;
}

// Kapıların üç tam sayfa ekranının (oturum açılamadı · üyelik hatası · okul kaydı yok) ortak kalıbı.
// Tam sayfa EmptyState; `titleAs="h1"` (tam sayfa erken dönüş, h1 paritesi). Ekran AppShell'in
// ÖNCESİNDE çizilir: menü ve üst çubuk yoktur.
function KapiEkrani({ baslik, aciklama, eylem }: { baslik: string; aciklama: string; eylem: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-natural-surface p-8">
      <EmptyState title={baslik} description={aciklama} titleAs="h1" action={eylem} />
    </div>
  );
}
