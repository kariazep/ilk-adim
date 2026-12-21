import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { DatePicker } from '../../../components/ui/date-picker';
import { Badge } from '../../../components/ui/badge';
import { Skeleton } from '../../../components/ui/skeleton';
import { EmptyState } from '../../../components/ui/empty-state';
import { Button } from '../../../components/ui/button';
import {
  bulletinKeys,
  fetchBultenSiniflari,
  fetchBulletinSettings,
  fetchBulletinByDate,
  fetchBultenSinifCocuklari,
  fetchBulletinChildNotes,
  guncellendiMi,
  bugunTarihIstanbul,
  type BultenSinifRow,
  type BulletinSettingsRow,
} from '../api';
import { BultenFormu } from './bulten-formu';
import { BultenFotoBolumu } from './bulten-foto-bolumu';
import { BultenCikti } from './bulten-cikti';
import { BULTEN_METIN, BULTEN_DURUM_METIN, BULTEN_DURUM_TONE, GUNCELLENDI_TONE, GUNCELLENDI_METIN } from '../messages';

// features/bulletins/components/gunluk-akis-sekmesi.tsx — G23 Faz 6 (kart
// §7.4). Günlük Akış ekranının kabuğu — sayfası `routes/daily-flow/index.tsx` (Y4-6).
// Sınıf listesi tek sorgudur: `fetchBultenSiniflari` (api.ts) okulun TÜM
// sınıflarını döndürür.
export interface GunlukAkisSekmesiProps {
  orgId: string;
}

export function GunlukAkisSekmesi({ orgId }: GunlukAkisSekmesiProps) {
  const siniflarQuery = useQuery({
    queryKey: bulletinKeys.classes(orgId),
    queryFn: () => fetchBultenSiniflari(orgId),
    enabled: Boolean(orgId),
  });
  const ayarQuery = useQuery({
    queryKey: bulletinKeys.settings(orgId),
    queryFn: () => fetchBulletinSettings(orgId),
    enabled: Boolean(orgId),
  });

  if (siniflarQuery.isPending || ayarQuery.isPending) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-11 w-full max-w-sm" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (siniflarQuery.isError || ayarQuery.isError) {
    return (
      <EmptyState
        title={BULTEN_METIN.hata.baslik}
        description={BULTEN_METIN.hata.aciklama}
        action={
          <Button
            onClick={() => {
              void siniflarQuery.refetch();
              void ayarQuery.refetch();
            }}
          >
            {BULTEN_METIN.hata.tekrarDene}
          </Button>
        }
      />
    );
  }

  const siniflar = siniflarQuery.data ?? [];
  if (siniflar.length === 0) {
    return <EmptyState title={BULTEN_METIN.bos.sinif.baslik} description={BULTEN_METIN.bos.sinif.aciklama} />;
  }

  return <GunlukAkisIcerik orgId={orgId} siniflar={siniflar} ayar={ayarQuery.data} />;
}

interface GunlukAkisIcerikProps {
  orgId: string;
  siniflar: BultenSinifRow[];
  ayar: BulletinSettingsRow;
}

function GunlukAkisIcerik({ orgId, siniflar, ayar }: GunlukAkisIcerikProps) {
  const [classId, setClassId] = useState(siniflar[0]?.id ?? '');
  const [tarih, setTarih] = useState(() => bugunTarihIstanbul());

  // Sınıf listesi değişirse (ör. RLS'in verdiği küme değişti) seçili sınıf
  // artık listede yoksa ilk sınıfa düş — gelisim-sekmesi.tsx'teki roster `useEffect`i (`setSelectedChildId(roster[0]?.childId ?? '')`) kalıbı.
  useEffect(() => {
    if (!classId || !siniflar.some((s) => s.id === classId)) {
      setClassId(siniflar[0]?.id ?? '');
    }
    // `classId` eklenmesi güvenli: tek diğer yazıcı Select'in onValueChange'i
    // (yalnız `siniflar` içindeki geçerli bir id'yi seçtirir) — bu durumda
    // koşul zaten false olur, düzeltme tekrar TETİKLENMEZ.
  }, [siniflar, classId]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-48 flex-col gap-1.5">
          <Label htmlFor="bulten-sinif-sec">{BULTEN_METIN.form.sinifEtiketi}</Label>
          {/* Tek sınıflı okulda da RENDER EDİLİR — sınıf adı görünür kalsın. */}
          <Select value={classId} onValueChange={setClassId}>
            <SelectTrigger id="bulten-sinif-sec" aria-label={BULTEN_METIN.form.sinifEtiketi}>
              <SelectValue placeholder={BULTEN_METIN.form.sinifSeciciYerTutucu} />
            </SelectTrigger>
            <SelectContent>
              {siniflar.map((sinif) => (
                <SelectItem key={sinif.id} value={sinif.id}>
                  {sinif.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="bulten-tarih-sec">{BULTEN_METIN.form.tarihEtiketi}</Label>
          <DatePicker
            id="bulten-tarih-sec"
            aria-label={BULTEN_METIN.form.tarihSeciciAria}
            value={tarihToDate(tarih)}
            onChange={(date) => date && setTarih(dateToTarih(date))}
          />
        </div>
      </div>

      {classId ? (
        <GunlukAkisSeciliGun
          key={`${classId}:${tarih}`}
          orgId={orgId}
          classId={classId}
          sinifAdi={siniflar.find((s) => s.id === classId)?.name ?? ''}
          tarih={tarih}
          ayar={ayar}
        />
      ) : null}
    </div>
  );
}

function tarihToDate(iso: string): Date | undefined {
  if (!iso) return undefined;
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return undefined;
  return new Date(y, m - 1, d);
}

function dateToTarih(date: Date): string {
  const yyyy = String(date.getFullYear()).padStart(4, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

interface GunlukAkisSeciliGunProps {
  orgId: string;
  classId: string;
  sinifAdi: string;
  tarih: string;
  ayar: BulletinSettingsRow;
}

function GunlukAkisSeciliGun({ orgId, classId, sinifAdi, tarih, ayar }: GunlukAkisSeciliGunProps) {
  const bultenQuery = useQuery({
    queryKey: bulletinKeys.byDate(orgId, classId, tarih),
    queryFn: () => fetchBulletinByDate(orgId, classId, tarih),
    enabled: Boolean(orgId) && Boolean(classId),
  });
  const cocuklarQuery = useQuery({
    queryKey: bulletinKeys.classChildren(orgId, classId),
    queryFn: () => fetchBultenSinifCocuklari(orgId, classId),
    enabled: Boolean(orgId) && Boolean(classId),
  });

  // `aktifBultenId` — kaydet/yayımla BAŞARILI olur olmaz (BultenFormu'nun
  // kendi invalidate'inden BAĞIMSIZ) HEMEN güncellenir; foto bölümü
  // `bulletin_id`ye refetch'i BEKLEMEDEN erişebilsin diye (gelisim-sekmesi.tsx
  // "editingId HEMEN set" kalıbının AYNI gerekçesi). Sınıf/tarih her
  // değiştiğinde bu bileşen `key` ile REMOUNT olduğundan yerel state
  // sıfırdan `bultenQuery.data?.id`e döner (ayrı bir reset effect'i GEREKMEZ).
  // İnceleme düzeltmesi (I-2) — `BultenFormu`ya da AYNI id `aktifBultenId`
  // prop'uyla geri beslenir (`bulten?.id ?? aktifBultenId`): aksi halde
  // formun kendi `id` alanı `bulten` prop'unun (ağ turu gerektiren) refetch'i
  // tamamlanana kadar `undefined` kalır — bu pencerede ikinci bir Kaydet/
  // Hazır Olarak Kaydet tıklaması İKİNCİ bir INSERT'e (`mukerrer_bulten`) düşerdi.
  const [aktifBultenId, setAktifBultenId] = useState<string | null>(bultenQuery.data?.id ?? null);
  useEffect(() => {
    if (bultenQuery.data) setAktifBultenId(bultenQuery.data.id);
  }, [bultenQuery.data]);

  const childNotesQuery = useQuery({
    queryKey: bulletinKeys.childNotes(orgId, aktifBultenId ?? ''),
    queryFn: () => fetchBulletinChildNotes(orgId, aktifBultenId as string),
    enabled: Boolean(aktifBultenId),
  });

  const bulten = bultenQuery.data ?? null;

  if (bultenQuery.isPending || cocuklarQuery.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  if (bultenQuery.isError || cocuklarQuery.isError) {
    return (
      <EmptyState
        title={BULTEN_METIN.hata.baslik}
        description={BULTEN_METIN.hata.aciklama}
        action={
          <Button
            onClick={() => {
              void bultenQuery.refetch();
              void cocuklarQuery.refetch();
            }}
          >
            {BULTEN_METIN.hata.tekrarDene}
          </Button>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {bulten ? (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={BULTEN_DURUM_TONE[bulten.status]}>{BULTEN_DURUM_METIN[bulten.status]}</Badge>
            {guncellendiMi(bulten) ? <Badge tone={GUNCELLENDI_TONE}>{GUNCELLENDI_METIN}</Badge> : null}
          </div>
          {/* Y4-5b (F3) — çıktı yalnız KAYITLI bülten varken; özel notlar ve fotoğraflar verilmez. */}
          <BultenCikti bulten={bulten} sinifAdi={sinifAdi} ayar={ayar} />
        </div>
      ) : null}

      <BultenFormu
        orgId={orgId}
        classId={classId}
        bulletinDate={tarih}
        bulten={bulten}
        aktifBultenId={aktifBultenId}
        ayar={ayar}
        cocuklar={cocuklarQuery.data ?? []}
        childNotes={childNotesQuery.data ?? []}
        onKaydedildi={setAktifBultenId}
        onSilindi={() => setAktifBultenId(null)}
      />

      {ayar.bolumFotograflar ? (
        <BultenFotoBolumu orgId={orgId} classId={classId} bulletinId={aktifBultenId} bulletinDate={tarih} />
      ) : null}
    </div>
  );
}
