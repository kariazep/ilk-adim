import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, ChevronDown, ChevronUp, Phone, Mail, Save, Users } from 'lucide-react';
import { SHIFT_VALUES, type WeekdayKey, type ShiftValue } from '@shared/staff-members';
import { maskeleTelefon, maskeleEposta } from '@shared/mask';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { EmptyState } from '../../../components/ui/empty-state';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { MaskeliDeger } from '../../../components/ui/maskeli-deger';
import { cn } from '../../../lib/cn';
import { logPiiView } from '../../privacy/reveal-api';
import { MASKELEME_METIN } from '../../privacy/reveal-messages';
import { usePersonelPaketi } from '../../data-export/use-personel-paketi';
import { PersonelVeriPaketiEylemi } from '../../data-export/components/personel-veri-paketi-eylemi';
import { useOrganization } from '../../../hooks/use-organization';
import {
  staffKeys,
  saveStaffMember,
  archiveStaffMember,
  filterStaffRows,
  fullWeeklyShifts,
  diffWeeklyShifts,
  toPersonelInput,
  type StaffMemberRow,
} from '../api';
import { STAFF_MEMBERS_METIN, personelRolEtiket, vardiyaEtiket, mapPersonelError, GUN_SIRASI, GUN_ETIKETLERI } from '../messages';
import type { TodayLeaveEntry } from './bugun-izinli-karti';
import { useLocations } from '../../../hooks/use-locations';
import { kampusKolonuGorunur } from '../../locations/filter';
// G20 Faz 5A — routes/classes/index.tsx'te yazılan (Faz 4C) AYNI accent pill
// bileşeni yeniden kullanılır — yeni bir ui/ bileşeni AÇILMADI.
import { KampusRozeti } from '../../../routes/classes';

// features/staff-members/components/personel-listesi.tsx — "Personel
// Listesi" kartı (eski uygulama, silindi — StaffSection.tsx :399-564 klonu: arama + satır + genişlet →
// 5-gün vardiya grid'i). Kaynağın İKİ ayrı eylemi ("Pasifleştir/Aktifleştir"
// onaysız Power-buton + "Sil" onaylı GERÇEK silme) burada TEK bir durum-bazlı
// eyleme birleşti — messages.ts:liste yorumuna bkz. (G2'nin RPC yüzeyinde
// hard-delete YOK).
export interface PersonelListesiProps {
  orgId: string;
  rows: StaffMemberRow[];
  leaves?: TodayLeaveEntry[];
  /** Komut kutusu derin bağlantısı (`/staff?personel=<id>`, G73-A) — dolu
   * geldiğinde ilgili satır 3 sn boyunca vurgulanır ve görünüme kaydırılır. */
  vurguluId?: string;
  /** G74 — aynı personel ikinci kez seçildiğinde vurguyu YENİDEN tetikleyen
   * sayaç. `?personel=` parametresi ilk okuyuşta silindiğinden (routes/staff/
   * index.tsx) ikinci seçim `vurguluId`yi DEĞİŞTİRMEZ; StaffPage her okuyuşta
   * bu sayacı artırır, efektler `[vurguluId, vurguSayaci]`ya bağlıdır. */
  vurguSayaci?: number;
  /** G93-F-2 — boş roster (`rows.length === 0`) `EmptyState` eyleminin
   * tetiği. Route (`staff/index.tsx`) bunu Sheet'i açan `setFormAcik(true)`
   * ile bağlar; verilmezse düğme HİÇ render edilmez — F Dalgası'nın forma
   * taşıdığı Sheet'i artık DOĞRUDAN açar. */
  onEkle?: () => void;
}

export function PersonelListesi({ orgId, rows, leaves = [], vurguluId, vurguSayaci = 0, onEkle }: PersonelListesiProps) {
  const queryClient = useQueryClient();
  // G69-C/B — veri paketi eylemi (satır eylem grubu). `orgId` prop ZATEN var
  // (organizationId için `useOrganization` GEREKMEZ), okul adı içinse
  // `useOrganization` yalnız `organization.name` okumak için çağrılır.
  const { organization } = useOrganization();
  const veriPaketi = usePersonelPaketi(orgId, organization?.organization.name ?? '');
  const { locations, activeLocationId } = useLocations();
  const kampusGorunur = kampusKolonuGorunur(locations, activeLocationId);
  const kampusAdi = new Map(locations.map((l) => [l.id, l.name] as const));
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [shiftDraft, setShiftDraft] = useState<Record<WeekdayKey, ShiftValue> | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<StaffMemberRow | null>(null);

  // ── Komut kutusu vurgusu (G73-A) — `vurguluId` doluyken satır 3 sn ring +
  // `aria-current` taşır, sonra kendiliğinden kalkar; ilgili satır görünüme
  // kaydırılır (jsdom'da `scrollIntoView` olmayabilir — isteğe bağlı zincir).
  const [vurgulu, setVurgulu] = useState(vurguluId);
  const vurguluSatirRef = useRef<HTMLLIElement | null>(null);

  // `vurguluId` prop'u DEĞİŞTİĞİNDE (bileşen yeniden MOUNT OLMADAN) `vurgulu`
  // state'ini senkronlar. G73-A düzeltme turu 1 bulgusu: yalnız mount'ta
  // okuyan `useState(vurguluId)` başlatıcısı, kullanıcı ZATEN /staff
  // ekranındayken komut kutusundan yeni bir personel seçtiğinde
  // (`navigate('/staff?personel=s2')`) çalışmıyordu — bu efekt o durumda da
  // vurguyu günceller.
  // G74 — `vurguSayaci` bağımlılığı: `vurguluId` AYNI kalsa da (ikinci
  // seçim aynı personeliyse) sayaç artınca bu efekt yine çalışır ve vurguyu
  // yeniden başlatır (aksi halde sönmüş vurgu bir daha hiç tetiklenmezdi).
  useEffect(() => {
    setVurgulu(vurguluId);
    if (!vurguluId) return;
    const zamanlayici = setTimeout(() => setVurgulu(undefined), 3000);
    return () => clearTimeout(zamanlayici);
  }, [vurguluId, vurguSayaci]);

  // Görünüme kaydırma AYRI bir efekttedir: `vurgulu` GERÇEKTEN satıra
  // (`vurguluSatirRef`in DOM'a bağlandığı render) yansıdıktan SONRA çalışır.
  // Yukarıdaki efektle BİRLEŞTİRİLSEYDİ, `vurguluId` değişiminde `vurgulu`
  // henüz eski değerdeyken (ref ya eski satırda ya HİÇ bağlı değilken)
  // çağrılırdı — mount'ta İLK render zaten `vurgulu`yu doğru başlattığı için
  // bu sırayla sorun görünmezdi, ama sonraki prop değişimlerinde
  // `scrollIntoView` SESSİZCE hiç çalışmazdı (aynı kusurun bir parçası).
  // G74 — `vurguSayaci` bağımlılığı yukarıdaki efektle AYNI gerekçeyle: aynı
  // `vurgulu` değerine yeniden düşen ikinci seçimde de kaydırma tetiklenir.
  useEffect(() => {
    if (!vurgulu) return;
    vurguluSatirRef.current?.scrollIntoView?.({ block: 'center' });
  }, [vurgulu, vurguSayaci]);

  const todayLeaveStaffIds = new Set(leaves.map((l) => l.staffId));
  const filtered = filterStaffRows(rows, search);

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: staffKeys.list(orgId) });
  }

  // gecersiz_durum = başka bir sekmede/kullanıcıda kayıt zaten değişmiş (yarış)
  // — bekleyen-mazeretler.tsx'teki D3 final-fix kalıbı AYNEN: metin "liste
  // güncellendi" DİYORSA gerçekten güncellenmeli.
  function handleError(error: unknown) {
    toast.error(mapPersonelError(error));
    if (error instanceof Error && error.message.includes('gecersiz_durum')) {
      invalidateListe();
    }
  }

  const archiveMutation = useMutation({
    mutationFn: (row: StaffMemberRow) => archiveStaffMember(orgId, row.id),
    onSuccess: () => {
      toast.success(STAFF_MEMBERS_METIN.liste.arsivleOnay.basarili);
      setArchiveTarget(null);
      invalidateListe();
    },
    onError: handleError,
  });

  const reactivateMutation = useMutation({
    mutationFn: (row: StaffMemberRow) => saveStaffMember(orgId, row.id, toPersonelInput(row, { active: true })),
    onSuccess: () => {
      toast.success(STAFF_MEMBERS_METIN.liste.aktifEtBasarili);
      invalidateListe();
    },
    onError: handleError,
  });

  const shiftSaveMutation = useMutation({
    mutationFn: (row: StaffMemberRow) => {
      // handleSaveShift (kaynak :253-260, eski uygulama, silindi) İLE AYNI optimizasyon: yalnız
      // varsayılandan FARKLI günler weeklyShifts'e yazılır (yalnız-istisna-
      // kaydet — FULL-REPLACE payload'ın İÇİNDE, jsonb'nin TÜM anahtarları
      // gönderilir, yalnız weeklyShifts'İN İÇERİĞİ daraltılır).
      const draft = shiftDraft as Record<WeekdayKey, ShiftValue>;
      const weeklyShifts = diffWeeklyShifts(draft, row.defaultShift);
      return saveStaffMember(orgId, row.id, toPersonelInput(row, { weeklyShifts }));
    },
    onSuccess: () => {
      toast.success(STAFF_MEMBERS_METIN.vardiya.basarili);
      setExpandedId(null);
      setShiftDraft(null);
      invalidateListe();
    },
    onError: handleError,
  });

  function handleToggleExpand(row: StaffMemberRow) {
    if (expandedId === row.id) {
      setExpandedId(null);
      setShiftDraft(null);
      return;
    }
    setExpandedId(row.id);
    setShiftDraft(fullWeeklyShifts(row));
  }

  const { liste } = STAFF_MEMBERS_METIN;

  return (
    <Card data-testid="personel-listesi-karti">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <Users size={16} aria-hidden className="text-natural-sage" />
          {liste.baslik}
        </CardTitle>
        <span className="text-caption font-semibold text-natural-text-secondary">
          {liste.sayacEtiket(filtered.length)}
        </span>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="relative">
          <Search aria-hidden className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-natural-text-muted" />
          <Input
            aria-label={liste.aramaEtiket}
            placeholder={liste.aramaYerTutucu}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>

        {rows.length === 0 ? (
          // G93-F-2 — F Dalgası formu bir `Sheet`'e taşıdıktan sonra bu
          // düğme artık DOM'da olmayan bir inline forma kaydırmaya
          // çalışıyordu (ölü düğme); şimdi route'tan gelen `onEkle` İLE
          // AYNI Sheet'i DOĞRUDAN açar; `onEkle` verilmediğinde hiç
          // gösterilmez.
          <EmptyState
            title={liste.bos.baslik}
            description={liste.bos.aciklama}
            action={onEkle ? <Button onClick={onEkle}>{STAFF_MEMBERS_METIN.ekle.baslik}</Button> : undefined}
          />
        ) : filtered.length === 0 ? (
          <p className="py-8 text-center text-body text-natural-text-secondary">{liste.aramaSonucuYok}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {filtered.map((row) => {
              const isExpanded = expandedId === row.id;
              const onLeaveToday = todayLeaveStaffIds.has(row.id);

              return (
                <li
                  key={row.id}
                  data-staff-id={row.id}
                  ref={vurgulu === row.id ? vurguluSatirRef : undefined}
                  aria-current={vurgulu === row.id ? 'true' : undefined}
                  className={cn(
                    'overflow-hidden rounded-2xl border border-natural-border-subtle',
                    vurgulu === row.id && 'ring-2 ring-natural-accent',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        className="size-8 shrink-0 p-0"
                        onClick={() => handleToggleExpand(row)}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? liste.genisletKapat(row.name) : liste.genisletAc(row.name)}
                      >
                        {isExpanded ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />}
                      </Button>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-body font-semibold text-natural-text">
                          <span className="truncate">{row.name}</span>
                          <RolRozeti>{personelRolEtiket(row.role)}</RolRozeti>
                          <Badge tone={row.active ? 'success' : 'neutral'}>
                            {row.active ? liste.aktifRozet : liste.pasifRozet}
                          </Badge>
                          {onLeaveToday ? <Badge tone="warning">{liste.izinliRozet}</Badge> : null}
                          {kampusGorunur && row.locationId && kampusAdi.get(row.locationId) ? (
                            <KampusRozeti>{kampusAdi.get(row.locationId) as string}</KampusRozeti>
                          ) : null}
                        </p>
                        <p className="flex flex-wrap items-center gap-2 text-caption text-natural-text-secondary">
                          <span>
                            {STAFF_MEMBERS_METIN.ekle.alanlar.defaultShift.etiket}: {vardiyaEtiket(row.defaultShift)}
                          </span>
                          {/* G26 Bölüm 2 Görev S4 (c, bulgu #19 ürün kararı) —
                              telefon/e-posta maskeli + reveal görünür
                              (MaskeliDeger, log_pii_view'a 'staff_member'
                              varlık tipiyle iz düşer). */}
                          {row.phone ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone size={10} aria-hidden />
                              <MaskeliDeger
                                maskeli={maskeleTelefon(row.phone)}
                                tam={row.phone}
                                onGoster={() => logPiiView(orgId, 'staff_member', row.id, 'phone')}
                                onHata={() => toast.error(MASKELEME_METIN.hata)}
                                gosterEtiketi={MASKELEME_METIN.goster}
                                gizleEtiketi={MASKELEME_METIN.gizle}
                                gosterAriaLabel={MASKELEME_METIN.gosterAria(liste.alanAdi.telefon, row.name)}
                                gizleAriaLabel={MASKELEME_METIN.gizleAria(liste.alanAdi.telefon, row.name)}
                              />
                            </span>
                          ) : null}
                          {row.email ? (
                            <span className="inline-flex items-center gap-1">
                              <Mail size={10} aria-hidden />
                              <MaskeliDeger
                                maskeli={maskeleEposta(row.email)}
                                tam={row.email}
                                onGoster={() => logPiiView(orgId, 'staff_member', row.id, 'email')}
                                onHata={() => toast.error(MASKELEME_METIN.hata)}
                                gosterEtiketi={MASKELEME_METIN.goster}
                                gizleEtiketi={MASKELEME_METIN.gizle}
                                gosterAriaLabel={MASKELEME_METIN.gosterAria(liste.alanAdi.eposta, row.name)}
                                gizleAriaLabel={MASKELEME_METIN.gizleAria(liste.alanAdi.eposta, row.name)}
                              />
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </div>

                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <PersonelVeriPaketiEylemi
                        personel={{ id: row.id, name: row.name }}
                        onIndir={veriPaketi.indir}
                        indiriliyor={veriPaketi.indiriliyor && veriPaketi.aktifStaffId === row.id}
                      />
                      {row.active ? (
                        <Button type="button" variant="secondary" size="md" onClick={() => setArchiveTarget(row)}>
                          {liste.arsivle}
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          variant="secondary"
                          size="md"
                          loading={reactivateMutation.isPending && reactivateMutation.variables?.id === row.id}
                          onClick={() => reactivateMutation.mutate(row)}
                        >
                          {liste.aktifEt}
                        </Button>
                      )}
                    </div>
                  </div>

                  {isExpanded && shiftDraft ? (
                    <div className="border-t border-natural-border-subtle p-3">
                      <div className="mb-3 flex flex-col gap-0.5">
                        <h4 className="text-caption font-semibold text-natural-sage">
                          {STAFF_MEMBERS_METIN.vardiya.gridBaslik}
                        </h4>
                        <p className="text-caption text-natural-text-muted">{STAFF_MEMBERS_METIN.vardiya.gridAciklama}</p>
                      </div>

                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                        {GUN_SIRASI.map((wd) => (
                          <div key={wd} className="flex flex-col gap-1.5">
                            <Label htmlFor={`vardiya-${row.id}-${wd}`}>{GUN_ETIKETLERI[wd]}</Label>
                            <Select
                              value={shiftDraft[wd]}
                              onValueChange={(value) =>
                                setShiftDraft((prev) => (prev ? { ...prev, [wd]: value as ShiftValue } : prev))
                              }
                            >
                              <SelectTrigger id={`vardiya-${row.id}-${wd}`}>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {SHIFT_VALUES.map((opt) => (
                                  <SelectItem key={opt.slug} value={opt.slug}>
                                    {opt.etiket}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                        ))}
                      </div>

                      <Button
                        type="button"
                        size="md"
                        className="mt-3"
                        loading={shiftSaveMutation.isPending && shiftSaveMutation.variables?.id === row.id}
                        onClick={() => shiftSaveMutation.mutate(row)}
                      >
                        <Save size={13} aria-hidden /> {STAFF_MEMBERS_METIN.vardiya.kaydet}
                      </Button>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <ConfirmDialog
        open={archiveTarget !== null}
        onOpenChange={(open) => {
          if (!open) setArchiveTarget(null);
        }}
        title={liste.arsivleOnay.baslik}
        description={archiveTarget ? liste.arsivleOnay.aciklama(archiveTarget.name) : ''}
        confirmLabel={liste.arsivleOnay.onayla}
        tone="danger"
        loading={archiveMutation.isPending}
        onConfirm={() => {
          if (archiveTarget) archiveMutation.mutate(archiveTarget);
        }}
      />
    </Card>
  );
}

// §9.4 kategori-kimlik ilkesi — rol bir KİMLİK'tir DURUM değil, Badge (tone)
// KULLANILMAZ. 6 rol > 5 accent tonu (app.css) olduğundan her role ayrı ton
// verilemez — tüm roller TEK bir accent tonunu paylaşır, etiketin kendisi
// ayrımı taşır. Ekran-yerel (children/
// detail.tsx:VeliRozet/SaglikRozet İLE AYNI YAGNI ilkesi — tek tüketici).
function RolRozeti({ children }: { children: ReactNode }) {
  return (
    <span className={cn('inline-flex h-6 items-center rounded-lg px-2 text-caption font-semibold', 'bg-natural-accent/10 text-natural-accent')}>
      {children}
    </span>
  );
}
