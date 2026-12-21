import type { ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router';
import { PageContainer } from '../../components/layout/page-container';
import { Button } from '../../components/ui/button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/tabs';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { healthKeys, fetchHealthProfiles } from '../../features/health/api';
import { HEALTH_METIN } from '../../features/health/messages';
import { SaglikPaneli } from '../../features/health/components/saglik-paneli';
import { IlacKayitlari } from '../../features/medication/components/ilac-kayitlari';
// G28 Adım 5 Kart B · B1 — routes/fees/index.tsx İLE AYNI emsal (rota↔feature
// cross-import serbest, features ARASI yasak); yeni anahtar AÇILMADI.
import { CHILDREN_METIN } from '../../features/children/messages';
import { useSaglikKilidi } from '../../features/masaustu/saglik-kilidi';
import { SaglikKilitliDurum } from '../../features/masaustu/disk-sifreleme-bildirimi';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusCiktiEtiketi } from '../../features/locations/filter';

// routes/health/index.tsx — Aşama 16 Dalga 3 (sağlık & kayıt) Görev 4:
// /health (Sağlık & Özel Durum). HealthPanel klonu (4ff0a4c) — G3'ün
// child_health_profiles/consents/fetchHealthProfile(Summary) altyapısını
// TÜKETİR, org-tüm listeyi fetchHealthProfiles(orgId) ile G4'te KURAR.
//
// Durumlar (§10.3): yükleniyor (iskelet) / hata (+ Tekrar dene) / boş (hiç
// öğrenci yok) / içerik (SaglikPaneli). **REVİZYON 2026-08-18, G28 Adım 5
// Kart B · B1 (kullanıcı-onaylı plan) — bu paragrafın eski hâli "bu ekran
// öğrenci EKLEMEZ, CTA /children'a değil" diyordu; "İlk 3 saniye" eylem-borcu
// incelemesinde bu bilinçli SAPMA tersine çevrildi: boş durum artık
// /children/new'e "Öğrenci Ekle" eylemi gösterir (documents/index.tsx İLE
// AYNI kalıp) — metin zaten eylem vaat ediyordu, düğme yoktu. Opus Ö1
// düzeltmesi — hedef ÖNCE /children idi (etiket/hedef uyuşmazlığı: kullanıcı
// listeye düşüp ikinci kez basmak zorunda kalıyordu), /children/new'e ÇEKİLDİ.**
//
// Y4-1 (Taşınanlar, P2) — sayfa iki sekmeli: "Sağlık Bilgileri" (`bilgiler`,
// varsayılan; yukarıdaki yükleniyor / hata / boş / içerik dalları bu sekmenin
// içinde) ve "İlaç Kayıtları" (`ilac`; IlacKayitlari kendi yükleniyor / boş /
// hata durumlarını taşır, Radix sekme içeriği yalnız seçiliyken bağlanır).
const GECERLI_SEKMELER = ['bilgiler', 'ilac'];

export default function HealthPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();

  const orgId = organization?.organizationId;
  const orgAdi = organization?.organization.name ?? '';

  // Y4-1 — `?sekme=` YALNIZ İLK RENDER'DA okunur (routes/children/detail.tsx
  // `ilkSekme` kalıbı); tanınmayan değer 'bilgiler'e düşer, sekme geçişleri
  // URL'e yazılmaz.
  const [searchParams] = useSearchParams();
  const sekmeParam = searchParams.get('sekme');
  const ilkSekme = sekmeParam !== null && GECERLI_SEKMELER.includes(sekmeParam) ? sekmeParam : 'bilgiler';

  // Y6-7 envanter 1 ve 2 (G8) — disk şifrelemesi açık değilken gövde kilitlidir: liste sorgusu atılmaz, iki
  // sekme (ilaç kayıtları dahil) hiç bağlanmaz; köprü yanıtı gelene dek iskelet görünür.
  const kilit = useSaglikKilidi();

  const query = useQuery({
    queryKey: healthKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchHealthProfiles(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId) && !kilit.yukleniyor && !kilit.kilitli,
  });

  const iskelet = (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-28 w-full" />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );

  if (kilit.yukleniyor || kilit.kilitli) {
    return (
      <PageContainer title={HEALTH_METIN.sayfa.baslik} description={HEALTH_METIN.sayfa.aciklama}>
        {kilit.kilitli ? <SaglikKilitliDurum /> : iskelet}
      </PageContainer>
    );
  }

  let bilgilerIcerik: ReactNode;
  if (query.isPending) {
    bilgilerIcerik = iskelet;
  } else if (query.isError) {
    bilgilerIcerik = (
      <EmptyState
        title={HEALTH_METIN.hata.baslik}
        description={HEALTH_METIN.hata.aciklama}
        action={<Button onClick={() => void query.refetch()}>{HEALTH_METIN.hata.tekrarDene}</Button>}
      />
    );
  } else {
    const rows = query.data;
    bilgilerIcerik =
      rows.length === 0 ? (
        // G28 Adım 5 Kart B · B1 — "Öğrenci ekledikçe..." açıklaması eylem
        // vaat ediyordu; MEVCUT eylem (/children'daki "Öğrenci Ekle" akışı)
        // Link'le görünür kılındı (bkz. dosya başı REVİZYON notu). Yeni
        // form/route YOK.
        <EmptyState
          title={HEALTH_METIN.bos.baslik}
          description={HEALTH_METIN.bos.aciklama}
          action={
            <Button asChild>
              <Link to="/children/new">{CHILDREN_METIN.liste.yeniCocuk}</Link>
            </Button>
          }
        />
      ) : (
        <SaglikPaneli
          rows={rows}
          orgId={orgId as string}
          orgAdi={orgAdi}
          kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
        />
      );
  }

  return (
    <PageContainer title={HEALTH_METIN.sayfa.baslik} description={HEALTH_METIN.sayfa.aciklama}>
      <Tabs defaultValue={ilkSekme}>
        <TabsList>
          <TabsTrigger value="bilgiler">{HEALTH_METIN.sekmeler.bilgiler}</TabsTrigger>
          <TabsTrigger value="ilac">{HEALTH_METIN.sekmeler.ilac}</TabsTrigger>
        </TabsList>
        <TabsContent value="bilgiler">{bilgilerIcerik}</TabsContent>
        <TabsContent value="ilac">
          <IlacKayitlari orgId={orgId ?? ''} />
        </TabsContent>
      </Tabs>
    </PageContainer>
  );
}
