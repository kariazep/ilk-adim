import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router';
import { Eye } from 'lucide-react';
import { announcementSchema, AUDIENCES, type Audience, type AnnouncementInput } from '@shared/announcements';
import { PageContainer } from '../../components/layout/page-container';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { EmptyState } from '../../components/ui/empty-state';
import { Skeleton } from '../../components/ui/skeleton';
import { ConfirmDialog } from '../../components/ui/confirm-dialog';
import { FormField } from '../../components/ui/form-field';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Checkbox } from '../../components/ui/checkbox';
import { Label } from '../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { toast } from '../../components/ui/toast';
import { cn } from '../../lib/cn';
import {
  announcementKeys,
  fetchAnnouncements,
  createAnnouncement,
  deleteAnnouncement,
  type AnnouncementRow,
} from '../../features/announcements/api';
import {
  ANNOUNCEMENTS_METIN,
  formatDuyuruTarihi,
  mapAnnouncementError,
  duyuruAramaEslesir,
} from '../../features/announcements/messages';
import { classKeys, fetchClasses } from '../../features/classes/api';
import {
  SekmeCubugu,
  sekmePanelOzellikleri,
  type DuyuruSekmeId,
} from '../../features/announcements/components/sekme-cubugu';
import { IstatistikSeridi } from '../../features/announcements/components/istatistik-seridi';
import { SablonKutuphanesi } from '../../features/announcements/components/sablon-kutuphanesi';
import { YazdirOnizleme } from '../../features/announcements/components/yazdir-onizleme';
import { useOrganization } from '../../hooks/use-organization';
import { useLocations } from '../../hooks/use-locations';
import { kampusFiltresi, kampusAnahtari, kampusCiktiEtiketi } from '../../features/locations/filter';

// routes/announcements/index.tsx — Aşama 16 Dalga 2 (İletişim) Görev 13:
// /announcements İlkadım şablonuna (4ff0a4c AnnouncementsPanel) dönüşür —
// Y4-5a'dan beri 3 sekme (Pano/Oluştur/İncele; Analitik ve Toplu İletişim
// kalktı, bkz. sekme-cubugu.tsx). Sekme durumu
// G93-B-2'YE KADAR EKRAN-İÇİ state'ti (brief AYNEN "URL değişmez, İlkadım
// gibi"); G93-B-2 (C1) bunu diğer sekmeli rotalarla (transport/
// index.tsx/attendance/alerts.tsx) AYNI `?sekme=` kalıbına taşıdı — sekme
// artık `useSearchParams`'tan TÜRETİLİR, seçim `replace` ile sorguya yazılır
// (aşağıdaki `sekmeSec`). `/announcements` VE `/announcements/new` YİNE AYNI
// bileşeni (bu dosyanın default export'u) render eder, yalnız başlangıç
// sekmesi farklıdır (routes/announcements/new.tsx ince sarmalayıcı,
// `baslangicSekme="olustur"` geçer — rota KORUNUR, derin bağlantı kırılmaz,
// new.tsx'e DOKUNULMADI); başlangıç sekmesindeyken `?sekme=` parametresi
// YAZILMAZ (varsayılan durum sorguyu kirletmez).
//
// Announcements listesi sorgusu YALNIZ Pano/İncele sekmeleri aktifken `enabled` (Oluştur sekmesinde
// hiç atılmaz — new.tsx'in eski "hiçbir şeyi bloklamaz" davranışı KORUNUR,
// aksi halde /announcements/new'e doğrudan gelen bir kullanıcı gereksiz bir
// ağ çağrısı + olası yükleniyor/hata durumuyla karşılaşırdı).
// G93-B-2 (C1) — announcements/components/sekme-cubugu.tsx `DuyuruSekmeId`
// birleşimini dışa aktarır ama TÜRETİLMİŞ kimlik dizisini (transport'un
// `SERVIS_SEKME_KIMLIKLERI`si gibi) dışa aktarmaz — atom dosyasına
// DOKUNULMADAN yerel bir liste tanımlanır (`?sekme=` doğrulaması için).
const DUYURU_SEKME_KIMLIKLERI: readonly DuyuruSekmeId[] = ['pano', 'olustur', 'incele'];

export interface AnnouncementsPageProps {
  baslangicSekme?: DuyuruSekmeId;
}

export default function AnnouncementsPage({ baslangicSekme = 'pano' }: AnnouncementsPageProps) {
  const { organization } = useOrganization();
  const { locations, activeLocationId } = useLocations();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const orgId = organization?.organizationId;

  // G93-B-2 (C1) — transport/index.tsx/attendance/alerts.tsx'teki
  // AYNI kalıp: ayrı bir useState + senkron useEffect YOK, `sekme` doğrudan
  // `useSearchParams`'tan TÜRETİLİR; geçersiz/tanınmayan değer sessizce
  // `baslangicSekme`ye düşer (index rotasında 'pano', new.tsx'te 'olustur').
  // Y4-5a — kalkan sekmelerin eski yer imleri (`?sekme=analitik` vb.) de bu
  // yolla başlangıç sekmesine düşer (`setSearchParams` çağrılmaz).
  const sekmeParam = searchParams.get('sekme');
  const sekme: DuyuruSekmeId =
    sekmeParam && DUYURU_SEKME_KIMLIKLERI.includes(sekmeParam as DuyuruSekmeId)
      ? (sekmeParam as DuyuruSekmeId)
      : baslangicSekme;

  function sekmeSec(next: DuyuruSekmeId) {
    setSearchParams(
      (prev) => {
        if (next === baslangicSekme) prev.delete('sekme');
        else prev.set('sekme', next);
        return prev;
      },
      { replace: true },
    );
  }

  const [deleteTarget, setDeleteTarget] = useState<AnnouncementRow | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [arama, setArama] = useState('');
  const [hedefFiltre, setHedefFiltre] = useState<'tumu' | Audience>('tumu');
  const [bekleyenSablon, setBekleyenSablon] = useState<{ title: string; body: string } | null>(null);

  // G84-B (plan docs/superpowers/plans/2026-09-22-g84-komut-kutusu-
  // genisletme.md §0 K3) — komut kutusu derin bağlantısı (`/announcements?
  // duyuru=<id>`). `routes/staff/index.tsx`in `?personel=` kalıbı BİREBİR:
  // başlangıç değeri `useState(() => …)` ile URL'den yakalanır, aşağıdaki
  // efekt parametreyi `replace` ile hemen SİLER — bileşen REMOUNT OLMADAN
  // (aynı ekrandayken komut kutusundan ikinci bir duyuru seçilse de) çalışır.
  // `vurguSayaci` — PersonelListesi/G74 dersi AYNEN: `vurguluId` AYNI duyuru
  // için ikinci seçimde DEĞİŞMEZ (parametre ilk okuyuşta silinir), sayaç
  // olmadan sönmüş vurgu bir daha hiç yeniden tetiklenmezdi.
  const [vurguluId, setVurguluId] = useState<string | undefined>(() => searchParams.get('duyuru') ?? undefined);
  const [vurguSayaci, setVurguSayaci] = useState(0);

  useEffect(() => {
    const d = searchParams.get('duyuru');
    if (!d) return;
    setVurguluId(d);
    setVurguSayaci((n) => n + 1);
    // Komut kutusundan seçilen duyuru yalnız Pano sekmesinde render edilir —
    // kullanıcı 'incele' sekmesindeyken komut kutusundan bir duyuru seçerse
    // vurgu hiçbir zaman görünmezdi (o sekme kendi seçili duyurusunu ayrı
    // `selectedId`/`seciliDuyuru` state'inden okur). G93-B-2 — `duyuru`
    // parametresinin silinmesi VE Pano'ya dönüş TEK `setSearchParams`
    // çağrısında yapılır (aynı tick'te iki AYRI setSearchParams çağrısı
    // YASAK — ikincisi birinciyi ezerdi, yalnız sonuncusu kazanırdı).
    setSearchParams(
      (prev) => {
        prev.delete('duyuru');
        if (baslangicSekme === 'pano') prev.delete('sekme');
        else prev.set('sekme', 'pano');
        return prev;
      },
      { replace: true },
    );
  }, [searchParams, setSearchParams, baslangicSekme]);

  // ── Komut kutusu vurgusu — PersonelListesi (features/staff-members/
  // components/personel-listesi.tsx) kalıbı AYNEN: `vurguluId` doluyken
  // ilgili satır 3 sn `aria-current` + halka taşır, sonra kendiliğinden
  // kalkar; görünüme kaydırma AYRI bir efekttedir (satır DOM'a bağlandıktan
  // SONRA çalışması gerekir).
  const [vurgulu, setVurgulu] = useState(vurguluId);
  const vurguluSatirRef = useRef<HTMLLIElement | null>(null);

  useEffect(() => {
    setVurgulu(vurguluId);
    if (!vurguluId) return;
    const zamanlayici = setTimeout(() => setVurgulu(undefined), 3000);
    return () => clearTimeout(zamanlayici);
  }, [vurguluId, vurguSayaci]);

  useEffect(() => {
    if (!vurgulu) return;
    vurguluSatirRef.current?.scrollIntoView?.({ block: 'center' });
  }, [vurgulu, vurguSayaci]);

  const query = useQuery({
    queryKey: announcementKeys.list(orgId ?? 'yok', kampusAnahtari(activeLocationId)),
    queryFn: () => fetchAnnouncements(orgId as string, undefined, kampusFiltresi(activeLocationId)),
    enabled: Boolean(orgId) && (sekme === 'pano' || sekme === 'incele'),
  });

  const classesQuery = useQuery({
    queryKey: classKeys.list(orgId ?? 'yok'),
    queryFn: () => fetchClasses(orgId as string),
    enabled: Boolean(orgId) && sekme === 'olustur',
  });
  const classOptions = classesQuery.data ?? [];

  const form = useForm<AnnouncementInput>({
    // routes/announcements/new.tsx'in (Görev 9) AYNI Resolver-cast gerekçesi:
    // announcementSchema'daki `classIds` INPUT/OUTPUT tip ayrışması.
    resolver: zodResolver(announcementSchema) as Resolver<AnnouncementInput>,
    defaultValues: { title: '', body: '', audience: 'all', classIds: [] },
  });
  const audience = useWatch({ control: form.control, name: 'audience' });
  const formBaslik = useWatch({ control: form.control, name: 'title' });
  const formIcerik = useWatch({ control: form.control, name: 'body' });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteAnnouncement(orgId as string, id),
    onSuccess: () => {
      toast.success(ANNOUNCEMENTS_METIN.sil.basarili);
      if (orgId) void queryClient.invalidateQueries({ queryKey: announcementKeys.list(orgId) });
      setDeleteTarget(null);
    },
    onError: (error: unknown) => {
      toast.error(mapAnnouncementError(error));
      setDeleteTarget(null);
    },
  });

  const createMutation = useMutation({
    mutationFn: (values: AnnouncementInput) => createAnnouncement(orgId as string, values),
    onSuccess: () => {
      toast.success(ANNOUNCEMENTS_METIN.form.basarili);
      if (orgId) void queryClient.invalidateQueries({ queryKey: announcementKeys.list(orgId) });
      form.reset({ title: '', body: '', audience: 'all', classIds: [] });
      // Görev 9'dan devralınan davranış (BİREBİR KORUNUR — announcements-new.
      // test.tsx "listeye dönülür" testi): /announcements/new'e doğrudan
      // gelindiyse bu GERÇEK bir rota değişikliği; /announcements'ta Oluştur
      // sekmesinden ulaşıldıysa `navigate` AYNI yola düşer (no-op) ve sorguyu
      // ZATEN temizler — G93-B-2'den itibaren burada AYRICA bir
      // `setSearchParams`/sekme seçimi ÇAĞRILMAZ (aynı tick'te iki
      // setSearchParams çağrısı YASAK).
      // G93-E (Görev B1b) — `replace: true`: kullanıcı `?sekme=olustur`
      // sorgusundayken (Oluştur sekmesi) geri tuşuna basınca tarayıcı geçmişi
      // artık o sorgulu girdiyi TEKRAR SUNMAZ (aksi halde form gönderildikten
      // sonra "geri" formu yeniden gösterirdi).
      navigate('/announcements', { replace: true });
    },
    onError: (error: unknown) => {
      toast.error(mapAnnouncementError(error));
    },
  });

  const handleSubmit = form.handleSubmit((values) => {
    createMutation.mutate(values);
  });

  // Şablon uygulama — form kirliyse (başlık/içerik zaten dolu) üzerine-yazma
  // confirm'i açılır (brief AYNEN); "kirli" tanımı react-hook-form'un DEFAULT
  // DEĞERE göre isDirty'si DEĞİL, düz boş-mu kontrolü (kullanıcı defaultValue
  // dışına HİÇ dokunmasa bile audience='classes' seçip sonra vazgeçtiği bir
  // ara durumda isDirty yanlış pozitif verebilirdi — title/body'nin KENDİSİ
  // daha güvenilir bir "kirli" göstergesi).
  function sablonUygula(baslik: string, icerik: string) {
    if (form.getValues('title').trim() !== '' || form.getValues('body').trim() !== '') {
      setBekleyenSablon({ title: baslik, body: icerik });
      return;
    }
    form.setValue('title', baslik, { shouldDirty: true });
    form.setValue('body', icerik, { shouldDirty: true });
    toast.success(ANNOUNCEMENTS_METIN.sablon.uygulandi(baslik));
  }

  const duyurular = useMemo(() => query.data ?? [], [query.data]);
  const hedefFiltrelenmis = useMemo(
    () => (hedefFiltre === 'tumu' ? duyurular : duyurular.filter((row) => row.audience === hedefFiltre)),
    [duyurular, hedefFiltre],
  );
  const gorunenler = useMemo(() => {
    const q = arama.trim();
    if (q === '') return hedefFiltrelenmis;
    return hedefFiltrelenmis.filter((row) => duyuruAramaEslesir(row.title, q) || duyuruAramaEslesir(row.body, q));
  }, [hedefFiltrelenmis, arama]);
  const seciliDuyuru = useMemo(() => duyurular.find((row) => row.id === selectedId) ?? null, [duyurular, selectedId]);

  function renderPano() {
    if (query.isPending) {
      return (
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-24 w-full" />
            ))}
          </div>
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      );
    }
    if (query.isError) {
      return (
        <EmptyState
          title={ANNOUNCEMENTS_METIN.hata.baslik}
          description={ANNOUNCEMENTS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{ANNOUNCEMENTS_METIN.hata.tekrarDene}</Button>}
        />
      );
    }
    return (
      <div className="flex flex-col gap-6">
        <IstatistikSeridi rows={duyurular} />

        <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-1">
            <Label htmlFor="duyuru-arama">{ANNOUNCEMENTS_METIN.arama.etiket}</Label>
            <Input
              id="duyuru-arama"
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder={ANNOUNCEMENTS_METIN.arama.yerTutucu}
              aria-label={ANNOUNCEMENTS_METIN.arama.ariaEtiket}
              className="w-64"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="duyuru-hedef-filtre">{ANNOUNCEMENTS_METIN.form.alanlar.audience.etiket}</Label>
            <Select value={hedefFiltre} onValueChange={(v) => setHedefFiltre(v as 'tumu' | Audience)}>
              <SelectTrigger id="duyuru-hedef-filtre" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="tumu">{ANNOUNCEMENTS_METIN.hedefFiltre.tumu}</SelectItem>
                {AUDIENCES.map((value) => (
                  <SelectItem key={value} value={value}>
                    {ANNOUNCEMENTS_METIN.hedef[value]}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </Card>

        {duyurular.length === 0 ? (
          <EmptyState
            title={ANNOUNCEMENTS_METIN.liste.bos.baslik}
            description={ANNOUNCEMENTS_METIN.liste.bos.aciklama}
            action={<Button onClick={() => sekmeSec('olustur')}>{ANNOUNCEMENTS_METIN.liste.yeniDuyuru}</Button>}
          />
        ) : gorunenler.length === 0 ? (
          <EmptyState
            title={ANNOUNCEMENTS_METIN.bosArama.baslik}
            description={ANNOUNCEMENTS_METIN.bosArama.aciklama}
            action={
              <Button
                variant="secondary"
                onClick={() => {
                  setArama('');
                  setHedefFiltre('tumu');
                }}
              >
                {ANNOUNCEMENTS_METIN.bosArama.temizle}
              </Button>
            }
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {gorunenler.map((row) => (
              <li
                key={row.id}
                id={`duyuru-${row.id}`}
                ref={vurgulu === row.id ? vurguluSatirRef : null}
                aria-current={vurgulu === row.id ? 'true' : undefined}
              >
                <Card className={cn('flex flex-col gap-3 p-6', vurgulu === row.id && 'ring-2 ring-natural-accent')}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex flex-col gap-1">
                      <h3 className="text-body font-semibold text-natural-text">{row.title}</h3>
                      <span className="text-caption text-natural-text-muted">
                        {formatDuyuruTarihi(row.publishedAt)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <HedefRozet audience={row.audience} />
                      <Button
                        variant="ghost"
                        size="md"
                        onClick={() => {
                          setSelectedId(row.id);
                          sekmeSec('incele');
                        }}
                      >
                        <Eye size={14} aria-hidden /> {ANNOUNCEMENTS_METIN.panoKart.incele}
                      </Button>
                      <Button variant="ghost" size="md" onClick={() => setDeleteTarget(row)}>
                        {ANNOUNCEMENTS_METIN.liste.silSatir}
                      </Button>
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap text-body text-natural-text-secondary">{row.body}</p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  function renderOlustur() {
    const { alanlar } = ANNOUNCEMENTS_METIN.form;
    return (
      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-4 lg:col-span-2">
            <Card>
              <CardContent className="flex flex-col gap-4 pt-6">
                <FormField control={form.control} name="title" label={alanlar.title.etiket} required>
                  {(field, meta) => (
                    <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                  )}
                </FormField>
                <FormField control={form.control} name="body" label={alanlar.body.etiket} required>
                  {(field, meta) => (
                    <Textarea {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
                  )}
                </FormField>
                <FormField control={form.control} name="audience" label={alanlar.audience.etiket} required>
                  {(field, meta) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        id={meta.id}
                        error={meta.invalid}
                        aria-describedby={meta.describedBy}
                        onBlur={field.onBlur}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {AUDIENCES.map((value) => (
                          <SelectItem key={value} value={value}>
                            {ANNOUNCEMENTS_METIN.hedef[value]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                </FormField>
                {audience === 'classes' ? (
                  <FormField control={form.control} name="classIds" label={alanlar.classIds.etiket} required>
                    {(field, meta) => (
                      <div id={meta.id} className="flex flex-col gap-2" aria-describedby={meta.describedBy}>
                        {classOptions.map((sinif) => {
                          const checkboxId = `${meta.id}-${sinif.id}`;
                          const checked = field.value.includes(sinif.id);
                          return (
                            <div key={sinif.id} className="flex items-center gap-2">
                              <Checkbox
                                id={checkboxId}
                                checked={checked}
                                onCheckedChange={(next) => {
                                  const nextIds =
                                    next === true
                                      ? [...field.value, sinif.id]
                                      : field.value.filter((id) => id !== sinif.id);
                                  field.onChange(nextIds);
                                }}
                              />
                              <Label htmlFor={checkboxId}>{sinif.name}</Label>
                            </div>
                          );
                        })}
                        {classesQuery.isError ? (
                          <div className="flex items-center gap-2">
                            <p className="text-caption text-semantic-danger">{ANNOUNCEMENTS_METIN.form.siniflarHata}</p>
                            <Button
                              type="button"
                              variant="ghost"
                              size="md"
                              onClick={() => void classesQuery.refetch()}
                            >
                              {ANNOUNCEMENTS_METIN.form.siniflarTekrarDene}
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    )}
                  </FormField>
                ) : null}
              </CardContent>
            </Card>

            <Button type="submit" loading={createMutation.isPending} className="self-start">
              {ANNOUNCEMENTS_METIN.form.kaydet}
            </Button>
          </div>

          <div className="lg:col-span-1">
            {orgId ? (
              <SablonKutuphanesi
                orgId={orgId}
                formDegerleri={{ title: formBaslik, body: formIcerik }}
                onUygula={sablonUygula}
              />
            ) : null}
          </div>
        </div>
      </form>
    );
  }

  function renderIncele() {
    if (query.isPending) return <Skeleton className="h-96 w-full" />;
    if (query.isError) {
      return (
        <EmptyState
          title={ANNOUNCEMENTS_METIN.hata.baslik}
          description={ANNOUNCEMENTS_METIN.hata.aciklama}
          action={<Button onClick={() => void query.refetch()}>{ANNOUNCEMENTS_METIN.hata.tekrarDene}</Button>}
        />
      );
    }
    if (duyurular.length === 0) {
      return (
        <EmptyState
          title={ANNOUNCEMENTS_METIN.incele.bos.basliktaHicYok}
          description={ANNOUNCEMENTS_METIN.incele.bos.aciklamaHicYok}
          action={<Button onClick={() => sekmeSec('olustur')}>{ANNOUNCEMENTS_METIN.incele.bos.olusturaGit}</Button>}
        />
      );
    }
    if (!seciliDuyuru) {
      return (
        <EmptyState
          title={ANNOUNCEMENTS_METIN.incele.bos.basliktaSecilmedi}
          description={ANNOUNCEMENTS_METIN.incele.bos.aciklamaSecilmedi}
          action={
            <Button variant="secondary" onClick={() => sekmeSec('pano')}>
              {ANNOUNCEMENTS_METIN.incele.bos.panoyaGit}
            </Button>
          }
        />
      );
    }
    return (
      <YazdirOnizleme
        duyuru={seciliDuyuru}
        orgAdi={organization?.organization.name ?? ''}
        logoUrl={organization?.organization.logoUrl ?? null}
        kampusEtiketi={kampusCiktiEtiketi(locations, activeLocationId)}
      />
    );
  }

  return (
    <PageContainer
      // G93-E (Görev B1b) — PageHeader artık `data-print-baslik` taşır ve
      // print.css'in `:has([data-print-area])` kuralı yazdırma alanı
      // mount'luyken onu gizler (Sonnet-A, Görev A1); ekran-yerel
      // `print:hidden` span'ı bu yüzden GEREKSİZ, düz string başlık yeter.
      title={ANNOUNCEMENTS_METIN.liste.baslik}
      description={ANNOUNCEMENTS_METIN.liste.aciklama}
      actions={
        sekme === 'pano' && duyurular.length > 0 ? (
          <Button onClick={() => sekmeSec('olustur')}>{ANNOUNCEMENTS_METIN.liste.yeniDuyuru}</Button>
        ) : undefined
      }
    >
      <SekmeCubugu aktif={sekme} onSecim={sekmeSec} />

      <div className="pt-2" {...sekmePanelOzellikleri('duyuru', sekme)}>
        {sekme === 'pano' ? renderPano() : null}
        {sekme === 'olustur' ? renderOlustur() : null}
        {sekme === 'incele' ? renderIncele() : null}
      </div>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={ANNOUNCEMENTS_METIN.sil.baslik}
        description={ANNOUNCEMENTS_METIN.sil.aciklama}
        confirmLabel={ANNOUNCEMENTS_METIN.sil.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />

      <ConfirmDialog
        open={bekleyenSablon !== null}
        onOpenChange={(open) => {
          if (!open) setBekleyenSablon(null);
        }}
        title={ANNOUNCEMENTS_METIN.sablon.uzerineYazDialog.baslik}
        description={ANNOUNCEMENTS_METIN.sablon.uzerineYazDialog.aciklama}
        confirmLabel={ANNOUNCEMENTS_METIN.sablon.uzerineYazDialog.onayla}
        onConfirm={() => {
          if (bekleyenSablon) {
            form.setValue('title', bekleyenSablon.title, { shouldDirty: true });
            form.setValue('body', bekleyenSablon.body, { shouldDirty: true });
            toast.success(ANNOUNCEMENTS_METIN.sablon.uygulandi(bekleyenSablon.title));
          }
          setBekleyenSablon(null);
        }}
      />
    </PageContainer>
  );
}

// §9.4 kuralı (BAĞLAYICI, task-9-brief AYNEN) — hedef rozeti (Herkes/Sınıflar/
// Personel) KATEGORİ etiketidir, DURUM değil: semantic Badge (tone) YASAK.
// children/detail.tsx'teki VeliRozet'in AYNI accent-pill deseni (ortak
// sınıflar + app.css @theme "Kategori (accent)" token çiftleri) burada
// EKRAN-YEREL tekrarlanır — yeni bir ui/ komponenti AÇILMAZ (tek tüketici).
const HEDEF_ROZET_SINIFLARI: Record<Audience, string> = {
  all: 'bg-natural-accent/10 text-natural-accent',
  classes: 'bg-accent-purple-bg text-accent-purple',
  staff: 'bg-accent-orange-bg text-accent-orange',
};

function HedefRozet({ audience }: { audience: Audience }) {
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold',
        HEDEF_ROZET_SINIFLARI[audience],
      )}
    >
      {ANNOUNCEMENTS_METIN.hedef[audience]}
    </span>
  );
}
