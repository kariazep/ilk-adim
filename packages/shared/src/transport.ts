import { z } from 'zod';
import { CHILD_CONTACT_PHONE_REGEX } from './contacts';
import { TAM_SAYI_HATA, trSayi } from './sayi';
import { UUID_BICIM_REGEX } from './uuid';

// Dalga 4 (operasyon) Görev 6 — service_routes (servis güzergahı) tablosunun
// (supabase/migrations/20260806160000_servis_sema.sql) girdi sözleşmesi.
// Kaynak: git show 4ff0a4c:src/types.ts:351-362 (eski uygulama, silindi — ServiceRoute, İlkadım
// klonu) + ServiceSection.tsx ekle formu (:172-260, eski uygulama, silindi). save_service_route
// RPC'sinin p_data jsonb anahtarlarıyla BİREBİR (camelCase: name/plate/
// phone/capacity/active — G34 Görev D3 sökümünden SONRA `driverStaffId`
// bu listede YOK, bkz. aşağıdaki not) — telefon regex'i @shared/contacts
// (CHILD_CONTACT_PHONE_REGEX) İLE AYNI (personelSchema/kisiOnerSchema emsali
// — tek kaynak, tabloda ayrı ayrı tanımlanmaz). capacity doğrulaması @shared/
// classes classFormSchema/onboarding.ts İLE AYNI kalıp (trSayi(z.number(…).
// int().positive())).
//
// TASARIM KARARI (driverName YOK — migration başlığı TASARIM KARARI 1 İLE
// AYNI gerekçe): kaynağın ServiceRoute.driverName alanı (şoför adının rutin
// üstünde "kesit" kopyası) burada BİLEREK YOK — şoförün güncel adı ekranda
// bir JOIN ile okunur (drivers.name, G21 Faz 5-B köprüsü).
//
// G34 Görev D3 (F16) — eski `driverStaffId` alanı SÖKÜLDÜ (service_routes.
// driver_staff_id kolonu silindi, RPC artık driverId/drivers köprüsünü
// TEK yol olarak kullanır — 20260827160000_g34_sofor_eski_kopru_sokum.sql).
//
// BULGU (Dalga 4 Görev 15 E2E, canlı koşuda yakalandı) — Fix Turu 1
// (incelemeci bulgusu): regex artık `@shared/uuid:UUID_BICIM_REGEX`den TEK
// KAYNAKTAN alınır (bu dosyada kopya TUTULMAZ) — o dosyanın başlık yorumuna
// bkz. tam gerekçe için (zod `.uuid()` RFC4122-katılığı × seed.sql'in elle
// kurulmuş id'leri, ör. Hasan Koç). save_service_route RPC'sinin
// (servis_sema.sql) KENDİ girdi kapısı zaten AYNI gevşek 8-4-4-4-12 hex
// biçimini kullanıyor — istemci doğrulaması SQL kapısıyla BİREBİR hizalı,
// güvenlik sınırı DEĞİŞMEZ (gerçek kapı hep RPC'de).

export const guzergahSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Güzergah adı gerekli')
    .max(120, 'Güzergah adı en fazla 120 karakter olabilir'),
  plate: z
    .string()
    .trim()
    .max(20, 'Plaka en fazla 20 karakter olabilir')
    .optional()
    .or(z.literal('')),
  // G21 Devir kapanışı B ADIM 1 — G20 borcu kapanışı: güzergah oluşturma
  // formuna kampüs alanı. `sofor-form-dialog.tsx`in `locationId` alanıyla
  // AYNI kalıp (opsiyonel, sentinel YOK — boş '' "seçilmedi" anlamına gelir,
  // `save_service_route`'un lokasyon damgası bloğu boş/eksikte `set_location_
  // default` tetiğine veya UPDATE'te `coalesce(v_location_id, location_id)`
  // ile mevcut değeri KORUMAYA düşer, 20260813130000_g21_sofor_rota_entegrasyon.sql:354-368/402).
  locationId: z.string().regex(UUID_BICIM_REGEX, 'Geçerli bir kampüs seçin').optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .regex(CHILD_CONTACT_PHONE_REGEX, 'Geçerli bir telefon girin')
    .optional()
    .or(z.literal('')),
  capacity: trSayi(
    z.number({ error: TAM_SAYI_HATA }).int('Kapasite tam sayı olmalı').positive('Kapasite pozitif olmalı'),
  ).optional(),
  active: z.boolean(),
});

export type GuzergahInput = z.infer<typeof guzergahSchema>;
