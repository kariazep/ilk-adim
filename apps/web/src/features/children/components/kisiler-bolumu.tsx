import { useEffect } from 'react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Check, X, Pencil, Trash2 } from 'lucide-react';
import { kisiOnerSchema, type KisiOnerInput } from '@shared/contacts';
import { maskeleTelefon } from '@shared/mask';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { EmptyState } from '../../../components/ui/empty-state';
import { Skeleton } from '../../../components/ui/skeleton';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Checkbox } from '../../../components/ui/checkbox';
import { Label } from '../../../components/ui/label';
import { Textarea } from '../../../components/ui/textarea';
import { toast } from '../../../components/ui/toast';
import {
  contactKeys,
  fetchChildContacts,
  addChildContact,
  updateChildContact,
  deleteChildContact,
  resolveChildContact,
  type ChildContact,
} from '../../contacts/api';
import { CONTACTS_METIN, CONTACT_DURUM_TONE, mapContactsError } from '../../contacts/messages';

// features/children/components/kisiler-bolumu.tsx — Dalga 3 (sağlık & kayıt)
// Görev 18 Adım 2: çocuk detayı "Veliler" sekmesinin GÜNDEN — guardian
// satırlarının (Birincil/Teslim Alabilir/Acil Kişi rozetleri — MEVCUT, bkz.
// routes/children/detail.tsx:VeliRozet) ALTINA eklenen "Kişiler" bölümü.
// G17'nin child_contacts RPC'lerini (add/update/delete/resolve) TAMAMI
// tüketir — `addChildContact` ile DOĞRUDAN onaylı kişi eklenir.
//
// G17 inceleme devri (ZORUNLU iki kural):
// (1) update/delete YALNIZ approved'ta — pending/rejected satırında düzenle/
// sil GÖSTERİLMEZ, yalnız pending'te Onayla/Reddet. (2) RLS status-filtresiz
// döner (staff/teacher) — pending semantic-warning/rejected semantic-danger
// rozetle AÇIKÇA işaretlenir; "Teslim Alabilir" rozeti YALNIZ approved
// satırda (KisiSatiri aşağıda).
export interface KisilerBolumuProps {
  orgId: string;
  childId: string;
}

function bosDegerler(): KisiOnerInput {
  return { name: '', relationship: '', phone: '', canPickup: false };
}

export function KisilerBolumu({ orgId, childId }: KisilerBolumuProps) {
  const queryClient = useQueryClient();
  const { bolum } = CONTACTS_METIN;

  const [ekleAcik, setEkleAcik] = useState(false);
  const [duzenlenenKisi, setDuzenlenenKisi] = useState<ChildContact | null>(null);
  const [silinecekKisi, setSilinecekKisi] = useState<ChildContact | null>(null);
  const [redDialogKisi, setRedDialogKisi] = useState<ChildContact | null>(null);
  const [redNotu, setRedNotu] = useState('');

  const query = useQuery({
    queryKey: contactKeys.list(orgId, childId),
    queryFn: () => fetchChildContacts(orgId, childId),
  });

  // bekleyen-mazeretler.tsx'teki AYNI "prefix ile aile tazele" kalıbı —
  // contactKeys.list/pending'in TAMAMI `['org',orgId,'contacts',...]` ile
  // başlar (devir notu AYNEN: "invalidate contactKeys ailesi").
  function invalidateSonrasi() {
    void queryClient.invalidateQueries({ queryKey: ['org', orgId, 'contacts'] });
  }

  // FİX TURU (Dalga 3 final inceleme, (b)-kategorisi bulgu): gecersiz_durum
  // = kayıt başka bir pencerede zaten değiştirilmiş/çözülmüş (yarış) —
  // hatalar.gecersiz_durum metni "liste güncellendi" DİYORSA DÖRT mutasyonun
  // (ekle/düzenle/kaldır/onayla-reddet) TAMAMI bu durumda listeyi gerçekten
  // tazelemeli, yoksa kullanıcı bayat satırla baş başa kalır.
  function onErrorTazele(error: unknown) {
    toast.error(mapContactsError(error));
    if (error instanceof Error && error.message.includes('gecersiz_durum')) {
      invalidateSonrasi();
    }
  }

  const addMutation = useMutation({
    mutationFn: (values: KisiOnerInput) =>
      addChildContact({
        organizationId: orgId,
        childId,
        name: values.name,
        relationship: values.relationship,
        phone: values.phone,
        canPickup: values.canPickup,
      }),
    onSuccess: () => {
      toast.success(bolum.ekleBasari);
      setEkleAcik(false);
      invalidateSonrasi();
    },
    onError: onErrorTazele,
  });

  const updateMutation = useMutation({
    mutationFn: (values: KisiOnerInput) => {
      if (!duzenlenenKisi) return Promise.reject(new Error('gecersiz_girdi'));
      return updateChildContact({
        organizationId: orgId,
        contactId: duzenlenenKisi.id,
        childId,
        name: values.name,
        relationship: values.relationship,
        phone: values.phone,
        canPickup: values.canPickup,
      });
    },
    onSuccess: () => {
      toast.success(bolum.duzenleBasari);
      setDuzenlenenKisi(null);
      invalidateSonrasi();
    },
    onError: onErrorTazele,
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteChildContact(orgId, silinecekKisi ? silinecekKisi.id : ''),
    onSuccess: () => {
      toast.success(bolum.silOnay.basari);
      setSilinecekKisi(null);
      invalidateSonrasi();
    },
    onError: onErrorTazele,
  });

  const resolveMutation = useMutation({
    mutationFn: (input: { contactId: string; approve: boolean; note: string | null }) =>
      resolveChildContact({ organizationId: orgId, contactId: input.contactId, approve: input.approve, note: input.note }),
    onSuccess: (_data, variables) => {
      toast.success(variables.approve ? bolum.basari.onaylandi : bolum.basari.reddedildi);
      setRedDialogKisi(null);
      setRedNotu('');
      invalidateSonrasi();
    },
    onError: onErrorTazele,
  });

  const kisiler = query.data ?? [];
  const onayli = kisiler.filter((k) => k.status === 'approved');
  const bekleyen = kisiler.filter((k) => k.status === 'pending');
  const reddedilen = kisiler.filter((k) => k.status === 'rejected');

  return (
    <Card data-testid="kisiler-bolumu">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <CardTitle className="font-display font-bold">{bolum.baslik}</CardTitle>
          <p className="text-caption text-natural-text-muted">{bolum.altbaslik}</p>
        </div>
        <Button type="button" size="sm" onClick={() => setEkleAcik(true)}>
          <UserPlus size={14} aria-hidden /> {bolum.ekleButonu}
        </Button>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {query.isPending ? (
          <div className="flex flex-col gap-2" data-testid="kisiler-bolumu-iskelet">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : query.isError ? (
          <EmptyState
            title={CONTACTS_METIN.hata.baslik}
            description={CONTACTS_METIN.hata.aciklama}
            action={<Button onClick={() => void query.refetch()}>{CONTACTS_METIN.hata.tekrarDene}</Button>}
          />
        ) : kisiler.length === 0 ? (
          <EmptyState title={bolum.bos.baslik} description={bolum.bos.aciklama} />
        ) : (
          <>
            {onayli.length > 0 ? (
              <div className="flex flex-col gap-2" data-testid="kisiler-bolumu-onayli">
                {onayli.map((kisi) => (
                  <KisiSatiri
                    key={kisi.id}
                    kisi={kisi}
                    aksiyonlar={
                      <>
                        <Button type="button" variant="secondary" size="sm" onClick={() => setDuzenlenenKisi(kisi)}>
                          <Pencil size={12} aria-hidden /> {bolum.duzenleButonu}
                        </Button>
                        <Button type="button" variant="dangerSecondary" size="sm" onClick={() => setSilinecekKisi(kisi)}>
                          <Trash2 size={12} aria-hidden /> {bolum.silButonu}
                        </Button>
                      </>
                    }
                  />
                ))}
              </div>
            ) : null}

            {bekleyen.length > 0 ? (
              <div className="flex flex-col gap-2 border-t border-natural-border-subtle pt-4" data-testid="kisiler-bolumu-bekleyen">
                <p className="text-caption font-semibold text-natural-text-muted">
                  {bolum.bekleyenBaslik}
                </p>
                {bekleyen.map((kisi) => (
                  <KisiSatiri
                    key={kisi.id}
                    kisi={kisi}
                    aksiyonlar={
                      <>
                        <Button
                          type="button"
                          size="sm"
                          loading={
                            resolveMutation.isPending &&
                            resolveMutation.variables?.contactId === kisi.id &&
                            resolveMutation.variables?.approve
                          }
                          onClick={() => resolveMutation.mutate({ contactId: kisi.id, approve: true, note: null })}
                        >
                          <Check size={12} aria-hidden /> {bolum.onayla}
                        </Button>
                        <Button
                          type="button"
                          variant="dangerSecondary"
                          size="sm"
                          onClick={() => {
                            setRedNotu('');
                            setRedDialogKisi(kisi);
                          }}
                        >
                          <X size={12} aria-hidden /> {bolum.reddet}
                        </Button>
                      </>
                    }
                  />
                ))}
              </div>
            ) : null}

            {reddedilen.length > 0 ? (
              <div className="flex flex-col gap-2 border-t border-natural-border-subtle pt-4" data-testid="kisiler-bolumu-reddedilen">
                <p className="text-caption font-semibold text-natural-text-muted">
                  {bolum.reddedilenBaslik}
                </p>
                {reddedilen.map((kisi) => (
                  <KisiSatiri key={kisi.id} kisi={kisi} />
                ))}
              </div>
            ) : null}
          </>
        )}
      </CardContent>

      <KisiFormDialog
        open={ekleAcik}
        onOpenChange={setEkleAcik}
        title={bolum.ekleBasligi}
        defaultValues={bosDegerler()}
        submitLabel={bolum.ekleButonu}
        loading={addMutation.isPending}
        onSubmit={(values) => addMutation.mutate(values)}
      />
      <KisiFormDialog
        open={duzenlenenKisi !== null}
        onOpenChange={(open) => {
          if (!open) setDuzenlenenKisi(null);
        }}
        title={bolum.duzenleBasligi}
        defaultValues={
          duzenlenenKisi
            ? {
                name: duzenlenenKisi.name,
                relationship: duzenlenenKisi.relationship,
                phone: duzenlenenKisi.phone,
                canPickup: duzenlenenKisi.canPickup,
              }
            : bosDegerler()
        }
        submitLabel={bolum.kaydet}
        loading={updateMutation.isPending}
        onSubmit={(values) => updateMutation.mutate(values)}
      />
      <ConfirmDialog
        open={silinecekKisi !== null}
        onOpenChange={(open) => {
          if (!open) setSilinecekKisi(null);
        }}
        title={bolum.silOnay.baslik}
        description={bolum.silOnay.aciklama}
        confirmLabel={bolum.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => deleteMutation.mutate()}
      />

      {/* Red notu AlertDialog — bekleyen-mazeretler.tsx'teki redDialog İLE
          AYNI kalıp: ConfirmDialog KULLANILMAZ (metin girişi barındırır),
          ham Dialog parçalarıyla kurulur; onay butonu red notu BOŞKEN
          disabled (gerçek kapı yine RPC'de). */}
      <Dialog
        open={redDialogKisi !== null}
        onOpenChange={(open) => {
          if (!open) setRedDialogKisi(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{bolum.redDialog.baslik}</DialogTitle>
            <DialogDescription>{bolum.redDialog.aciklama}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="kisi-red-notu" required>
              {bolum.redDialog.notEtiketi}
            </Label>
            <Textarea id="kisi-red-notu" value={redNotu} onChange={(e) => setRedNotu(e.target.value)} rows={3} />
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="secondary">
                {bolum.iptal}
              </Button>
            </DialogClose>
            <Button
              type="button"
              variant="danger"
              disabled={redNotu.trim() === ''}
              loading={resolveMutation.isPending && resolveMutation.variables?.approve === false}
              onClick={() => {
                if (!redDialogKisi) return;
                resolveMutation.mutate({ contactId: redDialogKisi.id, approve: false, note: redNotu.trim() });
              }}
            >
              {bolum.redDialog.onaylaButonu}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

interface KisiSatiriProps {
  kisi: ChildContact;
  aksiyonlar?: ReactNode;
}

// Ortak satır — onaylı/bekleyen/reddedilen ÜÇ listenin TAMAMI bunu kullanır;
// yalnız `aksiyonlar` prop'u değişir (reddedilen'de HİÇ aksiyon YOK — terminal
// durum, ne düzenlenebilir ne resolve edilebilir).
function KisiSatiri({ kisi, aksiyonlar }: KisiSatiriProps) {
  return (
    <div
      data-testid="kisiler-bolumu-satiri"
      className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-natural-border-subtle p-3"
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-body font-semibold text-natural-text">{kisi.name}</p>
          <YakinlikRozet>{kisi.relationship}</YakinlikRozet>
          {/* G17 devir kuralı #2 AYNEN: "Teslim Alabilir" rozeti YALNIZ
              approved satırda — teacher/personel pending/rejected bir kaydı
              teslim yetkili SANMAMALI. */}
          {kisi.status === 'approved' && kisi.canPickup ? (
            <Badge tone="success">{CONTACTS_METIN.teslimAlabilir}</Badge>
          ) : null}
          {kisi.status !== 'approved' ? (
            <Badge tone={CONTACT_DURUM_TONE[kisi.status]}>{CONTACTS_METIN.durum[kisi.status]}</Badge>
          ) : null}
        </div>
        {/* G26 Bölüm 2 Görev S4 (d) — bulgu #17: reddedilen kayıt TERMİNAL
            (`KisiSatiri`'nın "Ortak satır" başlık yorumu AYNEN: "ne düzenlenir ne resolve edilir"),
            reveal YOK — düz maskeli metin. approved/pending TAM telefon
            (mevcut operasyonel akış: onaylı teslim/acil arama, bekleyen
            kayıt inceleme İÇİN tam görünürlük GEREKLİ, DEĞİŞMEDİ). */}
        <p className="text-caption text-natural-text-muted">
          {kisi.status === 'rejected' ? maskeleTelefon(kisi.phone) : kisi.phone}
        </p>
        {kisi.status === 'rejected' && kisi.resolutionNote ? (
          <p className="mt-1 text-caption text-semantic-danger">
            {CONTACTS_METIN.taleplerim.redNotuEtiketi}: {kisi.resolutionNote}
          </p>
        ) : null}
      </div>
      {aksiyonlar ? <div className="flex shrink-0 gap-2">{aksiyonlar}</div> : null}
    </div>
  );
}

// routes/children/detail.tsx:VeliRozet İLE AYNI gerekçe (§9.4 kategori-kimlik
// ilkesi) — kisiler-karti.tsx:YakinlikRozet İLE AYNI ton (accent-pink),
// ekran-yerel olarak TEKRAR tanımlanır (YAGNI, ortak bir ui/ komponenti
// AÇILMAZ — iki dosyanın tek tüketicisi kendi VeliRozet/SaglikRozet'i
// zaten AYNI şekilde tekrarlıyor).
function YakinlikRozet({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-lg bg-accent-pink-bg px-2 text-caption font-semibold text-accent-pink">
      {children}
    </span>
  );
}

interface KisiFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  defaultValues: KisiOnerInput;
  submitLabel: string;
  loading: boolean;
  onSubmit: (values: KisiOnerInput) => void;
}

// Ekle/Düzenle İKİ dialog da AYNI form gövdesini paylaşır (yalnız başlık/
// defaultValues/submit hedefi farklı) — kisiOnerSchema (veli önerisiyle
// BİREBİR aynı girdi sözleşmesi) doğrulaması. Form native <form> İÇİNDE
// DEĞİL (ConfirmDialog/bekleyen-mazeretler.tsx'teki AYNI ilke: Dialog
// içindeki Button'lar açık onClick ile tetiklenir, type=submit tuzağı YOK) —
// `form.handleSubmit(onSubmit)()` doğrudan çağrılır.
function KisiFormDialog({ open, onOpenChange, title, defaultValues, submitLabel, loading, onSubmit }: KisiFormDialogProps) {
  const form = useForm<KisiOnerInput>({
    resolver: zodResolver(kisiOnerSchema) as Resolver<KisiOnerInput>,
    defaultValues,
  });

  // Dialog `open` state'iyle KONTROLLÜ (her açılışta REMOUNT edilmiyor) —
  // farklı bir kayıt düzenlemeye geçilince (duzenlenenKisi değişince) form
  // YENİ defaultValues'a senkronize edilmeli.
  useEffect(() => {
    if (open) form.reset(defaultValues);
    // defaultValues her render'da YENİ referans (bosDegerler()/inline nesne,
    // çağıranda: `KisilerBolumu`'nun iki `KisiFormDialog` kullanımı) — deps'e eklenirse dialog AÇIKKEN her ebeveyn
    // yeniden render'ında form kullanıcının yazdığını SİLERDİ; yalnız `open`
    // bayrağına (false→true) tepki verilir.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- defaultValues her render'da yeni referans (bosDegerler()/inline nesne); deps'e eklenirse dialog açıkken her render'da form.reset kullanıcının girdisini siler — yalnız open geçişinde çalışması istenir.
  }, [open, form]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{CONTACTS_METIN.bolum.formAciklamasi}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <FormField control={form.control} name="name" label={CONTACTS_METIN.alanlar.name.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField
            control={form.control}
            name="relationship"
            label={CONTACTS_METIN.alanlar.relationship.etiket}
            required
          >
            {(field, meta) => (
              <Input {...field} id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="phone" label={CONTACTS_METIN.alanlar.phone.etiket} required>
            {(field, meta) => (
              <Input {...field} id={meta.id} type="tel" error={meta.invalid} aria-describedby={meta.describedBy} />
            )}
          </FormField>
          <FormField control={form.control} name="canPickup" label={CONTACTS_METIN.alanlar.canPickup.etiket}>
            {(field, meta) => (
              <div className="flex h-11 items-center gap-2">
                <Checkbox
                  id={meta.id}
                  checked={field.value}
                  onCheckedChange={(checked) => field.onChange(checked === true)}
                />
              </div>
            )}
          </FormField>
        </div>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {CONTACTS_METIN.bolum.iptal}
            </Button>
          </DialogClose>
          <Button type="button" loading={loading} onClick={() => void form.handleSubmit(onSubmit)()}>
            {submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
