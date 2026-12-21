// apps/web/src/routes/dev/showcase/overlay-section.tsx
// Grup 4a (Görev 10) — Dialog · Sheet · ConfirmDialog. Grup 4b (Görev 11) —
// DropdownMenu · Tooltip · Toast (sonner) eklendi — her katman kendi
// `*Examples` fonksiyonunda, ControlGroup/ExampleCard aynı kalıp
// (teknik-mimari.md §9.3/§9.5). Toaster burada YEREL mount edilir (yalnızca
// bu showcase örneklerini göstermek için) — AppShell (Görev 14) kalıcı tek
// bir `<Toaster/>` mount edecek; iki ayrı rota olduğundan ÇİFT MOUNT değildir.
import { useState } from 'react';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
  DialogClose,
} from '../../../components/ui/dialog';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetBody,
} from '../../../components/ui/sheet';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from '../../../components/ui/dropdown-menu';
import { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider } from '../../../components/ui/tooltip';
import { Toaster, toast } from '../../../components/ui/toast';
import { Button } from '../../../components/ui/button';
import { Label } from '../../../components/ui/label';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import { UI_METIN } from '../../../components/ui/messages';

const ORNEK_BUTON_TOAST = 'Bu bir örnek buton — showcase demosunda gerçek işlem yapılmaz.';

// G113 T3 — uzun içerikli Dialog / Sheet örneklerinin gövde paragrafları: içerik
// görünüm alanından uzun olunca yalnız DialogBody / SheetBody kayar.
const UZUN_ICERIK_MADDELERI = Array.from(
  { length: 14 },
  (_, sira) =>
    `Madde ${sira + 1} — Örnek madde metni. İçerik görünüm alanından uzun olduğunda yalnız bu gövde kayar; başlık ve altlık yerinde kalır.`,
);

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3">{children}</div>
    </div>
  );
}

function DialogExamples() {
  return (
    <ControlGroup title="Dialog — ortalanmış modal (640 px altında alt sayfa)">
      <div className="flex flex-wrap gap-4">
        <ExampleCard title="Form içerikli örnek: yeni öğrenci kaydı">
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm">Yeni Öğrenci Ekle</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Yeni Öğrenci Ekle</DialogTitle>
                <DialogDescription>Kayıt için temel bilgileri girin.</DialogDescription>
              </DialogHeader>
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ovr-cocuk-ad">Ad Soyad</Label>
                  <Input id="ovr-cocuk-ad" placeholder="ör. Ayşe Yılmaz" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="ovr-cocuk-not">Not</Label>
                  <Textarea id="ovr-cocuk-not" placeholder="Varsa özel durum / not" />
                </div>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">{UI_METIN.confirmDialog.vazgec}</Button>
                </DialogClose>
                <Button onClick={() => toast.info(ORNEK_BUTON_TOAST)}>Kaydet</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </ExampleCard>
        {/* G45 Faz 2 Görev 3 — size="lg" örneği: evrak katalog dialogu gibi
            daha geniş içerik için max-w-2xl (varsayılan max-w-md'nin YANINA
            eklendi, yukarıdaki örnek DEĞİŞMEDİ). */}
        <ExampleCard title='size="lg" örneği: daha geniş katalog dialogu'>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="secondary">
                Geniş Dialog Aç
              </Button>
            </DialogTrigger>
            <DialogContent size="lg">
              <DialogHeader>
                <DialogTitle>Evrak Kataloğu</DialogTitle>
                <DialogDescription>
                  Bu dialog size="lg" ile max-w-2xl genişliğinde açılır; daha geniş liste/tablo
                  içeriği için kullanılır.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Kapat</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </ExampleCard>
        {/* G113 T3 — Dialog v2: panel görünüm alanından 2rem kısa bir sütundur;
            uzun içerik DialogBody'de kayar, DialogHeader ve DialogFooter yerinde
            kalır. 640 px altında aynı panel alt sayfa olarak açılır. */}
        <ExampleCard title="Uzun içerik: DialogBody kayar, başlık ve altlık sabit kalır">
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="secondary">
                Uzun İçerikli Dialog Aç
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Kayıt Koşulları</DialogTitle>
                <DialogDescription>Aşağıdaki maddeleri okuyup onaylayın.</DialogDescription>
              </DialogHeader>
              <DialogBody className="flex flex-col gap-3">
                {UZUN_ICERIK_MADDELERI.map((madde) => (
                  <p key={madde} className="text-body text-natural-text-secondary">
                    {madde}
                  </p>
                ))}
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">{UI_METIN.confirmDialog.vazgec}</Button>
                </DialogClose>
                <Button onClick={() => toast.info(ORNEK_BUTON_TOAST)}>Onayla</Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </ExampleCard>
        {/* G113 T5 devri (1b-2 denetimi) — `altSayfa={false}`: panel 640 px altında alt
            sayfaya dönüşmez, iki yanda 16 px boşlukla kalır. Üst çıpalı tüketiciler (komut
            kutusu, okul arama) bu kalıbı `top-24 translate-y-0` ile birlikte kullanır. */}
        <ExampleCard title="altSayfa={false} + top-24 translate-y-0 — üst çıpalı diyalog (640 px altında alta çıpalanmaz)">
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="secondary">
                Üst Çıpalı Dialog Aç
              </Button>
            </DialogTrigger>
            <DialogContent altSayfa={false} className="top-24 translate-y-0">
              <DialogHeader>
                <DialogTitle>Okul Ara</DialogTitle>
                <DialogDescription>Panel üstten çıpalıdır; dar ekranda da alt sayfaya dönüşmez.</DialogDescription>
              </DialogHeader>
              <DialogBody>
                <p className="text-body text-natural-text-secondary">
                  Kısa gövde: arama sonuçları burada listelenir.
                </p>
              </DialogBody>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">{UI_METIN.confirmDialog.vazgec}</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </ExampleCard>
        {/* G113 T5 devri (1b-2 denetimi) — `kapatDugmesi={false}`: sağ üst X çizilmez; kapatma
            eylemi tüketicinin DialogFooter içindeki DialogClose düğmesidir (Esc de kapatır). */}
        <ExampleCard title="kapatDugmesi={false} — sağ üst X yok, kapatma altlıktaki düğmeyle">
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm" variant="secondary">
                Kapatma Düğmesiz Dialog Aç
              </Button>
            </DialogTrigger>
            <DialogContent kapatDugmesi={false}>
              <DialogHeader>
                <DialogTitle>Komut Kutusu</DialogTitle>
                <DialogDescription>
                  Sağ üstte kapatma düğmesi yoktur; panel altlıktaki düğmeyle ya da Esc tuşuyla kapanır.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose asChild>
                  <Button variant="secondary">Kapat</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function SheetExamples() {
  return (
    <ControlGroup title="Sheet — kenardan kayan panel (mobil menü, Görev 14)">
      <div className="flex flex-wrap gap-4">
        <ExampleCard title='side="right" (varsayılan)'>
          <Sheet>
            <SheetTrigger asChild>
              <Button size="sm" variant="secondary">
                Sağdan aç
              </Button>
            </SheetTrigger>
            <SheetContent side="right">
              <SheetHeader>
                <SheetTitle>Gezinme</SheetTitle>
                <SheetDescription>Küçük ekranda ana menü burada açılır.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </ExampleCard>
        <ExampleCard title='side="left"'>
          <Sheet>
            <SheetTrigger asChild>
              <Button size="sm" variant="secondary">
                Soldan aç
              </Button>
            </SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>Filtreler</SheetTitle>
                <SheetDescription>Liste filtrelerini buradan düzenleyin.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </ExampleCard>
        {/* G113 T3 — `size`: sm (varsayılan, w-80) · md (w-full + max-w-md) ·
            lg (w-full + max-w-2xl). Uzun içerik SheetBody'de kayar. */}
        <ExampleCard title='size="md" + SheetBody — form içerikli geniş panel'>
          <Sheet>
            <SheetTrigger asChild>
              <Button size="sm" variant="secondary">
                Geniş Panel Aç
              </Button>
            </SheetTrigger>
            <SheetContent side="right" size="md">
              <SheetHeader>
                <SheetTitle>Öğrenci Filtreleri</SheetTitle>
                <SheetDescription>Liste filtrelerini düzenleyin.</SheetDescription>
              </SheetHeader>
              <SheetBody className="flex flex-col gap-3">
                {UZUN_ICERIK_MADDELERI.map((madde) => (
                  <p key={madde} className="text-body text-natural-text-secondary">
                    {madde}
                  </p>
                ))}
              </SheetBody>
            </SheetContent>
          </Sheet>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function ConfirmDialogExamples() {
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);

  function handleConfirm() {
    setLoading(true);
    // Gerçek akışta Edge Function çağrısı; burada yalnız görsel gecikme.
    window.setTimeout(() => {
      setLoading(false);
      setOpen(false);
    }, 900);
  }

  return (
    <ControlGroup title="ConfirmDialog — tehlikeli eylem onayı">
      <ExampleCard title='§10.3 diliyle: "Öğrenci kaydını sil" senaryosu (tone="danger")'>
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Öğrenci kaydını sil"
          description="Bu işlem geri alınamaz. Öğrencinin tüm kayıt ve devamsızlık geçmişi kalıcı olarak silinecek."
          confirmLabel="Evet, sil"
          tone="danger"
          loading={loading}
          onConfirm={handleConfirm}
          trigger={<Button variant="danger">Kaydı Sil</Button>}
        />
      </ExampleCard>
    </ControlGroup>
  );
}

function DropdownMenuExamples() {
  return (
    <ControlGroup title="DropdownMenu — bağlam menüsü">
      <div className="flex flex-wrap gap-4">
        <ExampleCard title="Satır eylemleri: düzenle / sil (tehlikeli item)">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary">
                İşlemler
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuLabel>Öğrenci Kaydı</DropdownMenuLabel>
              <DropdownMenuItem onSelect={() => toast.info('Düzenle seçildi')}>Düzenle</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => toast.info('Kopyala seçildi')}>Kopyala</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="text-semantic-danger"
                onSelect={() => toast.error('Kaydı sil seçildi')}
              >
                Kaydı Sil
              </DropdownMenuItem>
              <DropdownMenuItem disabled>Arşivle (devre dışı)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </ExampleCard>
      </div>
    </ControlGroup>
  );
}

function TooltipExamples() {
  return (
    <ControlGroup title="Tooltip — kısa yardım metni">
      <TooltipProvider>
        <div className="flex flex-wrap gap-4">
          <ExampleCard title="İkon-buton açıklaması (hover/odak)">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button size="sm" variant="ghost">
                  Devamsızlık kodu
                </Button>
              </TooltipTrigger>
              <TooltipContent>Hastalık, izin veya habersiz devamsızlık kodunu seçin.</TooltipContent>
            </Tooltip>
          </ExampleCard>
        </div>
      </TooltipProvider>
    </ControlGroup>
  );
}

function ToastExamples() {
  return (
    <ControlGroup title="Toast (sonner) — geçici bildirim">
      <ExampleCard title="success / error / info tetikleyicileri">
        <div className="flex flex-wrap gap-3">
          <Button size="sm" onClick={() => toast.success('Kaydedildi')}>
            Başarılı
          </Button>
          <Button size="sm" variant="danger" onClick={() => toast.error('Bir şeyler ters gitti')}>
            Hata
          </Button>
          <Button size="sm" variant="secondary" onClick={() => toast.info('Değişiklikler otomatik kaydedilir')}>
            Bilgi
          </Button>
        </div>
      </ExampleCard>
      {/* Yalnız bu showcase örnekleri için yerel mount — AppShell (Görev 14)
          kalıcı tek mount'u üstlenecek (çift mount YOK, iki ayrı rota). */}
      <Toaster />
    </ControlGroup>
  );
}

export default function OverlaySection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Katmanlar — Dialog · Sheet · ConfirmDialog (Grup 4a) · DropdownMenu · Tooltip · Toast (Grup
        4b) (teknik-mimari.md §9.3/§10.3).
      </p>
      <div className="mt-6">
        <DialogExamples />
        <SheetExamples />
        <ConfirmDialogExamples />
        <DropdownMenuExamples />
        <TooltipExamples />
        <ToastExamples />
      </div>
    </div>
  );
}
