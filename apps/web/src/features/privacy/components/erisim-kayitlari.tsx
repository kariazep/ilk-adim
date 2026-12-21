import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { AuditAction } from '@shared/audit-actions';
import { Button } from '../../../components/ui/button';
import { VeriTablosu, VeriKarti } from '../../../components/ui/veri-tablosu';
import { EmptyState } from '../../../components/ui/empty-state';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Skeleton } from '../../../components/ui/skeleton';
import { toast } from '../../../components/ui/toast';
import { privacyKeys, fetchAuditEntries, type AuditEntryRow } from '../api';
import { AUDIT_ISLEM_ETIKETLERI, kayitTuruEtiketi } from '../audit-etiketleri';
import { PRIVACY_METIN, formatIstanbul, mapPrivacyError } from '../messages';

// features/privacy/components/erisim-kayitlari.tsx — G26 Bölüm 7 Görev 3:
// /settings/kayit/kvkk sayfasının "İşlem ve Erişim Kayıtları" kartı. `routes/settings/
// kayit/kvkk.tsx`'ten DOĞRUDAN import edilir (React.lazy GEREKMEZ — sayfa zaten
// lazy, router.tsx kalıbı). Yalnız `get_audit_entries` DEFINER RPC'sinden
// beslenir; `audit_log`'a doğrudan PostgREST select YOK (kart §6.13).
//
// "İşlem türü" seçeneklerinin kaynağı `AUDIT_ISLEM_ETIKETLERI` (audit-
// etiketleri.ts) — `AUDIT_ACTIONS` dizisinin KENDİSİ hiçbir zaman ürün
// bileşenine import EDİLMEZ (kart §8 yasağı); `Object.keys` zaten gerekli
// olan etiket sözlüğünden türetilir, ikinci bir bağımlılık AÇMAZ.
//
// Sayfalama — "birikimli liste" (kart §4.2 izin verilen iki yoldan biri):
// ilk sayfa `useQuery` (filtre değişince otomatik yeniden çeker), "Daha eski
// kayıtlar" sonraki sayfaları react-query ÖNBELLEĞİNİN DIŞINDA, doğrudan
// `fetchAuditEntries` çağrısıyla `ekSatirlar` state'ine EKLER — `privacyKeys.
// auditEntries` anahtarı yalnız filtreyi taşır, imleci DEĞİL (api.ts başlık
// yorumu).
const TUMU_ISLEM = '__tumu__';

const ISLEM_SECENEKLERI: AuditAction[] = (Object.keys(AUDIT_ISLEM_ETIKETLERI) as AuditAction[]).sort((a, b) =>
  AUDIT_ISLEM_ETIKETLERI[a].localeCompare(AUDIT_ISLEM_ETIKETLERI[b], 'tr'),
);

export interface ErisimKayitlariProps {
  orgId: string;
}

export function ErisimKayitlari({ orgId }: ErisimKayitlariProps) {
  const [baslangic, setBaslangic] = useState('');
  const [bitis, setBitis] = useState('');
  const [islem, setIslem] = useState(TUMU_ISLEM);

  // "Daha eski kayıtlar" ile biriken ek sayfalar — filtre değiştiğinde
  // sıfırlanır (aşağıdaki useEffect).
  const [ekSatirlar, setEkSatirlar] = useState<AuditEntryRow[]>([]);
  const [ekDahaVar, setEkDahaVar] = useState<boolean | null>(null);
  const [dahaEskiYukleniyor, setDahaEskiYukleniyor] = useState(false);

  const filtreAnahtari = `${baslangic}|${bitis}|${islem}`;
  const islemDegeri = islem === TUMU_ISLEM ? null : islem;

  const query = useQuery({
    queryKey: privacyKeys.auditEntries(orgId, filtreAnahtari),
    queryFn: () =>
      fetchAuditEntries({
        organizationId: orgId,
        baslangic: baslangic || null,
        bitis: bitis || null,
        islem: islemDegeri,
        imlec: null,
      }),
  });

  useEffect(() => {
    setEkSatirlar([]);
    setEkDahaVar(null);
  }, [filtreAnahtari]);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <EmptyState
        title={PRIVACY_METIN.erisimKayitlari.hata.baslik}
        description={PRIVACY_METIN.erisimKayitlari.hata.aciklama}
        action={<Button onClick={() => void query.refetch()}>{PRIVACY_METIN.erisimKayitlari.hata.tekrarDene}</Button>}
      />
    );
  }

  const satirlar = [...(query.data?.rows ?? []), ...ekSatirlar];
  const dahaVar = ekDahaVar ?? query.data?.dahaVar ?? false;

  async function dahaEskiYukle() {
    const sonSatir = satirlar[satirlar.length - 1];
    if (!sonSatir) return;
    setDahaEskiYukleniyor(true);
    try {
      const sayfa = await fetchAuditEntries({
        organizationId: orgId,
        baslangic: baslangic || null,
        bitis: bitis || null,
        islem: islemDegeri,
        imlec: sonSatir.id,
      });
      setEkSatirlar((prev) => [...prev, ...sayfa.rows]);
      setEkDahaVar(sayfa.dahaVar);
    } catch (error: unknown) {
      // Görev 3 inceleme devri (§0.5 İLK İŞ) — ilk sayfanın hata durumu
      // (`query.isError`) vardı, "Daha eski kayıtlar" yolununki YOKTU: catch
      // taşımıyordu, hata unhandled promise rejection olarak kayboluyor,
      // spinner duruyor ama kullanıcıya HİÇBİR geri bildirim gitmiyordu.
      // Repo kalıbı (G18'de aynı sınıf eksik-catch toplu düzeltilmişti).
      toast.error(mapPrivacyError(error));
    } finally {
      setDahaEskiYukleniyor(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:flex sm:flex-wrap sm:items-end">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="erisim-baslangic">{PRIVACY_METIN.erisimKayitlari.filtreler.baslangic}</Label>
          <Input
            id="erisim-baslangic"
            type="date"
            value={baslangic}
            onChange={(e) => setBaslangic(e.target.value)}
            className="w-full sm:w-44"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="erisim-bitis">{PRIVACY_METIN.erisimKayitlari.filtreler.bitis}</Label>
          <Input
            id="erisim-bitis"
            type="date"
            value={bitis}
            onChange={(e) => setBitis(e.target.value)}
            className="w-full sm:w-44"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="erisim-islem">{PRIVACY_METIN.erisimKayitlari.filtreler.islem}</Label>
          <Select value={islem} onValueChange={setIslem}>
            <SelectTrigger
              id="erisim-islem"
              aria-label={PRIVACY_METIN.erisimKayitlari.filtreler.islem}
              className="w-full sm:w-56"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TUMU_ISLEM}>{PRIVACY_METIN.erisimKayitlari.filtreler.tumIslemler}</SelectItem>
              {ISLEM_SECENEKLERI.map((deger) => (
                <SelectItem key={deger} value={deger}>
                  {AUDIT_ISLEM_ETIKETLERI[deger]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            setBaslangic('');
            setBitis('');
            setIslem(TUMU_ISLEM);
          }}
        >
          {PRIVACY_METIN.erisimKayitlari.filtreler.temizle}
        </Button>
      </div>

      {satirlar.length === 0 ? (
        <EmptyState
          title={PRIVACY_METIN.erisimKayitlari.bos.baslik}
          description={PRIVACY_METIN.erisimKayitlari.bos.aciklama}
        />
      ) : (
        <>
          {/* G93-C-2 — tablo (≥768px) / kart listesi (<768px), `VeriTablosu`.
              Sütunlar/hücre içerikleri DEĞİŞMEDİ; kart baslik = İşlem
              etiketi (satırın en tanımlayıcı alanı), alanlar = Tarih/
              Kişi/Kayıt Türü/IP. */}
          <VeriTablosu
            etiket={PRIVACY_METIN.erisimKayitlari.baslik}
            kolonlar={[
              PRIVACY_METIN.erisimKayitlari.kolonlar.tarih,
              PRIVACY_METIN.erisimKayitlari.kolonlar.kisi,
              PRIVACY_METIN.erisimKayitlari.kolonlar.islem,
              PRIVACY_METIN.erisimKayitlari.kolonlar.kayitTuru,
              PRIVACY_METIN.erisimKayitlari.kolonlar.ip,
            ]}
            kartlar={satirlar.map((row) => {
              const islemEtiketi = AUDIT_ISLEM_ETIKETLERI[row.action] ?? PRIVACY_METIN.erisimKayitlari.islemBilinmiyor;
              return (
                <VeriKarti
                  key={row.id}
                  baslik={islemEtiketi}
                  alanlar={[
                    { etiket: PRIVACY_METIN.erisimKayitlari.kolonlar.tarih, deger: formatIstanbul(row.createdAt) },
                    {
                      etiket: PRIVACY_METIN.erisimKayitlari.kolonlar.kisi,
                      deger: !row.aktorVar
                        ? PRIVACY_METIN.erisimKayitlari.sistem
                        : (row.aktorAd ?? PRIVACY_METIN.erisimKayitlari.aktorBilinmiyor),
                    },
                    {
                      etiket: PRIVACY_METIN.erisimKayitlari.kolonlar.kayitTuru,
                      deger: kayitTuruEtiketi(row.entityType),
                    },
                    { etiket: PRIVACY_METIN.erisimKayitlari.kolonlar.ip, deger: row.ip ?? PRIVACY_METIN.erisimKayitlari.ipYok },
                  ]}
                />
              );
            })}
          >
            {satirlar.map((row) => (
              <tr key={row.id} className="border-b border-natural-border-subtle last:border-0">
                <td className="h-11 px-4 text-body text-natural-text">{formatIstanbul(row.createdAt)}</td>
                <td className="h-11 px-4 text-body text-natural-text">
                  {!row.aktorVar
                    ? PRIVACY_METIN.erisimKayitlari.sistem
                    : (row.aktorAd ?? PRIVACY_METIN.erisimKayitlari.aktorBilinmiyor)}
                </td>
                <td className="h-11 px-4 text-body text-natural-text">
                  {AUDIT_ISLEM_ETIKETLERI[row.action] ?? PRIVACY_METIN.erisimKayitlari.islemBilinmiyor}
                </td>
                <td className="h-11 px-4 text-body text-natural-text">{kayitTuruEtiketi(row.entityType)}</td>
                <td className="h-11 px-4 text-body text-natural-text">
                  {row.ip ?? PRIVACY_METIN.erisimKayitlari.ipYok}
                </td>
              </tr>
            ))}
          </VeriTablosu>
          {dahaVar ? (
            <Button variant="secondary" loading={dahaEskiYukleniyor} onClick={() => void dahaEskiYukle()}>
              {PRIVACY_METIN.erisimKayitlari.dahaEski}
            </Button>
          ) : null}
        </>
      )}
    </div>
  );
}
