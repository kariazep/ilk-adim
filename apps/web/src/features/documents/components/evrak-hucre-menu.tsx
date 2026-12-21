import { useState } from 'react';
import { MoreVertical } from 'lucide-react';
import { belgeDurumSchema } from '@shared/documents';
import { Button } from '../../../components/ui/button';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from '../../../components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../../../components/ui/dialog';
import { Textarea } from '../../../components/ui/textarea';
import { MASAUSTU_METIN } from '../../masaustu/messages';
import { useSaglikKilidi } from '../../masaustu/saglik-kilidi';
import { SAGLIK_RIZASI_TURLERI } from '../../settings/components/evrak-katalog-listesi';
import type { DocumentBelgeHucresi } from '../api';
import { DOCUMENTS_METIN } from '../messages';
import { useDosyaGoruntule } from '../use-dosya-goruntule';

// features/documents/components/evrak-hucre-menu.tsx — G45 Faz 2 Görev 7
// (spec §7 Adım 3). Matris hücresinin menü tetikleyicisi + eylemleri: Onayla
// (yalnız durum==='teslim_edildi' iken etkin), Düzeltme iste (Dialog +
// Textarea — gerekçe @shared/documents:belgeDurumSchema'nın `refine`'ıyla
// doğrulanır, istemci/sunucu AYNI mesaj kaynağı), Onayı kaldır (düzeltme turu
// 1, kontrolör kararı — yalnız durum==='onaylandi' iken GÖRÜNÜR; onaylandi'dan
// geri dönüşün TEK bilinçli yolu, hücreye yanlış tıklamayla KARIŞTIRILMAZ),
// Dosya→Görüntüle (belge.dosyaIzinli && belge.dosyaVar iken render edilir;
// dosyaIzinli=false iken öğe HİÇ render edilmez). Mutasyonun KENDİSİ
// (useMutation + optimistic onMutate) EvrakHucre'de (evrak-matrisi.tsx)
// yaşar — bu bileşen yalnız UI/doğrulama taşır, onOnayla/onDuzeltmeIste/
// onOnayiKaldir çağıranın mutation.mutate'ini tetikler (hook sırası tek
// yerde toplanır). Dosya görüntüleme mantığı — düzeltme turu 1 (Important
// #1) — evrak-satir-detay.tsx İLE PAYLAŞILAN `useDosyaGoruntule` hook'undan
// gelir (önceden bu dosyada VE satir-detay.tsx'te birebir kopyaydı).
export interface EvrakHucreMenuProps {
  isim: string;
  orgId: string;
  childId: string;
  belge: DocumentBelgeHucresi;
  onOnayla: () => void;
  onDuzeltmeIste: (notMetni: string) => void;
  onOnayiKaldir: () => void;
  // G46 Dalga D — kayitFormu.formuHazirla öğesi (KayitFormuModal rotada açılır; Radix öğe
  // seçiminde menü zaten kapanır, bu bileşende dialog YOK — C-2 odak yarışı
  // burada oluşmaz).
  onFormuHazirla?: () => void;
}

const M = DOCUMENTS_METIN.hucreMenu;

export function EvrakHucreMenu({
  isim,
  orgId,
  childId,
  belge,
  onOnayla,
  onDuzeltmeIste,
  onOnayiKaldir,
  onFormuHazirla,
}: EvrakHucreMenuProps) {
  const [duzeltmeOpen, setDuzeltmeOpen] = useState(false);
  const [menuAcik, setMenuAcik] = useState(false);
  const [notMetni, setNotMetni] = useState('');
  const [hata, setHata] = useState<string | null>(null);
  const { goruntuleniyor, goruntule } = useDosyaGoruntule(orgId, childId, belge.docType);
  // Y7-1 kartı G14 — sağlık taramasında disk şifrelemesi kapalıyken "Görüntüle" yerine tek satırlık kilit metni
  // (etkisiz öğe); kilit yanıtı gelene dek ikisi de yok. Durum eylemleri ("Onayla" …) kilitten etkilenmez.
  const { yukleniyor, kilitli } = useSaglikKilidi();
  const saglikKapali = SAGLIK_RIZASI_TURLERI.includes(belge.docType) && (kilitli || yukleniyor);

  function handleDuzeltmeAc() {
    setNotMetni('');
    setHata(null);
    setDuzeltmeOpen(true);
  }

  // G59 C-2 — dialog hangi yoldan kapanırsa kapansın (Gönder, Vazgeç, Escape,
  // overlay) menü de kapanır. `onSelect`'teki preventDefault BİLİNÇLİ kalır:
  // Radix menüsü öğe seçiminde kapanıp odağı trigger'a döndürür, aynı tikte
  // açılan Dialog'un odak tuzağıyla yarışırdı; menüyü açık tutup dialog
  // kapanışında BİRLİKTE kapatmak bu yarışı ortadan kaldırır.
  function handleDialogOpenChange(acik: boolean) {
    setDuzeltmeOpen(acik);
    if (!acik) setMenuAcik(false);
  }

  function handleGonder() {
    const sonuc = belgeDurumSchema.safeParse({ docType: belge.docType, durum: 'duzeltme_istendi', notMetni });
    if (!sonuc.success) {
      setHata(sonuc.error.issues[0]?.message ?? DOCUMENTS_METIN.hatalar.bilinmeyen);
      return;
    }
    onDuzeltmeIste(sonuc.data.notMetni as string);
    handleDialogOpenChange(false);
  }

  const menuEtiket = DOCUMENTS_METIN.tablo.hucreMenuEtiket(isim, belge.kisaEtiket);

  return (
    <>
      <DropdownMenu open={menuAcik} onOpenChange={setMenuAcik}>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="md"
            aria-label={menuEtiket}
            title={menuEtiket}
          >
            <MoreVertical size={16} aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {onFormuHazirla ? (
            <DropdownMenuItem onSelect={onFormuHazirla}>{DOCUMENTS_METIN.kayitFormu.formuHazirla}</DropdownMenuItem>
          ) : null}
          <DropdownMenuItem disabled={belge.durum !== 'teslim_edildi'} onSelect={onOnayla}>
            {M.onayla}
          </DropdownMenuItem>
          {/* Kontrolör kararı (düzeltme turu 1) — onaylandi'dan geri dönüşün
              TEK bilinçli yolu; hücreye tıklama artık bu durumda ETKİSİZ
              (evrak-matrisi.tsx:handleToggle). Yalnız durum==='onaylandi'
              iken GÖRÜNÜR (disabled değil — menüde hiç yok, kafa karıştırmaz). */}
          {belge.durum === 'onaylandi' ? (
            <DropdownMenuItem onSelect={onOnayiKaldir}>{M.onayiKaldir}</DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            onSelect={(e) => {
              e.preventDefault();
              handleDuzeltmeAc();
            }}
          >
            {M.duzeltmeIste}
          </DropdownMenuItem>
          {belge.dosyaIzinli && belge.dosyaVar && saglikKapali ? (
            kilitli ? <DropdownMenuItem disabled>{MASAUSTU_METIN.diskSifreleme.secenekKilitli}</DropdownMenuItem> : null
          ) : belge.dosyaIzinli && belge.dosyaVar ? (
            <DropdownMenuItem
              disabled={goruntuleniyor}
              onSelect={(e) => {
                e.preventDefault();
                void goruntule().then(() => setMenuAcik(false));
              }}
            >
              {DOCUMENTS_METIN.yukleme.goruntule}
            </DropdownMenuItem>
          ) : null}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={duzeltmeOpen} onOpenChange={handleDialogOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{M.duzeltmeBaslik}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Textarea
              value={notMetni}
              onChange={(e) => setNotMetni(e.target.value)}
              placeholder={M.notYerTutucu}
              aria-label={M.duzeltmeBaslik}
              error={Boolean(hata)}
            />
            {/* G45 Faz 3 Görev 2 (K-G45-12) — KVKK sınırı: bu not artık
                VELİYE gösterilir; personel bu uyarıyı görür. */}
            <p className="text-caption text-natural-text-muted">{M.duzeltmeNotuUyari}</p>
            {hata ? <p className="text-caption text-semantic-danger">{hata}</p> : null}
          </div>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => handleDialogOpenChange(false)}>
              {M.vazgec}
            </Button>
            <Button type="button" onClick={handleGonder}>
              {M.gonder}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
