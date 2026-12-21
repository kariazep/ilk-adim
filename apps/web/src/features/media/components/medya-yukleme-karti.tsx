import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Upload } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Checkbox } from '../../../components/ui/checkbox';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../../components/ui/select';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { mediaKeys, yukle, fetchClassChildren, MEDIA_ACCEPT_TYPES } from '../api';
import { MEDIA_METIN, mapMediaError } from '../messages';

// features/media/components/medya-yukleme-karti.tsx — Görev 8 Adım
// 1/2: dosya + başlık + açıklama + hedef radio (tüm sınıf / tek öğrenci) +
// KVKK beyan checkbox + Ekle. Kaynak TeacherMediaGallery'nin "a) Yükleme
// Kartı" bölümü (git show 4ff0a4c:src/components/media/TeacherMediaGallery.tsx)
// — İlkadım ham sınıf çevirisi (kalın font ağırlıkları yarı-kalına, beyaz
// zemin Card yüzey token'ına, ham renk aileleri semantic/accent/natural
// token'larına indirgenir; iki temalı tek zemin — bileşende koyu-tema öneki
// YOK); tek işlevsel fark:
// `saveMediaItem`'ın senkron context çağrısı YERİNE manage-media EF'inin
// request-upload→uploadToSignedUrl→finalize akışı (features/media/api.ts:yukle).
//
// Hedef='tumSinif' — Ekle `beyan` işaretsizken DISABLED (brief AYNEN,
// manage-media EF'in assertConsentOrDeclaration'ı bu path'te declaration
// ZORUNLU kılar). Hedef='tekOgrenci' — Ekle öğrenci SEÇİLİNCE aktif olur;
// beyan checkbox'ı GATE ETMEZ (EF bu path'te consents tablosuna bakar,
// declaration'ı YOK sayar) — riza yoksa finalize `riza_yok` döner, toast'a
// sözlük mesajıyla düşer (onError → mapMediaError).
//
// Düzeltme turu 1/5 (görev incelemesi, Important) — başarı bildirimi ilk
// teslimde `toast.success` idi; brief/envanter kaynağın İNLINE başarı
// bandını (emerald zemin, 4sn otomatik kaybolma) istediğini AÇIKÇA belirtir
// ("başarıda liste invalidate + başarı bandı"). Toast KALDIRILDI (çifte
// bildirim olmasın), yerine kartın İÇİNDE, kaynağın konumuna karşılık gelen
// (form ALANLARININ ÜSTÜNDE) semantic-success token'lı bir bant eklendi —
// hata yolu (`onError`) DEĞİŞMEDİ, o toast'ta kalır (yalnız BAŞARI yolu bu
// bileşenin kendi görsel geri bildirimini taşır, tıpkı kaynakta olduğu gibi).
export interface MedyaYuklemeKartiProps {
  orgId: string;
  classId: string;
}

type Hedef = 'tumSinif' | 'tekOgrenci';

// Kaynağın `setTimeout(() => setUploadSuccess(false), 4000)` süresi AYNEN
// (envanter: "başarı bandı emerald, 4sn").
const BASARI_BANDI_SURESI_MS = 4000;

export function MedyaYuklemeKarti({ orgId, classId }: MedyaYuklemeKartiProps) {
  const queryClient = useQueryClient();
  const { yukleme } = MEDIA_METIN.galeri;

  const [dosya, setDosya] = useState<File | null>(null);
  const [baslik, setBaslik] = useState('');
  const [aciklama, setAciklama] = useState('');
  const [hedef, setHedef] = useState<Hedef>('tumSinif');
  const [hedefOgrenciId, setHedefOgrenciId] = useState('');
  const [beyan, setBeyan] = useState(false);
  const [basariBandiGorunur, setBasariBandiGorunur] = useState(false);
  // setTimeout kimliği — arka arkaya iki başarılı yüklemede ÖNCEKİ zamanlayıcı
  // temizlenip yeni bir 4sn'lik pencere BAŞLATILIR (aksi halde ikinci
  // yüklemenin bandı ilk zamanlayıcı erken tetiklenince YARIM sürede kapanırdı).
  const basariTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Unmount'ta bekleyen zamanlayıcı temizlenir (Düzeltme turu 1/5 talebi
  // AYNEN) — sekmeler arası geçişte bileşen kaldırılırsa setState-on-
  // unmounted-component uyarısı/hayalet zamanlayıcı KALMAZ.
  useEffect(() => {
    return () => {
      if (basariTimeoutRef.current) clearTimeout(basariTimeoutRef.current);
    };
  }, []);

  // Yalnız hedef='tekOgrenci' seçilince sorgulanır — sınıf-geneli akışta
  // gereksiz bir çocuk listesi isteği ATILMAZ.
  const childrenQuery = useQuery({
    queryKey: mediaKeys.classChildren(orgId, classId),
    queryFn: () => fetchClassChildren(orgId, classId),
    enabled: hedef === 'tekOgrenci',
  });
  const children = childrenQuery.data ?? [];

  function resetForm() {
    setDosya(null);
    setBaslik('');
    setAciklama('');
    setHedef('tumSinif');
    setHedefOgrenciId('');
    setBeyan(false);
  }

  const uploadMutation = useMutation({
    mutationFn: () =>
      yukle(
        orgId,
        classId,
        dosya as File,
        hedef === 'tekOgrenci' ? hedefOgrenciId : null,
        beyan,
        beyan,
        baslik.trim(),
        aciklama.trim() || null,
      ),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mediaKeys.list(orgId, classId) });
      resetForm();
      setBasariBandiGorunur(true);
      if (basariTimeoutRef.current) clearTimeout(basariTimeoutRef.current);
      basariTimeoutRef.current = setTimeout(() => setBasariBandiGorunur(false), BASARI_BANDI_SURESI_MS);
    },
    onError: (error: unknown) => {
      toast.error(mapMediaError(error));
    },
  });

  const gonderilebilir =
    dosya !== null &&
    baslik.trim().length > 0 &&
    (hedef === 'tumSinif' ? beyan : hedefOgrenciId !== '') &&
    !uploadMutation.isPending;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <Upload size={16} aria-hidden />
          {yukleme.baslik}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {basariBandiGorunur ? (
          // Kaynak konumu: form alanlarının ÜSTÜNDE, kartın İÇİNDE (Düzeltme
          // turu 1/5) — ham emerald YERİNE semantic-success token'ları;
          // role="status" toast'ın YERİNİ ALAN a11y anonsu sağlar.
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-2xl border border-semantic-success/30 bg-semantic-success-bg px-4 py-2.5"
          >
            <span className="shrink-0 rounded-lg bg-semantic-success/10 p-1.5 text-semantic-success">
              <CheckCircle2 size={13} aria-hidden />
            </span>
            <p className="text-caption font-semibold text-semantic-success">{yukleme.basarili}</p>
          </div>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label>{yukleme.dosyaEtiketi}</Label>
          <div>
            <FileTrigger
              variant="secondary"
              accept={MEDIA_ACCEPT_TYPES.join(',')}
              disabled={uploadMutation.isPending}
              onFileSelect={setDosya}
            >
              {dosya ? yukleme.dosyaSecili(dosya.name) : yukleme.dosyaEtiketi}
            </FileTrigger>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="medya-baslik">{yukleme.baslikEtiketi}</Label>
            <Input
              id="medya-baslik"
              value={baslik}
              onChange={(e) => setBaslik(e.target.value)}
              placeholder={yukleme.baslikYerTutucu}
              maxLength={120}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="medya-aciklama">{yukleme.aciklamaEtiketi}</Label>
            {/* Kaynak (git show 4ff0a4c) açıklama alanını `<input type="text">`
                olarak tanımlıyor (Textarea DEĞİL) — başlık ile AYNI satırda,
                AYNI yükseklikte iki sütunlu grid; Input kullanılır. */}
            <Input id="medya-aciklama" value={aciklama} onChange={(e) => setAciklama(e.target.value)} />
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <Label>{yukleme.hedefEtiketi}</Label>
          <RadioGroup
            value={hedef}
            onValueChange={(value) => setHedef(value as Hedef)}
            className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6"
          >
            <div className="flex items-center gap-2">
              <RadioGroupItem id="medya-hedef-tum-sinif" value="tumSinif" />
              <Label htmlFor="medya-hedef-tum-sinif">{yukleme.hedefTumSinif}</Label>
            </div>
            <div className="flex items-center gap-2">
              <RadioGroupItem id="medya-hedef-tek-ogrenci" value="tekOgrenci" />
              <Label htmlFor="medya-hedef-tek-ogrenci">{yukleme.hedefTekOgrenci}</Label>
            </div>
          </RadioGroup>

          {hedef === 'tekOgrenci' ? (
            <Select value={hedefOgrenciId} onValueChange={setHedefOgrenciId}>
              <SelectTrigger aria-label={yukleme.ogrenciSecEtiket} className="max-w-xs">
                <SelectValue placeholder={yukleme.ogrenciSecEtiket} />
              </SelectTrigger>
              <SelectContent>
                {children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.firstName} {child.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
        </fieldset>

        <div className="flex items-start gap-2.5">
          <Checkbox
            id="medya-kvkk-beyan"
            checked={beyan}
            onCheckedChange={(value) => setBeyan(value === true)}
            className="mt-0.5"
          />
          <Label htmlFor="medya-kvkk-beyan">{yukleme.kvkkBeyan}</Label>
        </div>

        <div>
          {/* Button'ın kendi `loading` durumu (spinner + sr-only "Yükleniyor")
              statik etiketle birlikte çalışır — fees/generate-invoices-dialog.tsx
              `DialogFooter` submit Button'ı İLE AYNI kalıp, metin "Yükleniyor..."ya
              DEĞİŞTİRİLMEZ (Button zaten a11y anonsunu taşıyor). */}
          <Button type="button" onClick={() => uploadMutation.mutate()} disabled={!gonderilebilir} loading={uploadMutation.isPending}>
            {yukleme.paylas}
          </Button>
        </div>

        <p className="text-caption text-natural-text-muted">{yukleme.kvkkNotu}</p>
      </CardContent>
    </Card>
  );
}
