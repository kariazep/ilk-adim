import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { Bell } from 'lucide-react';
import { EVENT_TYPES, type EventType } from '@shared/meb-calendar';
import { trIcerir } from '@shared/turkish-search';
import { PageContainer } from '../../components/layout/page-container';
import { Card } from '../../components/ui/card';
import { Stat } from '../../components/ui/stat';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { Label } from '../../components/ui/label';
import { Input } from '../../components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '../../components/ui/tabs';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { toast } from '../../components/ui/toast';
import { DisaAktarMenusu } from '../../components/ui/disa-aktar-menusu';
import { UI_METIN } from '../../components/ui/messages';
import { eventKeys, useEtkinlikler, sil, type EventRow } from '../../features/calendar/api';
import { CALENDAR_METIN, EVENT_TYPE_LABELS, bugunIso, gunSonraIso, mapEventError } from '../../features/calendar/messages';
import { takvimTanimiOlustur } from '../../features/calendar/disa-aktarim';
import { EtkinlikKarti } from '../../features/calendar/components/etkinlik-karti';
import { EtkinlikModal } from '../../features/calendar/components/etkinlik-modal';
import { MebPaneli } from '../../features/calendar/components/meb-paneli';
import { HatirlaticiModal } from '../../features/calendar/components/hatirlatici-modal';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusCiktiEtiketi } from '../../features/locations/filter';

// routes/calendar/index.tsx — Aşama 16 Dalga 2 (iletişim) Görev 11: /calendar
// (Eğitim Takvimi). CalendarPanel klonu (4ff0a4c) — 5'li istatistik şeridi +
// arama + tip sekmeleri (filtre, TabsContent YOK — segment kontrolü, gerçek
// içerik AŞAĞIDA paylaşılan tek listede render edilir; o liste kapsayıcısı
// sekmelerin tek paneli, G98 A4) + sol 2/3 etkinlik
// kartları + sağ 1/3 MEB paneli + etkinlik modalı + "Günün Hatırlatıcısı".
//
// Üç durum (§10.3): yükleniyor (iskelet) / hata (+ Tekrar dene) / içerik
// (boşsa eylemli boş durum).
const TUM_TURLER = 'tumu' as const;
type SekmeDegeri = typeof TUM_TURLER | EventType;

export default function CalendarPage() {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const queryClient = useQueryClient();

  const orgId = organization?.organizationId;

  const { events, status, refetch } = useEtkinlikler(orgId ?? '', kampusFiltresi(activeLocationId));

  const [arama, setArama] = useState('');
  const [sekme, setSekme] = useState<SekmeDegeri>(TUM_TURLER);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EventRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EventRow | null>(null);
  const [hatirlaticiOpen, setHatirlaticiOpen] = useState(false);
  // G98 A4 — etkinlik listesi kapsayıcısının (sekmelerin tek paneli) kimliği;
  // erken dönüşlerden ÖNCE çağrılır (hook sırası).
  const listeId = useId();

  // G111 D8 — hızlı eylem derin bağlantısı (`/calendar?ekle=1`, hizli-eylemler-katalog.ts):
  // ?ekle=1 ile gelinip gelinmediği İLK render'da hesaplanır (efekt sırasından bağımsız); gelindiyse
  // "Günün Hatırlatıcısı" bu ziyarette açılmaz, iki pencere üst üste binmesin. Sayfa zaten açıkken
  // (ör. veri yüklenirken) gelen parametre, ilk render hesabının göremeyeceği için aşağıdaki
  // okuyucu efektinde de aynı bayrakla işaretlenir (D8 kenar durumu).
  const [searchParams, setSearchParams] = useSearchParams();
  const ekleIleGelindiRef = useRef(searchParams.get('ekle') === '1');
  // G111 D7 — okuyucu routes/staff/index.tsx G93-F-2 `?ekle=1` okuyucusunun kalıbıdır: yalnız kendi
  // anahtarı silinir, aynı anda gelen başka parametreyle yarışmaz. `etkinlikEkle()` efektte
  // çağrılmaz (gövde işlevi her render'da değişir, exhaustive-deps onu bağımlılık ister).
  useEffect(() => {
    if (searchParams.get('ekle') !== '1') return;
    ekleIleGelindiRef.current = true;
    setEditing(null);
    setModalOpen(true);
    setSearchParams(
      (prev) => {
        prev.delete('ekle');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams]);

  const bugun = useMemo(() => bugunIso(), []);
  const hedefTarih = useMemo(() => gunSonraIso(14), []);
  const hatirlaticiEtkinlikler = useMemo(
    () => events.filter((e) => e.eventDate >= bugun && e.eventDate <= hedefTarih),
    [events, bugun, hedefTarih],
  );

  // Brief AYNEN: "hatırlatıcı modalı 14-gün-içi etkinlik varsa İLK açılışta
  // görünür, sessionStorage['takvim-hatirlatici-<bugün>'] sonrası görünmez".
  // G111 D8 — ?ekle=1 ile gelindiyse (yukarıdaki ref) hatırlatıcı bu ziyarette açılmaz ve anahtar
  // da yazılmaz: kullanıcı hatırlatıcıyı sonraki ziyarette hâlâ görür.
  useEffect(() => {
    if (ekleIleGelindiRef.current) return;
    if (status !== 'ready' || hatirlaticiEtkinlikler.length === 0) return;
    const anahtar = `takvim-hatirlatici-${bugun}`;
    if (window.sessionStorage.getItem(anahtar)) return;
    window.sessionStorage.setItem(anahtar, '1');
    setHatirlaticiOpen(true);
  }, [status, hatirlaticiEtkinlikler.length, bugun]);

  const stats = useMemo(() => {
    const turSayisi = (type: EventType) => events.filter((e) => e.type === type).length;
    return {
      toplam: events.length,
      yaklasan: events.filter((e) => e.eventDate >= bugun).length,
      veliToplantisi: turSayisi('veli_toplantisi'),
      kayitYenileme: turSayisi('kayit_yenileme'),
      okulEtkinligi: turSayisi('okul_etkinligi'),
    };
  }, [events, bugun]);

  const filtrelenmis = useMemo(() => {
    return events.filter((e) => {
      const turUyumlu = sekme === TUM_TURLER || e.type === sekme;
      // G113 T10 — arama Türkçe İ/ı duyarlıdır (başlık, açıklama ve yer); boş sorgu her etkinliği geçirir.
      const aramaUyumlu =
        trIcerir(e.title, arama) || trIcerir(e.description ?? '', arama) || trIcerir(e.location ?? '', arama);
      return turUyumlu && aramaUyumlu;
    });
  }, [events, sekme, arama]);

  const deleteMutation = useMutation({
    mutationFn: (event: EventRow) => sil(orgId as string, event.id),
    onSuccess: () => {
      toast.success(CALENDAR_METIN.sil.basarili);
      if (orgId) void queryClient.invalidateQueries({ queryKey: eventKeys.list(orgId) });
      setDeleteTarget(null);
    },
    onError: (error: unknown) => {
      toast.error(mapEventError(error));
      setDeleteTarget(null);
    },
  });

  function etkinlikEkle() {
    setEditing(null);
    setModalOpen(true);
  }

  if (status === 'loading') {
    return (
      <PageContainer title={CALENDAR_METIN.sayfa.baslik}>
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-64 w-full" />
        </div>
      </PageContainer>
    );
  }

  if (status === 'error') {
    return (
      <PageContainer title={CALENDAR_METIN.sayfa.baslik}>
        <EmptyState
          title={CALENDAR_METIN.hata.baslik}
          description={CALENDAR_METIN.hata.aciklama}
          action={<Button onClick={() => void refetch()}>{CALENDAR_METIN.hata.tekrarDene}</Button>}
        />
      </PageContainer>
    );
  }

  // G109 — Excel / CSV / PDF tanımı DÜZ nesnedir (useMemo yok: hook'lar erken dönüşlerden önce
  // çağrılır, tanım yalnız hazır dalda kurulur; menü tanımı tıklama anında okur). Satırlar
  // ekranda görünen etkinliklerdir: tür sekmesinden ve aramadan geçmiş olanlar.
  const disaAktarimTanimi = takvimTanimiOlustur({
    okulAdi: organization?.organization.name ?? '',
    logoUrl: organization?.organization.logoUrl ?? null,
    kampusEtiketi: kampusCiktiEtiketi(locations, activeLocationId),
    events: filtrelenmis,
    turEtiketi: sekme === TUM_TURLER ? null : EVENT_TYPE_LABELS[sekme],
    arama,
  });

  return (
    <PageContainer
      title={CALENDAR_METIN.sayfa.baslik}
      description={CALENDAR_METIN.sayfa.aciklama}
      actions={
        <>
          {/* G109 — Süzgeç sonucu boşken "Dışa aktar" tetiği kapalıdır, nedenini tetiğin `title`'ı
              söyler. Menü, "Yeni Etkinlik" eyleminin hemen solundadır. */}
          <DisaAktarMenusu
            tanim={disaAktarimTanimi}
            disabled={filtrelenmis.length === 0}
            disabledNedeni={UI_METIN.disaAktar.bos}
          />
          {events.length > 0 ? <Button onClick={etkinlikEkle}>{CALENDAR_METIN.sayfa.yeniEtkinlik}</Button> : null}
        </>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5" data-testid="takvim-istatistik">
        <Stat label={CALENDAR_METIN.istatistik.toplam} value={stats.toplam} />
        <Stat label={CALENDAR_METIN.istatistik.yaklasan} value={stats.yaklasan} tone="success" />
        <Stat label={CALENDAR_METIN.istatistik.veliToplantisi} value={stats.veliToplantisi} />
        <Stat label={CALENDAR_METIN.istatistik.kayitYenileme} value={stats.kayitYenileme} />
        <Stat label={CALENDAR_METIN.istatistik.okulEtkinligi} value={stats.okulEtkinligi} />
      </div>

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <Label htmlFor="takvim-arama">{CALENDAR_METIN.arama.etiket}</Label>
            <Input
              id="takvim-arama"
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder={CALENDAR_METIN.arama.yerTutucu}
              className="w-64"
            />
          </div>
          {hatirlaticiEtkinlikler.length > 0 ? (
            <Button variant="secondary" size="sm" onClick={() => setHatirlaticiOpen(true)}>
              <Bell size={14} aria-hidden /> {CALENDAR_METIN.hatirlatici.butonEtiketi} ({hatirlaticiEtkinlikler.length})
            </Button>
          ) : null}
        </div>

        {/* Sekmeler burada FİLTRE kontrolüdür — TabsContent BİLEREK yok
            (her "sekme" ayrı bir içerik paneline DEĞİL, aşağıdaki TEK
            paylaşılan listeye karşılık gelir; brief "tip sekmesi filtreler").
            G98 A4 — o liste kapsayıcısı `useId` ile bağlanan tek sekme
            panelidir: her tetikleyici kendi kontrol ettiği panele (aria-controls)
            bu kimlikle işaret eder. */}
        <Tabs value={sekme} onValueChange={(v) => setSekme(v as SekmeDegeri)}>
          <TabsList className="flex-wrap">
            <TabsTrigger value={TUM_TURLER} aria-controls={listeId}>{CALENDAR_METIN.sekmeler.tumu}</TabsTrigger>
            {EVENT_TYPES.map((type) => (
              <TabsTrigger key={type} value={type} aria-controls={listeId}>
                {EVENT_TYPE_LABELS[type]}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div id={listeId} role="tabpanel" className="flex flex-col gap-3 xl:col-span-2">
          {filtrelenmis.length === 0 ? (
            <EmptyState
              title={events.length === 0 ? CALENDAR_METIN.bos.baslik : CALENDAR_METIN.bos.aramaBaslik}
              description={events.length === 0 ? CALENDAR_METIN.bos.aciklama : CALENDAR_METIN.bos.aramaAciklama}
              action={
                events.length === 0 ? <Button onClick={etkinlikEkle}>{CALENDAR_METIN.bos.eylem}</Button> : undefined
              }
            />
          ) : (
            filtrelenmis.map((event) => (
              <EtkinlikKarti
                key={event.id}
                event={event}
                onEdit={(e) => {
                  setEditing(e);
                  setModalOpen(true);
                }}
                onDelete={(e) => setDeleteTarget(e)}
              />
            ))
          )}
        </div>

        <div className="xl:col-span-1">
          <MebPaneli orgId={orgId ?? ''} events={events} />
        </div>
      </div>

      {orgId ? (
        <EtkinlikModal
          key={editing?.id ?? 'yeni'}
          open={modalOpen}
          onOpenChange={(o) => {
            setModalOpen(o);
            if (!o) setEditing(null);
          }}
          orgId={orgId}
          event={editing}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={CALENDAR_METIN.sil.baslik}
        description={CALENDAR_METIN.sil.aciklama}
        confirmLabel={CALENDAR_METIN.sil.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />

      <HatirlaticiModal open={hatirlaticiOpen} onOpenChange={setHatirlaticiOpen} events={hatirlaticiEtkinlikler} />
    </PageContainer>
  );
}
