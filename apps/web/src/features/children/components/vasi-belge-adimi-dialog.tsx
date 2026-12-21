import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { toast } from '../../../components/ui/toast';
import { childrenKeys, fetchChildDetail } from '../api';
import { CHILDREN_METIN } from '../messages';
import { VasiBelgeWidget } from './vasi-belge-widget';

// features/children/components/vasi-belge-adimi-dialog.tsx — G22 Faz 5,
// task-5-brief §2: "upsert BAŞARILI + payload'da vasi satırı VAR + o bağın
// document_path'i boşsa, başarı sonrasında belge yükleme adımı sunulur."
// Kayıt (create/edit) upsertChild'dan DÖNEN childId ile açılır — kaydedilen
// payload'ın kendisinde document_path YOK (belge yalnız child_guardians
// satırı VAR OLDUKTAN SONRA, ayrı bir EF ile yüklenebiliyor), bu yüzden
// bileşen KENDİ TAZE fetchChildDetail sorgusunu atıp (routes/children/
// detail.tsx'in ChildDetail.guardians[].courtOrder alanı AYNEN) hangi
// vasi bağının belgesi eksik onu bulur.
//
// "Atlanabilir" (brief AYNEN) — Daha Sonra Yükle çağırana `onDone` ile
// haber verir, çağıran (routes/children/form.tsx) navigasyonu YAPAR. Veri
// geldiğinde eksik YOKSA (ör. edit modunda belge zaten yüklüyse) dialog HİÇ
// GÖSTERİLMEDEN `onDone` tetiklenir — kullanıcı gereksiz bir adımla
// KARŞILAŞMAZ.
export interface VasiBelgeAdimiDialogProps {
  orgId: string;
  childId: string;
  onDone: () => void;
}

export function VasiBelgeAdimiDialog({ orgId, childId, onDone }: VasiBelgeAdimiDialogProps) {
  const B = CHILDREN_METIN.veliler.belgeAdimi;
  const query = useQuery({
    queryKey: childrenKeys.detail(orgId, childId),
    queryFn: () => fetchChildDetail(orgId, childId),
  });

  const eksikVasiler = (query.data?.guardians ?? []).filter(
    (g) => g.relation === 'vasi' && !g.courtOrder?.documentPath,
  );

  // Sorgu hata verirse VEYA veri geldiğinde eksik belge YOKSA adım
  // ANLAMSIZDIR — kullanıcıyı beklemede bırakmadan doğrudan devam edilir
  // (Kararlaştırılmış: her koşulda `onDone` HER ZAMAN çağrılabilir olmalı,
  // atlama bir hata durumu DEĞİL). `calledRef` — `onDone` çağıranda (routes/
  // children/form.tsx) satır-içi bir fonksiyon olabileceğinden (her render
  // YENİ referans) bu efekt birden fazla kez tetiklenebilir; `onDone`'ın
  // EN FAZLA BİR KEZ çağrılmasını garanti eder (navigate()'in tekrar tekrar
  // çağrılıp geçmişi kirletmesini önler — bu repo react-hooks eslint
  // eklentisini KULLANMIYOR, bağımlılık listesi elle seçildi).
  const calledRef = useRef(false);
  useEffect(() => {
    if (calledRef.current) return;
    if (query.isError || (query.isSuccess && eksikVasiler.length === 0)) {
      calledRef.current = true;
      // G28 Adım 5 Kart B · B2 — ASIL KUSUR düzeltmesi: `onDone()` akışı
      // BİREBİR AYNI (adım hâlâ atlanır, navigasyon hâlâ çağıran tarafta) —
      // YALNIZ hata dalı artık SESSİZ DEĞİL, kullanıcı neden atlandığını
      // görür. Boş-durum dalı (eksikVasiler.length===0) BİLİNÇLİ sessiz
      // kalır — o gerçek bir hata DEĞİL, adımın gereksiz olduğu anlamına gelir.
      if (query.isError) {
        toast.error(B.hataAtlandi);
      }
      onDone();
    }
  }, [query.isError, query.isSuccess, eksikVasiler.length, onDone, B.hataAtlandi]);

  if (query.isPending || query.isError || eksikVasiler.length === 0) return null;

  return (
    <Dialog open onOpenChange={(next) => { if (!next) onDone(); }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{B.baslik}</DialogTitle>
          <DialogDescription>{B.aciklama}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          {eksikVasiler.map((g) => (
            <div key={g.guardianId} className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle p-4">
              <span className="text-body font-semibold text-natural-text">{g.fullName}</span>
              <VasiBelgeWidget
                orgId={orgId}
                childGuardianId={g.childGuardianId}
                documentPath={g.courtOrder?.documentPath ?? null}
                onChanged={() => void query.refetch()}
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={onDone}>
            {B.atla}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
