import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import { format } from 'date-fns';
import { PageContainer } from '../../components/layout/page-container';
import { SEKME_GRUPLARI, grupSekmeleri } from '../../components/layout/sekme-katalogu';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '../../components/ui/sheet';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { SayfaSekmeleri } from '../../components/ui/sayfa-sekmeleri';
import { staffKeys, fetchStaffMembers } from '../../features/staff-members/api';
import { STAFF_MEMBERS_METIN } from '../../features/staff-members/messages';
import { personelTanimiOlustur } from '../../features/staff-members/disa-aktarim';
import { PersonelForm } from '../../features/staff-members/components/personel-form';
import { PersonelListesi } from '../../features/staff-members/components/personel-listesi';
import { BugunIzinliKarti, type TodayLeaveEntry } from '../../features/staff-members/components/bugun-izinli-karti';
import { leaveKeys, fetchStaffLeaves, bugunIzinliOlanlar } from '../../features/leave/api';
import { izinTuruEtiket } from '../../features/leave/messages';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import {
  kampusFiltresi,
  kampusAnahtari,
  kampusKolonuGorunur,
  kampusCiktiEtiketi,
} from '../../features/locations/filter';

// routes/staff/index.tsx — Aşama 16 Dalga 4 (operasyon) Görev 3: /staff
// (Personel & Vardiya). StaffSection klonu (4ff0a4c) — G1'in staff_members
// tablosu + G2'nin save_staff_member/archive_staff_member RPC'lerini
// TÜKETİR, org-tüm roster'ı fetchStaffMembers(orgId) ile KURAR.
//
// Üç durum (§10.3): yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik
// (Personel Ekle Sheet'i + Personel Listesi + Bugün İzinli Personel).
// Uygulamaya yalnız kurucu girer (Y5); sayfa içi rol / izin dalı yoktur.
//
// "Bugün İzinli" verisi (leaves prop) — Görev 5 (`/leave`) TARAFINDAN buraya
// bağlandı: G4'ün staff_leaves tablosu `leaveKeys.list(orgId)` sorgusuyla
// çekilir, `bugunIzinliOlanlar` (features/leave/api.ts) approved ∧
// start≤bugün≤end filtresini uygular, sonuç `TodayLeaveEntry[]`e eşlenip HEM
// `PersonelListesi` HEM `BugunIzinliKarti`ye AYNI dizi geçirilir (tek sorgu,
// iki tüketici). Bu sorgu BİLEREK dört-durum kapısının DIŞINDA (ekranın ana
// işlevi personel yönetimi — izin verisi "küçük dokunuş", brief AYNEN):
// yüklenirken `leaveQuery.data ?? []` ile boş rozet gösterilir, sayfanın ana
// yükleniyor/hata dallarını TETİKLEMEZ. v1.1 sertleştirme Görev 10 — hata
// durumunda ARTIK "sessizce boş" DEĞİL: `leaveQuery.isError` `BugunIzinliKarti`
// `hata` prop'una geçirilir, kart yanlış-pozitif "yok" yerine dürüst hata
// metni gösterir (PersonelListesi rozeti D4 hükmünce İKİNCİL veri — bu görev
// yalnız kartı düzeltir, rozete DOKUNMAZ, o hâlâ boş rozet gösterir).
export default function StaffPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  // G85-B — "İçe aktar" eylemi (/staff/import).
  const navigate = useNavigate();
  // Komut kutusu derin bağlantısı (`/staff?personel=<id>`, G73-A) —
  // PersonelListesi ilgili satırı vurgular. `use-veliler.ts`in `?veli=`
  // kalıbı AYNEN (G73-D1, Opus A notu): başlangıç değeri `useState(() => …)`
  // ile URL'den yakalanır, aşağıdaki efekt parametreyi `replace` ile hemen
  // SİLER — URL bu durumu KALICI taşımaz, yalnız bir kerelik giriş sinyalidir.
  // Silme vurguyu KESMEZ (URL parametresi zaten silindiğinden vurguluId
  // sabit kalır); sayaç YALNIZ `?personel=` DOLU okunduğunda artar — G74:
  // aynı personel ikinci kez seçildiğinde (`vurguluId` DEĞİŞMEDEN AYNI
  // kalsa da) `vurguSayaci` artışı `PersonelListesi`nin `[vurguluId,
  // vurguSayaci]` efektini yeniden tetikler (sayaç olmadan sönmüş vurgu bir
  // daha hiç geri gelmezdi — rapor 74 §5 kusuru).
  const [searchParams, setSearchParams] = useSearchParams();
  const [vurguluId, setVurguluId] = useState<string | undefined>(() => searchParams.get('personel') ?? undefined);
  // G74 — aynı personel ikinci kez seçildiğinde (parametre ilk okuyuşta
  // silindiğinden `vurguluId` değeri DEĞİŞMEZ) PersonelListesi'nin vurgu
  // efektini yeniden tetiklemek için her okuyuşta artan sayaç.
  const [vurguSayaci, setVurguSayaci] = useState(0);
  // G93-F/B1 — form-önce sayfa: "Personel Ekle" formu artık sayfa gövdesinde
  // değil, PageHeader'ın primary düğmesiyle açılan bir `Sheet`'te.
  const [formAcik, setFormAcik] = useState(false);

  useEffect(() => {
    const p = searchParams.get('personel');
    if (!p) return;
    setVurguluId(p);
    setVurguSayaci((n) => n + 1);
    setSearchParams(
      (prev) => {
        prev.delete('personel');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  // G93-F-2 — hızlı eylem derin bağlantısı (`/staff?ekle=1`,
  // hizli-eylemler-katalog.ts). `?personel=` kalıbı İLE AYNI: `prev.delete`
  // yalnız kendi anahtarını siler, AYNI ANDA gelen `personel` parametresiyle
  // YARIŞMAZ (`setSearchParams({}, …)` TÜM parametreleri silerdi).
  useEffect(() => {
    if (searchParams.get('ekle') !== '1') return;
    setFormAcik(true);
    setSearchParams(
      (prev) => {
        prev.delete('ekle');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  const orgId = organization?.organizationId;

  const query = useQuery({
    queryKey: staffKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchStaffMembers(orgId as string, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId),
  });

  const leaveQuery = useQuery({
    queryKey: leaveKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchStaffLeaves(orgId as string),
    enabled: Boolean(orgId),
  });

  // G113 T8 — grup sayfası: H1 grup adıdır ("Personel"), sekme satırı hemen altında; "Personel"
  // sekmesi bu sayfadır. Satır kancalardan SONRA, ilk erken dönüşten ÖNCE bir kez kurulur. Eski
  // sayfa başlığı anahtarı (`sayfa.baslik`) mesaj dosyasında kalır.
  const grupEtiketi = SEKME_GRUPLARI.personel.grupEtiket;
  const grupSekmeSatiri = (
    <SayfaSekmeleri
      sekmeler={grupSekmeleri('personel')}
      ariaLabel={UI_METIN.sayfaSekmeleri.aria(grupEtiketi)}
    />
  );

  if (query.isPending) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        {/* G93-F/B1 — form-önce: iskelet artık listeyi taklit eder, form
            Sheet'te olduğundan üstte ayrı bir form-boyu kutu YOK. */}
        <div className="flex flex-col gap-4">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (query.isError) {
    return (
      <PageContainer title={grupEtiketi} sekmeler={grupSekmeSatiri}>
        <EmptyState
          title={STAFF_MEMBERS_METIN.hata.baslik}
          description={STAFF_MEMBERS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{STAFF_MEMBERS_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  const rows = query.data;
  const bugunIso = format(new Date(), 'yyyy-MM-dd');
  const todayLeaves: TodayLeaveEntry[] = bugunIzinliOlanlar(leaveQuery.data ?? [], bugunIso).map((leave) => ({
    staffId: leave.staffId,
    staffName: leave.staffName,
    leaveTypeLabel: izinTuruEtiket(leave.type),
    startDate: leave.startDate,
    endDate: leave.endDate,
  }));
  // G109 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Kadro tek
  // sorguda gelir; satırlar hazırdır, rapora bugün izinli sayısı da eklenir.
  const kampusAdlari = new Map(locations.map((l) => [l.id, l.name] as const));
  const disaAktarimTanimi = personelTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: kampusCiktiEtiketi(locations, activeLocationId),
    rows,
    bugunIzinliSayisi: leaveQuery.isPending || leaveQuery.isError ? null : todayLeaves.length,
    kampusGorunur: kampusKolonuGorunur(locations, activeLocationId),
    kampusAdi: (id) => (id ? (kampusAdlari.get(id) ?? '') : ''),
  });

  return (
    <PageContainer
      title={grupEtiketi}
      description={STAFF_MEMBERS_METIN.sayfa.aciklama}
      sekmeler={grupSekmeSatiri}
      actions={
        <>
          <Button variant="secondary" onClick={() => navigate('/staff/import')}>
            {STAFF_MEMBERS_METIN.iceAktar.dugme}
          </Button>
          {/* G109 — "Dışa aktar" menüsü (kişisel iletişim bilgisi tanımda yok). Sıra: İçe aktar ·
              Dışa aktar · Personel Ekle (menü, primary eylemin hemen solunda). */}
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={query.isPending || rows.length === 0}
            disabledNedeni={query.isPending ? UI_METIN.disaAktar.yukleniyor : UI_METIN.disaAktar.bos}
          />
          {/* G93-F/B1 — form-önce: liste önce görünür, "Personel Ekle"
              primary tetik bir Sheet açar (aşağıda). */}
          <Button onClick={() => setFormAcik(true)}>{STAFF_MEMBERS_METIN.ekle.baslik}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-6">
        <PersonelListesi
          orgId={orgId as string}
          rows={rows}
          leaves={todayLeaves}
          vurguluId={vurguluId}
          vurguSayaci={vurguSayaci}
          onEkle={() => setFormAcik(true)}
        />
        <BugunIzinliKarti leaves={todayLeaves} hata={leaveQuery.isError} />
      </div>
      <Sheet open={formAcik} onOpenChange={setFormAcik}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:w-96">
          <SheetHeader>
            <SheetTitle>{STAFF_MEMBERS_METIN.ekle.baslik}</SheetTitle>
          </SheetHeader>
          <PersonelForm orgId={orgId as string} onBasari={() => setFormAcik(false)} />
        </SheetContent>
      </Sheet>
    </PageContainer>
  );
}
