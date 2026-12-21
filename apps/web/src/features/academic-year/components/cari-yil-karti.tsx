import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import { academicYearKeys, saveOrganizationSettings } from '../api';
import { ACADEMIC_YEAR_METIN, mapRolloverError } from '../messages';
import type { CariYil } from '../use-cari-yil';

// features/academic-year/components/cari-yil-karti.tsx — G67-C Görev 2
// (Sonnet-B; plan "Dalga C", spec §4). Org'un cari eğitim yılını gösterir
// (kaynak rozetiyle — `ayar` kaydedilmiş bir değer, `turetilmis` bugünün
// tarihinden hesaplanmış bir varsayılan) ve "Elle değiştir" ile doğrudan
// `save_organization_settings` RPC'sine yazar (`features/classes/components/
// class-form-dialog.tsx`'in okuduğu AYNI ayar — G67-B Görev 2). Sahibi
// (routes/settings/okul/egitim-yili.tsx) `useDevir`in döndürdüğü `cariYil`i
// PROP olarak geçirir — bu bileşen kendi sorgusunu KURMAZ.
const YIL_DESENI = /^[0-9]{4}-[0-9]{4}$/;

export function CariYilKarti({ organizationId, cariYil }: { organizationId: string; cariYil: CariYil }) {
  const M = ACADEMIC_YEAR_METIN.cariYil;
  const queryClient = useQueryClient();
  const [duzenleniyor, setDuzenleniyor] = useState(false);
  const [taslak, setTaslak] = useState('');
  const [onayAcik, setOnayAcik] = useState(false);

  const mutation = useMutation({
    mutationFn: (yil: string) => saveOrganizationSettings(organizationId, yil),
    onSuccess: () => {
      toast.success(M.kaydedildi);
      void queryClient.invalidateQueries({ queryKey: academicYearKeys.settings(organizationId) });
      void queryClient.invalidateQueries({ queryKey: academicYearKeys.all(organizationId) });
      setDuzenleniyor(false);
      setOnayAcik(false);
    },
    onError: (err: unknown) => {
      toast.error(mapRolloverError(err));
      setOnayAcik(false);
    },
  });

  const taslakTrim = taslak.trim();
  const gecerli = YIL_DESENI.test(taslakTrim);

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <CardTitle>{M.etiket}</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-title font-semibold text-natural-text">{cariYil.yil}</span>
            <Badge tone={cariYil.kaynak === 'ayar' ? 'info' : 'neutral'}>
              {cariYil.kaynak === 'ayar' ? M.kaynakAyar : M.kaynakTuretilmis}
            </Badge>
          </div>
        </div>
        {!duzenleniyor ? (
          <Button
            variant="secondary"
            onClick={() => {
              setTaslak(cariYil.yil);
              setDuzenleniyor(true);
            }}
          >
            {M.elleDegistir}
          </Button>
        ) : null}
      </CardHeader>
      {duzenleniyor ? (
        <CardContent className="flex flex-col gap-3">
          <Input
            value={taslak}
            onChange={(e) => setTaslak(e.target.value)}
            aria-label={M.etiket}
            error={taslakTrim !== '' && !gecerli}
            className="max-w-xs"
          />
          {taslakTrim !== '' && !gecerli ? (
            <p role="alert" className="text-caption text-semantic-danger">
              {M.gecersiz}
            </p>
          ) : null}
          <div className="flex gap-2">
            <Button disabled={!gecerli} onClick={() => setOnayAcik(true)}>
              {M.kaydet}
            </Button>
            <Button variant="secondary" onClick={() => setDuzenleniyor(false)}>
              {M.vazgec}
            </Button>
          </div>
        </CardContent>
      ) : null}
      <ConfirmDialog
        open={onayAcik}
        onOpenChange={setOnayAcik}
        title={M.onay.baslik}
        description={M.onay.aciklama(cariYil.yil, taslakTrim)}
        confirmLabel={M.onay.onayla}
        loading={mutation.isPending}
        onConfirm={() => mutation.mutate(taslakTrim)}
      />
    </Card>
  );
}
