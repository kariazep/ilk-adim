import { useEffect, useState } from 'react';
import { Users, UserPlus } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { PageContainer } from '../components/layout/page-container';
import { SekmeCubugu, sekmePanelOzellikleri } from '../components/ui/sekme-cubugu';
import { DisaAktarMenusu } from '../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../components/ui/messages';
import { useOrganization } from '../hooks/use-organization';
import { GUARDIANS_METIN } from '../features/guardians/messages';
import { veliTanimiOlustur } from '../features/guardians/disa-aktarim';
import { useVeliler } from '../features/guardians/use-veliler';
import { VeliListesi } from '../features/guardians/components/veli-listesi';
import { VeliDetaySheet } from '../features/guardians/components/veli-detay-sheet';
import { VeliDuzenleDialog } from '../features/guardians/components/veli-duzenle-dialog';
import { CocukBaglaDialog } from '../features/guardians/components/cocuk-bagla-dialog';
import { KisiListesi } from '../features/guardians/components/kisi-listesi';
import { classKeys, fetchClasses } from '../features/classes/api';

// routes/guardians.tsx — G68-C2 Görev 1 (Sonnet-A; spec
// docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md §3, PLAN
// "Dalga C" GÖREV 1). `/guardians` sayfası — hook (`useOrganization`)
// KOŞULSUZ en üstte (react-hooks/rules-of-hooks), erken dönüş SONRA; veri
// sorguları (`useVeliler`, sınıf sorgusu) AYRI bir bileşende
// (`VelilerEkrani`), organizasyon çözülünce MOUNT edilir.
export default function GuardiansPage() {
  const { organization } = useOrganization();

  if (!organization) return null;

  return (
    <VelilerEkrani
      organizationId={organization.organizationId}
      okulAdi={organization.organization.name}
      logoUrl={organization.organization.logoUrl}
    />
  );
}

type VelilerEkraniSekmeleri = 'veliler' | 'kisiler';

interface VelilerEkraniProps {
  organizationId: string;
  okulAdi: string;
  logoUrl: string | null;
}

function VelilerEkrani({ organizationId, okulAdi, logoUrl }: VelilerEkraniProps) {
  const v = useVeliler(organizationId);
  const siniflarSorgusu = useQuery({
    queryKey: classKeys.list(organizationId),
    queryFn: () => fetchClasses(organizationId),
  });
  const siniflar = siniflarSorgusu.data?.map((c) => ({ id: c.id, name: c.name })) ?? [];

  const [duzenleAcik, setDuzenleAcik] = useState(false);
  const [baglaAcik, setBaglaAcik] = useState(false);

  // Sekme değişince (ya da detay Sheet kapanınca) hook zaten `seciliVeliId`i
  // null yapar — bu iki yerel dialog state'i AYNI anda sıfırlanmazsa bir
  // sonraki veli seçiminde önceki oturumdan kalan "açık" bir dialog SIZAR.
  useEffect(() => {
    if (v.seciliVeliId === null) {
      setDuzenleAcik(false);
      setBaglaAcik(false);
    }
  }, [v.seciliVeliId]);

  // G109 T16 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: menü tanımı tıklama anında
  // okur). Rapora ekrandaki yüklü sayfalar değil süzgeçlere uyan TÜM veliler girer; sınıf süzgeci
  // kimliği çıktıda sınıf adına çevrilir.
  const disaAktarimTanimi = veliTanimiOlustur({
    orgId: organizationId,
    okulAdi,
    logoUrl,
    suzgecler: v.suzgecler,
    sinifAdi: (id) => (id ? (siniflar.find((s) => s.id === id)?.name ?? null) : null),
  });

  return (
    <PageContainer
      title={GUARDIANS_METIN.baslik}
      description={GUARDIANS_METIN.aciklama}
      actions={
        // G109 T16 — "Dışa aktar" menüsü başlıktaki TEK eylemdir ve yalnız
        // Veliler sekmesinde görünür: dosya telefon / e-posta / adres taşır, her çıktıdan önce
        // dışa aktarma kaydı yazılır (features/guardians/disa-aktarim.ts). Liste yüklenirken ya da
        // okunamadığında tetik kapalıdır; ipucu "kayıt yok" değil, durumu söyler. Süzgeç ilk ham
        // sayfayı boşaltsa da devamı varsa (dahaVar) tetik açık kalır: dışa aktarım tüm sayfaları
        // okur (features/guardians/disa-aktarim.ts içindeki sayfa sarmalayıcısı), eşleşen veliler
        // sonraki sayfalarda olabilir.
        v.sekme === 'veliler' ? (
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={v.veliler.isPending || v.veliler.isError || (v.veliler.satirlar.length === 0 && !v.veliler.dahaVar)}
            disabledNedeni={
              v.veliler.isPending
                ? UI_METIN.disaAktar.yukleniyor
                : v.veliler.isError
                  ? UI_METIN.disaAktar.yuklenemedi
                  : UI_METIN.disaAktar.bos
            }
          />
        ) : undefined
      }
    >
      <SekmeCubugu<VelilerEkraniSekmeleri>
        sekmeler={[
          {
            id: 'veliler',
            // G68-F2 — sayaç sorgusu henüz yerleşmediyse (`undefined`) sekme
            // adı sade kalır, "(0)" YANLIŞ bir ilk yanıp sönme yaratmaz.
            etiket:
              v.veliSayisi !== undefined
                ? `${GUARDIANS_METIN.sekmeler.veliler} ${GUARDIANS_METIN.sekmeler.sayi(v.veliSayisi)}`
                : GUARDIANS_METIN.sekmeler.veliler,
            icon: Users,
          },
          {
            id: 'kisiler',
            etiket:
              v.bekleyenKisiSayisi !== undefined
                ? `${GUARDIANS_METIN.sekmeler.kisiler} ${GUARDIANS_METIN.sekmeler.sayi(v.bekleyenKisiSayisi)}`
                : GUARDIANS_METIN.sekmeler.kisiler,
            icon: UserPlus,
          },
        ]}
        aktif={v.sekme}
        onSecim={v.sekmeDegistir}
        ariaLabel={GUARDIANS_METIN.baslik}
        panelIdOneki="veliler"
      />

      <div {...sekmePanelOzellikleri('veliler', v.sekme)}>
        {v.sekme === 'veliler' ? (
          <>
            <VeliListesi
              satirlar={v.veliler.satirlar}
              yukleniyor={v.veliler.isPending}
              hata={v.veliler.isError}
              onTekrarDene={v.veliler.refetch}
              suzgecler={v.suzgecler}
              onSuzgec={v.suzgecGuncelle}
              onSifirla={v.suzgecSifirla}
              siniflar={siniflar}
              dahaVar={v.veliler.dahaVar}
              dahaFazlaYukleniyor={v.veliler.dahaFazlaYukleniyor}
              onDahaFazla={v.veliler.dahaFazla}
              onAc={v.sec}
              orgId={organizationId}
            />
            <VeliDetaySheet
              open={v.seciliVeliId !== null}
              onOpenChange={(o) => {
                if (!o) v.kapat();
              }}
              veli={v.detay.data ?? null}
              yukleniyor={v.detay.isPending}
              hata={v.detay.isError}
              onTekrarDene={() => void v.detay.refetch()}
              onDuzenle={() => setDuzenleAcik(true)}
              onKvkkSil={() => v.kvkkSil.mutate()}
              kvkkSiliniyor={v.kvkkSil.isPending}
              onCocukBagla={() => setBaglaAcik(true)}
              onBagiKaldir={(childId) => v.kaldir.mutate({ childId })}
              bagiKaldiriliyor={v.kaldir.isPending}
              orgId={organizationId}
            />
            <VeliDuzenleDialog
              open={duzenleAcik}
              onOpenChange={setDuzenleAcik}
              veli={v.detay.data ?? null}
              loading={v.guncelle.isPending}
              onKaydet={(d) => {
                if (!v.seciliVeliId) return;
                v.guncelle.mutate(
                  { organizationId, guardianId: v.seciliVeliId, ...d },
                  { onSuccess: () => setDuzenleAcik(false) },
                );
              }}
            />
            <CocukBaglaDialog
              open={baglaAcik}
              onOpenChange={setBaglaAcik}
              orgId={organizationId}
              mevcutCocukIdleri={(v.detay.data?.cocuklar ?? []).map((c) => c.childId)}
              loading={v.bagla.isPending}
              onBagla={(d) => {
                if (!v.seciliVeliId) return;
                v.bagla.mutate(
                  { organizationId, guardianId: v.seciliVeliId, ...d },
                  { onSuccess: () => setBaglaAcik(false) },
                );
              }}
            />
          </>
        ) : (
          <KisiListesi
            orgId={organizationId}
            satirlar={v.kisiler.satirlar}
            yukleniyor={v.kisiler.isPending}
            hata={v.kisiler.isError}
            onTekrarDene={v.kisiler.refetch}
            suzgecler={v.kisiSuzgecler}
            onSuzgec={v.kisiSuzgecGuncelle}
            dahaVar={v.kisiler.dahaVar}
            dahaFazlaYukleniyor={v.kisiler.dahaFazlaYukleniyor}
            onDahaFazla={v.kisiler.dahaFazla}
            onOnayla={(k) => v.kisiCoz.mutate({ contactId: k.id, childId: k.childId, approve: true, note: null })}
            onReddet={(k, not) => v.kisiCoz.mutateAsync({ contactId: k.id, childId: k.childId, approve: false, note: not })}
            onGuncelle={(i) => v.kisiGuncelle.mutateAsync(i)}
            onSil={(k) => v.kisiSil.mutateAsync({ contactId: k.id, childId: k.childId })}
            islemde={v.kisiCoz.isPending || v.kisiGuncelle.isPending || v.kisiSil.isPending}
          />
        )}
      </div>
    </PageContainer>
  );
}
