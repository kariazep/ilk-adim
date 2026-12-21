import { useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { Button } from '../ui/button';
import { UI_METIN } from '../ui/messages';
import { Skeleton } from '../ui/skeleton';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '../ui/dropdown-menu';
import { SidebarBadge } from './sidebar-badge';
import { LAYOUT_METIN } from './messages';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { fetchPendingCounts, notificationKeys } from '../../features/notifications/api';
import { zilSatirlari, zilToplami } from '../../features/notifications/satir-katalogu';

// Satır kataloğu (anahtar → etiket, hedef, tür) features/notifications/satir-katalogu.ts'tedir; tüketiciler
// oradan ithal eder (Y4-9a — buradaki yeniden dışa aktarımın tek tüketicisi olan veli rota bekçisi kalktı).

// components/layout/notification-bell.tsx — G30 Faz 2 Görev 2; G113 Dalga 1 · T10 (D17). Topbar'ın
// DOĞRUDAN parçası (AppShell chunk'ında, lazy DEĞİL — appshell-lazy-guard
// yalnız AppShell'in KENDİSİNİN router.tsx'ten lazy olmasını zorunlu kılar,
// bu bileşen zaten o chunk'ın İÇİNDE). Veri: get_pending_counts RPC'si
// (features/notifications/api.ts), 60sn poll. Kenar çubuğunun menü rozetleri AYNI sorguyu
// `useBekleyenSayaclar` (hooks/use-bekleyen-sayaclar.ts) ile paylaşır: `notificationKeys.pending`
// anahtarı, `enabled` koşulu ve yenileme aralığı birebir aynıdır, bu yüzden TanStack Query iki
// tüketici için TEK ağ isteği yapar; eski ayrı rozet sorgusu kalktı.
//
// D17: zil YALNIZ `tur === 'eylem'` satırlarını listeler ve sayar (zilSatirlari / zilToplami);
// süregelen sayaçlar (geciken fatura, eksik evrak, bayat rıza, öğretmende devamsızlık uyarısı) zilde
// çizilmez, pano kartında kalır. Tetiğin erişilebilir adı sayı varken sayıyı taşır
// ("Bildirimler, {n} bekleyen"), yokken yalın "Bildirimler"dir. Menü gövdesinin ÜÇ durumu ayrıdır:
// sorgu bekliyorsa iskelet, hiç veri yokken hatalıysa uyarı metni ile yeniden deneme menü öğesi,
// başarılı ve satır yoksa boş metin — yükleniyor ya da hata durumunda "Bekleyen bir bildirim yok"
// YAZILMAZ (kullanıcıyı yanıltırdı). Hata YALNIZ veri yokken gösterilir: önceki başarılı veri
// varsa (geçici bir ağ kesintisi, askı) liste ve rozet o veriyle kalır, hata metni çıkmaz.
// Yeniden deneme bir düğme değil bir menü öğesidir ve uyarı metninin KARDEŞİdir: Radix menüsünde
// klavye yalnız menü öğelerine gelir, uyarının içine konan düğmeye ulaşamazdı (WCAG 2.1.1).
// Dar panelde uzun etiket kırpılmaz, iki satıra sarar; panel ekran yüksekliğini aşarsa kayar.
export function NotificationBell() {
  const navigate = useNavigate();
  const { organization, refetch: uyelikleriYenile } = useOrganization();
  const { activeLocationId } = useLocations();
  const orgId = organization?.organizationId;
  // useLocations'ın `'all'` sentineli RPC'nin `null` = org-geneli
  // sözleşmesine çevrilir (features/notifications/api.ts başlık yorumu).
  const konumId = activeLocationId === 'all' ? null : activeLocationId;

  const query = useQuery({
    queryKey: notificationKeys.pending(orgId ?? 'yok', konumId),
    queryFn: () => fetchPendingCounts(orgId as string, konumId),
    enabled: Boolean(orgId),
    refetchInterval: 60_000,
  });

  // G43 P4 Görev 8 (KK9) — poll hata alınca (üyelik ya da okul durumu değişince
  // current_org_ids() get_pending_counts'u 'yetkisiz'e düşürür) TEK KAYNAK olan
  // üyelik sorgusu tazelenir: tek-okullu kullanıcıda memberships boşalır →
  // organization null → `enabled:false` (poll doğal durur) → RequireOrg "Okul kaydı
  // bulunamadı" ekranını çizer. Zil üyeliği KENDİ başına sorgulamaz (çifte kaynak
  // yok). Geçici ağ hatasında yalnız bir üyelik okuması eklenir; poll sürer.
  // `errorUpdatedAt` her hatalı poll'da değişir → her hatalı turda bir kez
  // tetiklenir. ⚠ Çok-okullu kullanıcıda üyelik boşalmaz, aktif okul kayar — P4
  // KAPSAMI DIŞI (devir kartı).
  const yenileRef = useRef(uyelikleriYenile);
  yenileRef.current = uyelikleriYenile;
  useEffect(() => {
    if (query.isError) yenileRef.current();
  }, [query.isError, query.errorUpdatedAt]);

  // D17 — yalnız eylem satırları (süregelenler zilsiz; zilSatirlari).
  const satirlar = useMemo(() => zilSatirlari(query.data ?? {}), [query.data]);

  const toplam = zilToplami(satirlar);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          size="md"
          aria-label={toplam > 0 ? LAYOUT_METIN.bildirim.zilAriaSayili(toplam) : LAYOUT_METIN.bildirim.zilAria}
          className="relative px-2"
        >
          <Bell aria-hidden className="size-5" />
          {toplam > 0 ? (
            <SidebarBadge sayi={toplam} className="absolute -right-0.5 -top-0.5 ml-0" />
          ) : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 max-h-diyalog-azami overflow-y-auto">
        <DropdownMenuLabel>{LAYOUT_METIN.bildirim.baslik}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {query.isPending ? (
          <div className="flex flex-col gap-2 px-3 py-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <span className="sr-only">{LAYOUT_METIN.bildirim.yukleniyor}</span>
          </div>
        ) : query.isError && !query.data ? (
          <>
            <p role="alert" className="px-3 py-2 text-body text-natural-text">
              {LAYOUT_METIN.bildirim.hata}
            </p>
            <DropdownMenuItem className="h-auto min-h-11 py-2" onSelect={() => void query.refetch()}>
              {UI_METIN.hata.tekrarDene}
            </DropdownMenuItem>
          </>
        ) : satirlar.length === 0 ? (
          <p className="px-3 py-2 text-caption text-natural-text-muted">{LAYOUT_METIN.bildirim.bos}</p>
        ) : (
          satirlar.map((satir) => (
            <DropdownMenuItem
              key={satir.anahtar}
              className="h-auto min-h-11 py-2"
              onSelect={() => navigate(satir.href)}
            >
              <span className="min-w-0 flex-1 line-clamp-2">{satir.etiket}</span>
              <span className="tabular-nums ml-3 shrink-0 text-caption font-semibold text-natural-text-muted">
                {satir.sayi}
              </span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
