import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Images } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../../../components/ui/dialog';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import {
  bulletinKeys,
  fetchMissingPhotoConsents,
  useBultenFotograflari,
  yukleBultenFotografi,
  silBultenFotografi,
  indirBultenFotografi,
  BultenRizaHatasi,
  BULLETIN_PHOTO_ACCEPT_TYPES,
  type BulletinPhotoWithUrl,
} from '../api';
import { BULTEN_METIN, mapBulletinError, rizaEksikUyarisi, formatBultenTarihi } from '../messages';

// features/bulletins/components/bulten-foto-bolumu.tsx — G23 Faz 6 (kart
// §7.4/§3.8/§3.9). `ayar.bolumFotograflar === false` ise bu bileşen hiç
// MOUNT EDİLMEZ (gunluk-akis-sekmesi.tsx çağıran tarafta karar verir) — EF
// kapısına dokunulmaz, bu yalnız UI görünürlüğüdür.
export interface BultenFotoBolumuProps {
  orgId: string;
  classId: string;
  bulletinId: string | null;
  bulletinDate: string;
}

export function BultenFotoBolumu({ orgId, classId, bulletinId, bulletinDate }: BultenFotoBolumuProps) {
  const queryClient = useQueryClient();
  const [silHedef, setSilHedef] = useState<BulletinPhotoWithUrl | null>(null);
  const [lightboxOge, setLightboxOge] = useState<BulletinPhotoWithUrl | null>(null);

  const consentQuery = useQuery({
    queryKey: bulletinKeys.consentGaps(orgId, classId),
    queryFn: () => fetchMissingPhotoConsents(orgId, classId),
    enabled: Boolean(orgId) && Boolean(classId),
  });
  const eksikRizaSayisi = consentQuery.data?.length ?? 0;
  // §3.8 — sorgu hata/bekleme durumunda da fail-closed: rıza durumu
  // bilinmiyorken yükleme AÇILMAZ (isPending/isError'da da disabled kalır).
  const yuklemeKapali = consentQuery.isPending || consentQuery.isError || eksikRizaSayisi > 0;

  const { items, isPending, isError, refetch } = useBultenFotograflari(orgId, bulletinId ?? '');

  // İnceleme düzeltmesi (final tur, madde 2) — `finalize_bulletin_photo_row`/
  // `delete_bulletin_photo_row` DB'de `daily_bulletins.updated_at`'i de
  // günceller (karar b: foto eklemek/silmek de "güncellendi"dir). Yalnız
  // `bulletinKeys.photos`ı invalidate etmek bültenin KENDİ satırını (ve
  // `updated_at`ini) önbellekte ESKİ bırakırdı — öğretmen ekranındaki
  // "Güncellendi" rozeti (gunluk-akis-sekmesi.tsx:guncellendiMi) gecikirdi.
  // Bu yüzden her iki mutasyon da bülteni taşıyan `byDate`/`detail`
  // anahtarlarını da invalidate eder.
  function invalidateBulten() {
    void queryClient.invalidateQueries({ queryKey: bulletinKeys.byDate(orgId, classId, bulletinDate) });
    if (bulletinId) void queryClient.invalidateQueries({ queryKey: bulletinKeys.detail(orgId, bulletinId) });
  }

  const uploadMutation = useMutation({
    mutationFn: (dosya: File) => yukleBultenFotografi(orgId, bulletinId as string, dosya),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: bulletinKeys.photos(orgId, bulletinId as string) });
      invalidateBulten();
      toast.success(BULTEN_METIN.basari.fotoYuklendi);
    },
    onError: (error: unknown) => {
      // §3.8 — EF `riza_yok` döndürürse missing_child_ids SAYISI ile uyarı;
      // `missing_child_ids` içindeki id'ler ekranda GÖSTERİLMEZ (KVKK).
      if (error instanceof BultenRizaHatasi) {
        toast.error(rizaEksikUyarisi(error.missingChildIds.length));
      } else {
        toast.error(mapBulletinError(error));
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => silBultenFotografi(orgId, id),
    onSuccess: () => {
      setSilHedef(null);
      void queryClient.invalidateQueries({ queryKey: bulletinKeys.photos(orgId, bulletinId as string) });
      invalidateBulten();
      toast.success(BULTEN_METIN.basari.fotoSilindi);
    },
    onError: (error: unknown) => {
      setSilHedef(null);
      toast.error(mapBulletinError(error));
    },
  });

  async function indir(foto: BulletinPhotoWithUrl, sira: number) {
    const url = await indirBultenFotografi(orgId, foto, bulletinDate, sira);
    if (url) window.open(url, '_blank', 'noopener,noreferrer');
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Images size={16} aria-hidden />
          {BULTEN_METIN.foto.baslik}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!bulletinId ? (
          <p className="text-caption text-natural-text-muted">{BULTEN_METIN.form.fotoOnceKaydetBilgisi}</p>
        ) : (
          <>
            {eksikRizaSayisi > 0 ? (
              <div
                role="alert"
                // G28 Adım 4 Tur 2 · C5b — bg-semantic-danger/10 (AA-altı
                // 4.28) → -bg (4.52); kenarlık /30 KORUNDU.
                className="flex items-start gap-2.5 rounded-2xl border border-semantic-danger/30 bg-semantic-danger-bg p-3.5"
              >
                <span className="shrink-0 text-semantic-danger">
                  <AlertTriangle size={13} aria-hidden />
                </span>
                <p className="text-caption font-semibold text-semantic-danger">{rizaEksikUyarisi(eksikRizaSayisi)}</p>
              </div>
            ) : null}

            <div>
              <FileTrigger
                variant="secondary"
                accept={BULLETIN_PHOTO_ACCEPT_TYPES.join(',')}
                disabled={yuklemeKapali || uploadMutation.isPending}
                loading={uploadMutation.isPending}
                onFileSelect={(dosya) => uploadMutation.mutate(dosya)}
              >
                {BULTEN_METIN.foto.yukleButonu}
              </FileTrigger>
            </div>

            {isPending ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="bulten-foto-iskelet">
                <Skeleton className="aspect-square w-full rounded-xl" />
                <Skeleton className="aspect-square w-full rounded-xl" />
              </div>
            ) : isError ? (
              <EmptyState
                title={BULTEN_METIN.hata.baslik}
                description={BULTEN_METIN.hata.aciklama}
                action={<Button onClick={() => refetch()}>{BULTEN_METIN.hata.tekrarDene}</Button>}
              />
            ) : items.length === 0 ? (
              <EmptyState
                icon={<Images size={24} aria-hidden />}
                title={BULTEN_METIN.bos.foto.baslik}
                description={BULTEN_METIN.bos.foto.aciklama}
              />
            ) : (
              <ul className="grid grid-cols-2 gap-3 p-0 sm:grid-cols-4 list-none">
                {items.map((foto, index) => (
                  <li key={foto.id} className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => setLightboxOge(foto)}
                      aria-label={BULTEN_METIN.veli.fotoGoruntuleAria(BULTEN_METIN.foto.baslik)}
                      className="relative aspect-square w-full overflow-hidden rounded-xl border border-natural-border-subtle bg-natural-cream focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-natural-accent"
                    >
                      {foto.url ? (
                        <img src={foto.url} alt="" className="h-full w-full object-cover" loading="lazy" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-natural-text-muted">
                          <Images size={18} aria-hidden />
                        </div>
                      )}
                    </button>
                    <div className="flex items-center justify-between gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => void indir(foto, index + 1)}
                        disabled={!foto.url}
                      >
                        {BULTEN_METIN.foto.indirButonu}
                      </Button>
                      <Button type="button" variant="ghost" size="sm" onClick={() => setSilHedef(foto)}>
                        {BULTEN_METIN.foto.silButonu}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </CardContent>

      <ConfirmDialog
        open={silHedef !== null}
        onOpenChange={(open) => {
          if (!open) setSilHedef(null);
        }}
        title={BULTEN_METIN.foto.silOnayBaslik}
        description={BULTEN_METIN.foto.silOnayAciklama}
        confirmLabel={BULTEN_METIN.foto.silOnayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (silHedef) deleteMutation.mutate(silHedef.id);
        }}
      />

      <Dialog open={lightboxOge !== null} onOpenChange={(next) => !next && setLightboxOge(null)}>
        <DialogContent className="max-w-2xl">
          {lightboxOge ? (
            <>
              <DialogHeader>
                <DialogTitle>{BULTEN_METIN.foto.baslik}</DialogTitle>
                <DialogDescription>{formatBultenTarihi(bulletinDate)}</DialogDescription>
              </DialogHeader>
              <div className="mt-4 flex items-center justify-center overflow-hidden rounded-2xl bg-natural-cream">
                {lightboxOge.url ? (
                  <img src={lightboxOge.url} alt="" className="max-h-lightbox w-full rounded-xl object-contain" />
                ) : (
                  <div className="flex h-40 w-full items-center justify-center text-natural-text-muted">
                    <Images size={28} aria-hidden />
                  </div>
                )}
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </Card>
  );
}
