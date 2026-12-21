// apps/web/src/features/legal/messages.ts — G61 Dalga B. Arayüzde görünen
// hukuki metin sayfası metinleri burada (§10.7 — koda gömülü string yasağı). Hukuki
// metin GÖVDESİ (KVKK aydınlatma/kullanım koşulları içeriği) BU DOSYADA
// DEĞİL — o `metinler.ts`'te (içerik, UI metni değil; ayrı chunk'ta lazy
// yüklenir). Y7-7 — giriş ekranının altbilgisi, onay kutuları, hukuki onay sayfası
// ve giriş sonrası kapı kalktı; yalnız herkese açık /hukuki/* sayfalarının metinleri kaldı.
export const LEGAL_METIN = {
  baslik: {
    platform_aydinlatma: 'Platform Aydınlatma Metni',
    kullanim_kosullari: 'Kullanım Koşulları',
  },
  modal: {
    surum: (s: string) => `Sürüm ${s}`,
    isletmeci: 'İşletmeci',
    iletisim: 'İletişim',
  },
  // G108 (spec §4.7) — herkese açık /hukuki/* sayfalarının (routes/hukuki/metin.tsx)
  // alt bağlantıları. Sayfa başlığı `baslik[tur]`, sürüm satırı `modal.surum` ile ortaktır.
  // Y7-7 — giriş ekranı kalktı: alt bağlantı Genel Durum'a döner.
  sayfa: { digerMetin: 'Diğer metin', anaSayfa: 'Genel Durum’a dön' },
} as const;
