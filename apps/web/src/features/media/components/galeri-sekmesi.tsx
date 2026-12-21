import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Images, Video as VideoIcon, ShieldCheck, Lock, Trash2, FolderDown } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { Button } from '../../../components/ui/button';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { useLocations } from '../../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari } from '../../locations/filter';
import { mediaKeys, fetchClassOptions, useMedyaListesi, sil, type MediaItemWithUrl } from '../api';
import { MEDIA_METIN, mapMediaError } from '../messages';
import { klasorSeciciVar, klasorSec, klasoreKaydet, type KlasorTanitici } from '../klasore-kaydet';
import { MedyaYuklemeKarti } from './medya-yukleme-karti';

// features/media/components/galeri-sekmesi.tsx — /gallery (Galeri) sayfasının
// gövdesi (routes/gallery/index.tsx). Öğretmen Odası'nın galeri sekmesiydi,
// Y4-6'da kendi sayfasına taşındı. attendance/index.tsx'in
// sınıf-seçimi kalıbı AYNEN ödünç alınır (tek sınıf → otomatik seçili, >1
// sınıf → Select; bkz. features/media/api.ts:fetchClassOptions).
//
// 4 durum (§10.3): yükleniyor (sınıf listesi iskeleti) / boş (sınıf yok) /
// hata (+ Tekrar dene) / içerik. Sil düğmesi her paylaşımda görünür.
export interface GaleriSekmesiProps {
  orgId: string;
}

export function GaleriSekmesi({ orgId }: GaleriSekmesiProps) {
  const { activeLocationId } = useLocations();
  const [classId, setClassId] = useState<string | null>(null);
  const { sinif } = MEDIA_METIN.galeri;

  const classesQuery = useQuery({
    queryKey: mediaKeys.classOptions(orgId, kampusAnahtari(activeLocationId)),
    queryFn: () => fetchClassOptions(orgId, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });
  const classes = useMemo(() => classesQuery.data ?? [], [classesQuery.data]);

  // Tek sınıf varsa otomatik seçili — attendance/index.tsx:AttendancePage
  // İLE AYNI brief kalıbı (birden fazla sınıfta kullanıcı Select'ten SEÇER).
  useEffect(() => {
    if (classId === null && classes.length === 1) {
      setClassId(classes[0].id);
    }
  }, [classes, classId]);

  if (classesQuery.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full max-w-xs" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (classesQuery.isError) {
    return (
      <EmptyState
        title={MEDIA_METIN.hata.baslik}
        description={MEDIA_METIN.hata.aciklama}
        action={<Button onClick={() => void classesQuery.refetch()}>{MEDIA_METIN.hata.tekrarDene}</Button>}
      />
    );
  }

  if (classes.length === 0) {
    return <EmptyState title={sinif.sinifYok.baslik} description={sinif.sinifYok.aciklama} />;
  }

  return (
    <div className="flex flex-col gap-4">
      {classes.length > 1 ? (
        <div className="flex max-w-xs flex-col gap-1.5">
          <Label htmlFor="galeri-sinif-sec">{sinif.secEtiket}</Label>
          <Select value={classId ?? ''} onValueChange={setClassId}>
            <SelectTrigger id="galeri-sinif-sec" aria-label={sinif.secEtiket}>
              <SelectValue placeholder={sinif.secEtiket} />
            </SelectTrigger>
            <SelectContent>
              {classes.map((sinifSecenegi) => (
                <SelectItem key={sinifSecenegi.id} value={sinifSecenegi.id}>
                  {sinifSecenegi.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : null}

      {classId ? <GaleriIcerik orgId={orgId} classId={classId} /> : null}
    </div>
  );
}

function GaleriIcerik({ orgId, classId }: { orgId: string; classId: string }) {
  const queryClient = useQueryClient();
  const { liste } = MEDIA_METIN.galeri;
  const [silHedefId, setSilHedefId] = useState<string | null>(null);

  const { items, isPending, isError, refetch } = useMedyaListesi(orgId, classId);

  const deleteMutation = useMutation({
    mutationFn: (id: string) => sil(orgId, id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mediaKeys.list(orgId, classId) });
      setSilHedefId(null);
    },
    onError: (error: unknown) => {
      toast.error(mapMediaError(error));
      setSilHedefId(null);
    },
  });

  // Y4-5b F7 — "Klasöre kaydet": sürerken ilerleme düğmenin adında görünür.
  const { klasoreKaydet: kaydetMetin } = MEDIA_METIN;
  const [kayit, setKayit] = useState<{ tamamlanan: number; toplam: number } | null>(null);

  async function klasoreKaydetBaslat() {
    let klasor: KlasorTanitici;
    try {
      klasor = await klasorSec();
    } catch (error) {
      // Kullanıcı pencereyi kapattı — ileti yok.
      if (error instanceof DOMException && error.name === 'AbortError') return;
      toast.error(mapMediaError(error));
      return;
    }
    const ogeler = items;
    setKayit({ tamamlanan: 0, toplam: ogeler.length });
    const sonuc = await klasoreKaydet(ogeler, klasor, (tamamlanan, toplam) => setKayit({ tamamlanan, toplam }));
    setKayit(null);
    const ileti = kaydetMetin.sonuc(sonuc.kaydedilen, sonuc.toplam);
    if (sonuc.kaydedilen === sonuc.toplam) toast.success(ileti);
    else toast.error(ileti);
  }

  return (
    <>
      <MedyaYuklemeKarti orgId={orgId} classId={classId} />

      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="font-display font-bold">{liste.baslik}</CardTitle>
          <div className="flex items-center gap-3">
            <span className="text-caption text-natural-text-muted">{items.length}</span>
            {klasorSeciciVar() ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={isPending || items.length === 0 || kayit !== null}
                onClick={() => void klasoreKaydetBaslat()}
              >
                <FolderDown size={14} aria-hidden />
                {kayit ? kaydetMetin.suruyor(kayit.tamamlanan, kayit.toplam) : kaydetMetin.dugme}
              </Button>
            ) : null}
          </div>
        </CardHeader>
        <CardContent>
          {isPending ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Skeleton className="aspect-video w-full" />
              <Skeleton className="aspect-video w-full" />
              <Skeleton className="aspect-video w-full" />
            </div>
          ) : isError ? (
            <EmptyState
              title={MEDIA_METIN.hata.baslik}
              description={MEDIA_METIN.hata.aciklama}
              action={<Button onClick={() => refetch()}>{MEDIA_METIN.hata.tekrarDene}</Button>}
            />
          ) : items.length === 0 ? (
            <EmptyState icon={<Images size={28} aria-hidden />} title={MEDIA_METIN.bos.baslik} />
          ) : (
            <ul className="grid grid-cols-1 gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3 list-none">
              {items.map((item) => (
                <GaleriKarti
                  key={item.id}
                  item={item}
                  onSil={() => setSilHedefId(item.id)}
                />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={silHedefId !== null}
        onOpenChange={(next) => {
          if (!next) setSilHedefId(null);
        }}
        title={liste.silOnay.baslik}
        description={liste.silOnay.aciklama}
        confirmLabel={liste.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (silHedefId) deleteMutation.mutate(silHedefId);
        }}
      />
    </>
  );
}

interface GaleriKartiProps {
  item: MediaItemWithUrl;
  onSil: () => void;
}

// Rozetler kategori/kimlik etiketidir (video türü/KVKK-maskeleme/tek-öğrenci
// hedef — bir İŞ AKIŞI DURUMU değil), bu yüzden Badge (semantic tone) YERİNE
// accent pill kullanılır (Global Kısıtlar AYNEN). Video rozeti görsel/video
// önizlemesinin ÜZERİNE bindiği (arbitrary fotoğraf pikselleri üstünde
// okunabilirlik gerekir) için yarı-saydam DOLU zemin + `text-natural-on-
// accent` (beyaz, iki temada AYNI — app.css yorumu); maskeli/özel rozetleri
// kartın NÖTR gövdesinde (natural-surface-raised zemin üstünde) göründüğünden
// açık `-bg` token varyantları yeterli kontrastı verir.
function GaleriKarti({ item, onSil }: GaleriKartiProps) {
  const { rozetler } = MEDIA_METIN;
  const { liste } = MEDIA_METIN.galeri;

  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-natural-border-subtle bg-natural-surface-raised">
      <div className="relative aspect-video bg-natural-cream">
        {item.url ? (
          item.contentType === 'video' ? (
            <video src={item.url} controls className="h-full w-full object-cover" />
          ) : (
            <img src={item.url} alt={item.title} className="h-full w-full object-cover" />
          )
        ) : (
          // sign-view bu id için URL üretemedi (EF'in "tek imza hatası tüm
          // isteği düşürmez" davranışı) — sonsuz iskelet YERİNE nötr bir
          // yer tutucu (Skeleton "hâlâ yükleniyor" izlenimi verirdi).
          <div className="flex h-full w-full items-center justify-center text-natural-text-muted">
            <Images size={24} aria-hidden />
          </div>
        )}
        {item.contentType === 'video' ? (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-accent-orange/85 px-2 py-0.5 text-caption font-semibold text-natural-on-accent">
            <VideoIcon size={10} aria-hidden /> {rozetler.video}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-3.5">
        <p className="truncate text-body font-semibold text-natural-text">{item.title}</p>
        {item.description ? (
          <p className="line-clamp-2 text-caption text-natural-text-secondary">{item.description}</p>
        ) : null}
        {item.targetChildId || item.kvkkMasked ? (
          <div className="flex flex-wrap items-center gap-1.5">
            {item.targetChildId ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-accent-purple-bg px-2 py-0.5 text-caption font-semibold text-accent-purple">
                <Lock size={10} aria-hidden /> {rozetler.ozel}
              </span>
            ) : null}
            {item.kvkkMasked ? (
              <span className="inline-flex items-center gap-1 rounded-md bg-natural-accent/10 px-2 py-0.5 text-caption font-semibold text-natural-accent">
                <ShieldCheck size={10} aria-hidden /> {rozetler.kvkkMaskeli}
              </span>
            ) : null}
          </div>
        ) : null}
        <div className="mt-auto flex justify-end pt-2">
          <Button type="button" variant="ghost" size="md" onClick={onSil} aria-label={`${liste.silButonu}: ${item.title}`}>
            <Trash2 size={14} aria-hidden />
            {liste.silButonu}
          </Button>
        </div>
      </div>
    </li>
  );
}
