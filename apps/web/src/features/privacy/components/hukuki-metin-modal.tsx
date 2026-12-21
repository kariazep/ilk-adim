import { useQuery } from '@tanstack/react-query';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
} from '../../../components/ui/dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { useOrganization } from '../../../hooks/use-organization';
import { organizationKeys, fetchOrganization } from '../../settings/api';
import { privacyKeys, fetchLegalTexts, aktifLegalText, type ConsentType } from '../api';
import { PRIVACY_METIN, formatIstanbul } from '../messages';

// features/privacy/components/hukuki-metin-modal.tsx — G26 Bölüm 4 Görev 5:
// aktif hukuki metnin (KVKK aydınlatma/fotoğraf/sağlık verisi) ORTAK,
// salt-okunur gösterimi. G08 #2'nin "checkbox'lar metne bağlantısız" bulgusunun
// gösterim ayağı — DÖRT çağıran vardır:
// features/children/components/child-form.tsx + health-card.tsx
// (KAYIT anında), features/lottery/components/sihirbaz-adimlari.tsx
// (G45 Faz 3 — eski application-form-dialog.tsx SİLİNDİ) ve
// features/privacy/components/hukuki-metin-duzenleyici.tsx (owner düzenleyici).
//
// ⚠ HER DÖRT ÇAĞIRAN DA BU BİLEŞENİ `lazy(() => import(...))` + `Suspense` ile
// yükler (kart §3.4 ZORUNLULUĞU — router.tsx'in rota-bazlı lazy kalıbı AYNEN,
// bkz. call-site'lardaki yorum) — giriş chunk'ına STATİK import YASAK.
//
// Yetkisiz dalı YOK: bu modal yalnız org üyesine (kurucu ve yönetici; öbür
// üç hesap türü Y5'te kalktı) render edilen ekranlardan açılır; `legal_texts_select`
// RLS policy'si zaten org-kapsamlıdır (20260819100000_g26_riza_sema.sql:109-110) — RPC/route
// seviyesinde AYRI bir yetki kapısı gerekmez, tekrar kontrol etmek yanıltıcı
// bir "ikinci kapı" izlenimi verirdi.
//
// İçerik `whitespace-pre-wrap` (Tailwind, sablon-duzenleyici.tsx'in şablon
// önizleme bloğuyla AYNI MEVCUT sınıf) ile düz metin gösterilir — yeni bir
// markdown kütüphanesi/tipografi sınıfı EKLENMEDİ (kart §3.4 yasağı).
export interface HukukiMetinModalProps {
  consentType: ConsentType;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function HukukiMetinModal({ consentType, open, onOpenChange }: HukukiMetinModalProps) {
  const { organization } = useOrganization();
  const orgId = organization?.organizationId;
  const M = PRIVACY_METIN.hukukiMetin.modal;

  const query = useQuery({
    queryKey: privacyKeys.legalTexts(orgId ?? 'yok'),
    queryFn: () => fetchLegalTexts(orgId as string),
    enabled: open && Boolean(orgId),
  });

  // U2 (G31) — m.4/1-a "veri sorumlusunun kimliği (+ iletişim)" unsuru: metnin
  // KENDİSİ jenerik kalır (K8), kimlik/iletişim BURADA, canlı organizations
  // verisinden ayrı bir sorguyla gösterilir. `fetchOrganization` ZATEN
  // features/settings/api.ts'te tanımlı (routes/settings/okul/bilgiler.tsx'in
  // kullandığı AYNI fonksiyon) — yeni bir RPC/sorgu İCAT EDİLMEDİ.
  const orgQuery = useQuery({
    queryKey: organizationKeys.detail(orgId ?? 'yok'),
    queryFn: () => fetchOrganization(orgId as string),
    enabled: open && Boolean(orgId),
  });

  const aktif = query.data ? aktifLegalText(query.data, consentType) : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{PRIVACY_METIN.turler[consentType]}</DialogTitle>
          {/* G26 Bölüm 4 Görev 7 (M10, kozmetik) — yükleme anında başlık
              altında bir Skeleton satırı: aktif sürüm bilgisi gelene kadar
              boşluk sıçramasını azaltır (DialogDescription öncesi hiçbir
              şey yoktu). */}
          {query.isPending ? (
            <Skeleton className="h-4 w-40" />
          ) : aktif ? (
            <DialogDescription>{M.surumBilgisi(aktif.surum, formatIstanbul(aktif.yayinlandiAt))}</DialogDescription>
          ) : null}
        </DialogHeader>

        {/* G113 T3 (Dialog v2) — veri sorumlusu bloğu ve metin TEK kaydırma
            kabında: metin uzadığında başlık yerinde kalır, metin <p>sinin kendi
            yükseklik sınırı / kaydırması yoktur. */}
        <DialogBody className="flex flex-col gap-4">
          {/* Veri sorumlusu kimliği + iletişim — metin gövdesinden ÖNCE, ayrı
              bir blokta. `orgQuery` yüklenene kadar sessizce hiçbir şey
              göstermez (Skeleton'a gerek yok — org adı zaten üst menüden/
              oturumdan bilinir durumda gelir, yalnız telefon/adres bu ekstra
              sorguyu bekler). */}
          {orgQuery.data ? (
            <div className="flex flex-col gap-0.5 rounded-lg border border-natural-border bg-natural-surface p-3 text-caption">
              <p className="font-semibold text-natural-text">{M.veriSorumlusuBaslik}</p>
              <p className="text-natural-text">{orgQuery.data.name}</p>
              {orgQuery.data.phone || orgQuery.data.address ? (
                <p className="text-natural-text-secondary">
                  {[orgQuery.data.phone, orgQuery.data.address].filter(Boolean).join(' · ')}
                </p>
              ) : (
                <p className="text-natural-text-muted">{M.veriSorumlusuIletisimYok}</p>
              )}
            </div>
          ) : null}

          {query.isPending ? (
            <div className="flex flex-col gap-2">
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ) : query.isError ? (
            <EmptyState title={PRIVACY_METIN.hata.baslik} description={PRIVACY_METIN.hata.aciklama} />
          ) : !aktif ? (
            <EmptyState title={M.bosBaslik} description={M.bosAciklama} />
          ) : (
            <p className="whitespace-pre-wrap text-body text-natural-text">{aktif.icerik}</p>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export default HukukiMetinModal;
