import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Paperclip } from 'lucide-react';
import { Button } from '../../../components/ui/button';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import {
  uploadGuardianDocumentFile,
  signGuardianDocumentView,
  deleteGuardianDocument,
  GUARDIAN_DOCUMENT_ACCEPT_TYPES,
  GUARDIAN_DOCUMENT_MAX_BYTES,
} from '../api';
import { CHILDREN_METIN, mapGuardianDocumentError } from '../messages';

// features/children/components/vasi-belge-widget.tsx — G22 Faz 5: vasi
// mahkeme kararı belgesi için yükle/görüntüle/sil widget'ı. İKİ tüketicisi
// VAR (task-5-brief §2/§3): routes/children/detail.tsx'in Veliler sekmesi
// (mevcut belge — görüntüle/değiştir/sil) VE vasi-belge-adimi-dialog.tsx'in
// kayıt-sonrası adımı (henüz belgesiz — yalnız yükle). Kaynak: evrak-
// matrisi.tsx:EvrakYuklemeWidget'ın AYNI üç-durumlu kalıbı (view-link+
// change), TEK FARK: bu widget SİL de ekliyor (evrak-matrisi'nin "G13/G14
// Produces sözleşmesi silme kapsam dışı" kısıtlaması BURADA yok — children/
// api.ts'in guardian-belge üçlüsü zaten dördüncü bir `delete` fiili taşıyor).
//
// Boyut kontrolü (task-5-brief §0-a bulgu 3) — `uploadGuardianDocumentFile`
// (api.ts) yalnız İÇERİK TÜRÜNÜ doğrular, boyutu UYGULAMAZ (GUARDIAN_DOCUMENT_
// MAX_BYTES sabiti export'lu ama sarmalayıcı okumuyor) — bu yüzden SEÇİM
// ANINDA (mutasyon hiç tetiklenmeden, ağ çağrısı YOK) burada kontrol edilir.
export interface VasiBelgeWidgetProps {
  orgId: string;
  childGuardianId: string;
  documentPath: string | null;
  /** Yükleme/silme başarıyla bittiğinde çağrılır — çağıran kendi verisini
   * (query invalidate/refetch) tazeler; widget'ın KENDİSİ cache'e dokunmaz. */
  onChanged: () => void;
}

export function VasiBelgeWidget({ orgId, childGuardianId, documentPath, onChanged }: VasiBelgeWidgetProps) {
  const B = CHILDREN_METIN.veliler.belge;
  const [goruntuleniyor, setGoruntuleniyor] = useState(false);
  const [silOnayOpen, setSilOnayOpen] = useState(false);

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadGuardianDocumentFile(orgId, childGuardianId, file),
    onSuccess: () => {
      toast.success(B.basariliYukleme);
      onChanged();
    },
    onError: (error: unknown) => toast.error(mapGuardianDocumentError(error)),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteGuardianDocument(documentPath as string),
    onSuccess: () => {
      toast.success(B.basariliSilme);
      setSilOnayOpen(false);
      onChanged();
    },
    onError: (error: unknown) => toast.error(mapGuardianDocumentError(error)),
  });

  async function handleGoruntule() {
    if (!documentPath) return;
    setGoruntuleniyor(true);
    try {
      const url = await signGuardianDocumentView(documentPath);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (error) {
      toast.error(mapGuardianDocumentError(error));
    } finally {
      setGoruntuleniyor(false);
    }
  }

  function handleFileSelect(file: File) {
    // Tip — FileTrigger'ın `accept`i tarayıcı seçiciyi zaten daraltıyor,
    // bu SAVUNMA (sürükle-bırak/tüm-dosyalar geçişi gibi accept'i atlayan
    // yollara karşı) — uploadGuardianDocumentFile'ın KENDİ whitelist
    // kontrolüyle AYNI liste, farklı bir kod ÜRETMEZ (jenerik gecersiz_girdi
    // ile karışmasın diye burada AYRI, tip'e özel mesajla erken kesilir).
    if (!GUARDIAN_DOCUMENT_ACCEPT_TYPES.includes(file.type)) {
      toast.error(B.gecersizTip);
      return;
    }
    if (file.size > GUARDIAN_DOCUMENT_MAX_BYTES) {
      toast.error(B.boyutAsimi);
      return;
    }
    uploadMutation.mutate(file);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {documentPath ? (
        <Button type="button" variant="ghost" size="sm" loading={goruntuleniyor} onClick={() => void handleGoruntule()}>
          {B.goruntule}
        </Button>
      ) : null}
      <FileTrigger
        variant="secondary"
        size="sm"
        accept={GUARDIAN_DOCUMENT_ACCEPT_TYPES.join(',')}
        disabled={uploadMutation.isPending}
        onFileSelect={handleFileSelect}
      >
        <Paperclip size={12} aria-hidden />
        {uploadMutation.isPending ? B.yukleniyor : documentPath ? B.degistir : B.yukle}
      </FileTrigger>
      {documentPath ? (
        <>
          <Button type="button" variant="ghost" size="sm" onClick={() => setSilOnayOpen(true)}>
            {B.sil}
          </Button>
          <ConfirmDialog
            open={silOnayOpen}
            onOpenChange={setSilOnayOpen}
            title={B.silOnayBaslik}
            description={B.silOnayAciklama}
            confirmLabel={B.silOnayButon}
            tone="danger"
            loading={deleteMutation.isPending}
            onConfirm={() => deleteMutation.mutate()}
          />
        </>
      ) : null}
    </div>
  );
}
