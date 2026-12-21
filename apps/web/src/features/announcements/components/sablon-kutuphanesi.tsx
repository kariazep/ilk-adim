import { useId, useState } from 'react';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles, Bookmark, Save, Trash2 } from 'lucide-react';
import {
  HAZIR_SABLONLAR,
  announcementTemplateNameDialogSchema,
  type AnnouncementTemplateNameDialogInput,
} from '@shared/announcement-templates';
import { Tabs, TabsList, TabsTrigger } from '../../../components/ui/tabs';
import { Card } from '../../../components/ui/card';
import { Button } from '../../../components/ui/button';
import { Skeleton } from '../../../components/ui/skeleton';
import { FormField } from '../../../components/ui/form-field';
import { Input } from '../../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { cn } from '../../../lib/cn';
import {
  templateKeys,
  fetchAnnouncementTemplates,
  createAnnouncementTemplate,
  deleteAnnouncementTemplate,
  type AnnouncementTemplateRow,
} from '../api';
import { ANNOUNCEMENTS_METIN, mapTemplateError } from '../messages';

// features/announcements/components/sablon-kutuphanesi.tsx — Görev 13 Adım 1
// (brief AYNEN): "şablon kütüphanesi kategori filtreli, karta tıklayınca form
// dolu ... 'Şablon olarak kaydet' (ad diyalogu → insert; unique ihlali sözlük
// mesajı), Kayıtlı Şablonlarım listesi + sil". İKİ AYRI blok — Görev 12'nin
// dosya başı yorumundaki ayrımla BİREBİR:
//   1. Şablon Kütüphanesi — HAZIR_SABLONLAR (@shared, statik, salt-okunur,
//      8 kayıt, kategori filtreli).
//   2. Kayıtlı Şablonlarım — announcement_templates (DB, org-içi; kurucu ve
//      yönetici SELECT/INSERT/DELETE — UPDATE YOK, brief AYNEN).
// Form-doldurma/üzerine-yazma-confirm mantığı BİLEREK BURADA DEĞİL: bu
// bileşen yalnız `onUygula(baslik, icerik)` çağırır, "form kirli mi" kararını
// react-hook-form örneğini elinde tutan ÇAĞIRAN (routes/announcements/index.tsx)
// verir — tek sorumluluk ayrımı.
const KATEGORI_TUMU = 'Tümü';
const KATEGORILER: string[] = Array.from(new Set(HAZIR_SABLONLAR.map((sablon) => sablon.kategori)));

export interface SablonKutuphanesiProps {
  orgId: string;
  formDegerleri: { title: string; body: string };
  onUygula: (baslik: string, icerik: string) => void;
}

export function SablonKutuphanesi({ orgId, formDegerleri, onUygula }: SablonKutuphanesiProps) {
  const queryClient = useQueryClient();
  const [kategori, setKategori] = useState<string>(KATEGORI_TUMU);
  const [kaydetDialogAcik, setKaydetDialogAcik] = useState(false);
  const [silHedefi, setSilHedefi] = useState<AnnouncementTemplateRow | null>(null);
  // G98 A4 — kategori filtresinin süzülen şablon listesini taşıyan paneline
  // bağ kurar (Radix Tabs'ta TabsContent kullanılmadığından tetikleyicilerin
  // varsayılan bağı var olmayan bir id'ye işaret ediyordu). Bileşen aynı
  // sayfada başka sekme çubuklarıyla bir arada durduğundan id `useId` ile
  // üretilir (statik dize DEĞİL).
  const kategoriPanelId = useId();

  const templatesQuery = useQuery({
    queryKey: templateKeys.list(orgId),
    queryFn: () => fetchAnnouncementTemplates(orgId),
    enabled: Boolean(orgId),
  });

  const kaydetForm = useForm<AnnouncementTemplateNameDialogInput>({
    resolver: zodResolver(announcementTemplateNameDialogSchema) as Resolver<AnnouncementTemplateNameDialogInput>,
    defaultValues: { name: '', category: KATEGORILER[0] ?? '' },
  });

  const kaydetMutation = useMutation({
    mutationFn: (values: AnnouncementTemplateNameDialogInput) =>
      createAnnouncementTemplate(orgId, {
        name: values.name,
        category: values.category,
        title: formDegerleri.title,
        body: formDegerleri.body,
      }),
    onSuccess: () => {
      toast.success(ANNOUNCEMENTS_METIN.sablon.basarili.kaydedildi);
      void queryClient.invalidateQueries({ queryKey: templateKeys.list(orgId) });
      setKaydetDialogAcik(false);
      kaydetForm.reset({ name: '', category: KATEGORILER[0] ?? '' });
    },
    onError: (error: unknown) => {
      toast.error(mapTemplateError(error));
    },
  });

  const silMutation = useMutation({
    mutationFn: (id: string) => deleteAnnouncementTemplate(orgId, id),
    onSuccess: () => {
      toast.success(ANNOUNCEMENTS_METIN.sablon.basarili.silindi);
      void queryClient.invalidateQueries({ queryKey: templateKeys.list(orgId) });
      setSilHedefi(null);
    },
    onError: (error: unknown) => {
      toast.error(mapTemplateError(error));
      setSilHedefi(null);
    },
  });

  const filtrelenmisHazirSablonlar =
    kategori === KATEGORI_TUMU ? HAZIR_SABLONLAR : HAZIR_SABLONLAR.filter((sablon) => sablon.kategori === kategori);

  const formBos = formDegerleri.title.trim() === '' && formDegerleri.body.trim() === '';
  const kayitliSablonlar = templatesQuery.data ?? [];

  return (
    <div className="flex flex-col gap-4">
      {/* 1. Şablon Kütüphanesi — statik, salt-okunur, kategori filtreli. */}
      <Card className="flex flex-col gap-3 p-4">
        <h4 className="flex items-center gap-1.5 text-caption font-semibold text-natural-text">
          <Sparkles size={14} aria-hidden className="text-natural-sage" />
          {ANNOUNCEMENTS_METIN.sablon.kutuphaneBaslik}
        </h4>
        <p className="text-caption text-natural-text-muted">{ANNOUNCEMENTS_METIN.sablon.kutuphaneAciklama}</p>
        <p className="text-caption text-natural-text-muted">{ANNOUNCEMENTS_METIN.sablon.yerTutucuIpucu}</p>

        <Tabs value={kategori} onValueChange={setKategori}>
          <TabsList className="flex-wrap">
            <TabsTrigger value={KATEGORI_TUMU} aria-controls={kategoriPanelId}>
              {ANNOUNCEMENTS_METIN.sablon.kategoriTumu}
            </TabsTrigger>
            {KATEGORILER.map((kat) => (
              <TabsTrigger key={kat} value={kat} aria-controls={kategoriPanelId}>
                {kat}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div id={kategoriPanelId} role="tabpanel" className="grid max-h-64 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
          {filtrelenmisHazirSablonlar.map((sablon) => (
            <button
              key={sablon.baslik}
              type="button"
              onClick={() => onUygula(sablon.baslik, sablon.icerik)}
              className="flex flex-col gap-1 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3 text-left transition-colors hover:border-natural-sage"
            >
              <span className="text-caption font-semibold text-natural-text-muted">{sablon.kategori}</span>
              <span className="text-caption font-semibold text-natural-text">{sablon.baslik}</span>
              <span className="line-clamp-2 text-caption text-natural-text-muted">{sablon.icerik}</span>
            </button>
          ))}
        </div>
      </Card>

      {/* 2. Kayıtlı Şablonlarım — announcement_templates (DB). */}
      <Card className="flex flex-col gap-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="flex items-center gap-1.5 text-caption font-semibold text-natural-text">
            <Bookmark size={14} aria-hidden className="text-natural-sage" />
            {ANNOUNCEMENTS_METIN.sablon.kayitliBaslik}
          </h4>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={formBos}
            aria-disabled={formBos}
            title={formBos ? ANNOUNCEMENTS_METIN.sablon.kaydetBtnAciklama : undefined}
            onClick={() => setKaydetDialogAcik(true)}
          >
            <Save size={14} aria-hidden /> {ANNOUNCEMENTS_METIN.sablon.kaydetBtn}
          </Button>
        </div>
        <p className="text-caption text-natural-text-muted">{ANNOUNCEMENTS_METIN.sablon.kayitliAciklama}</p>

        {templatesQuery.isPending ? (
          <div className="flex flex-col gap-2">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : templatesQuery.isError ? (
          // G28 Adım 5 Kart B · B2 — "dar alan hata kalıbı" (§10.3'e
          // belgelendi): role="alert" (ekran okuyucu ANINDA duyurur) + metin
          // merkezî map*Error'dan (mapTemplateError — statik metin yerine
          // gerçek hatayı yansıtır, "yetkisiz" gibi tanınan durumlarda daha
          // doğru mesaj) + geri dönüşlü işlem için "Tekrar dene".
          <div role="alert" className="flex items-center gap-2">
            <p className="text-caption text-semantic-danger">{mapTemplateError(templatesQuery.error)}</p>
            <Button type="button" variant="ghost" size="sm" onClick={() => void templatesQuery.refetch()}>
              {ANNOUNCEMENTS_METIN.form.siniflarTekrarDene}
            </Button>
          </div>
        ) : kayitliSablonlar.length === 0 ? (
          <p className="py-4 text-center text-caption text-natural-text-muted">{ANNOUNCEMENTS_METIN.sablon.bosKayitli}</p>
        ) : (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {kayitliSablonlar.map((sablon) => (
              <div
                key={sablon.id}
                className="flex flex-col gap-1 rounded-xl border border-natural-border-subtle bg-natural-surface-raised p-3"
              >
                <span className="text-caption font-semibold text-natural-text-muted">{sablon.category}</span>
                <span className="text-caption font-semibold text-natural-text">{sablon.name}</span>
                <span className="line-clamp-2 text-caption text-natural-text-muted">{sablon.title}</span>
                <div className="mt-1 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => onUygula(sablon.title, sablon.body)}
                    className={cn('text-caption font-semibold text-natural-accent hover:text-natural-text')}
                  >
                    {ANNOUNCEMENTS_METIN.sablon.uygulaBtn}
                  </button>
                  <Button variant="ghost" size="sm" onClick={() => setSilHedefi(sablon)}>
                    <Trash2 size={14} aria-hidden /> {ANNOUNCEMENTS_METIN.sablon.silBtn}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Dialog
        open={kaydetDialogAcik}
        onOpenChange={(open) => {
          setKaydetDialogAcik(open);
          if (open) kaydetForm.reset({ name: '', category: KATEGORILER[0] ?? '' });
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{ANNOUNCEMENTS_METIN.sablon.kaydetDialog.baslik}</DialogTitle>
            <DialogDescription>{ANNOUNCEMENTS_METIN.sablon.kaydetDialog.aciklama}</DialogDescription>
          </DialogHeader>
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void kaydetForm.handleSubmit((values) => kaydetMutation.mutate(values))(e);
            }}
          >
            <FormField control={kaydetForm.control} name="name" label={ANNOUNCEMENTS_METIN.sablon.kaydetDialog.adEtiket} required>
              {(field, meta) => (
                <Input
                  {...field}
                  id={meta.id}
                  error={meta.invalid}
                  aria-describedby={meta.describedBy}
                  placeholder={ANNOUNCEMENTS_METIN.sablon.kaydetDialog.adYerTutucu}
                />
              )}
            </FormField>
            <FormField
              control={kaydetForm.control}
              name="category"
              label={ANNOUNCEMENTS_METIN.sablon.kaydetDialog.kategoriEtiket}
              required
            >
              {(field, meta) => (
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id={meta.id} error={meta.invalid} aria-describedby={meta.describedBy} onBlur={field.onBlur}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {KATEGORILER.map((kat) => (
                      <SelectItem key={kat} value={kat}>
                        {kat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>
            <DialogFooter>
              <Button type="submit" loading={kaydetMutation.isPending}>
                {ANNOUNCEMENTS_METIN.sablon.kaydetDialog.kaydetBtn}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={silHedefi !== null}
        onOpenChange={(open) => {
          if (!open) setSilHedefi(null);
        }}
        title={ANNOUNCEMENTS_METIN.sablon.silDialog.baslik}
        description={ANNOUNCEMENTS_METIN.sablon.silDialog.aciklama}
        confirmLabel={ANNOUNCEMENTS_METIN.sablon.silDialog.onayla}
        tone="danger"
        loading={silMutation.isPending}
        onConfirm={() => {
          if (silHedefi) silMutation.mutate(silHedefi.id);
        }}
      />
    </div>
  );
}
