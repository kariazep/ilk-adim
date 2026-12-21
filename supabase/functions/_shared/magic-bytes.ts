// v1.1 sertleştirme paketi Görev 5 — magic-byte (dosya-imzası) doğrulaması:
// content_type/uzantı BEYANI (istemciden veya EF'in kendi türetiminden) tek
// başına yeterli DEĞİLDİR — finalize'da nesnenin ilk baytları GERÇEK dosya
// imzasıyla karşılaştırılır (D3 final takip görevi). `manage-media` VE
// `manage-child-documents`'ın finalize akışları TARAFINDAN ORTAK kullanılır
// (_shared klasörü zaten VARDI — brief'in "varsa oraya tek kopya" kuralı).
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';

function asciiAt(b: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...b.slice(start, end));
}

// Ham mime → imza kontrolcüsü. Beyaz liste dışı bir mime (çağıranın kendi
// türetimi zaten bir beyaz listeye TABİ olduğundan normalde buraya
// düşmemeli) fail-closed'dır (aşağıdaki `magicByteGecerli`).
const MAGIC_IMZALAR: Record<string, (b: Uint8Array) => boolean> = {
  'image/jpeg': (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff,
  'image/png': (b) =>
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a,
  'image/webp': (b) => asciiAt(b, 0, 4) === 'RIFF' && asciiAt(b, 8, 12) === 'WEBP',
  'video/mp4': (b) => asciiAt(b, 4, 8) === 'ftyp',
  'video/webm': (b) => b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3,
  'application/pdf': (b) => asciiAt(b, 0, 5) === '%PDF-',
};

// Nesnenin ilk 32 baytını (Range isteğiyle, TÜM dosyayı indirmeden) okuyup
// beyan edilen ham mime'ın gerçek imzasıyla karşılaştırır. `contentType`
// beyaz-liste dışıysa (`MAGIC_IMZALAR`de yoksa) veya imzalı URL/fetch/Range
// başarısızsa fail-closed (`false`) döner — çağıran bunu `gecersiz_girdi`ye
// çevirip nesneyi SİLER (brief'in remove+err telafi kalıbı).
export async function magicByteGecerli(
  serviceClient: SupabaseClient,
  bucket: string,
  objectPath: string,
  contentType: string,
): Promise<boolean> {
  const kontrol = MAGIC_IMZALAR[contentType];
  if (!kontrol) return false; // beyaz-liste dışı → fail-closed
  const { data: signed, error } = await serviceClient.storage.from(bucket).createSignedUrl(objectPath, 60);
  if (error || !signed?.signedUrl) return false;
  const resp = await fetch(signed.signedUrl, { headers: { Range: 'bytes=0-31' } });
  if (!resp.ok) return false;
  const bytes = new Uint8Array(await resp.arrayBuffer());
  return bytes.length >= 8 && kontrol(bytes);
}
