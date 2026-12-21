// apps/web/src/lib/indir.ts — G109 T1: lib/excel.ts workbookIndir ile lib/csv.ts csvIndir'in ortak indirme ucu.
//
// Blob'u gizli bir <a download> bağlantısıyla tarayıcıya indirtir. `URL.revokeObjectURL`
// tıklamanın hemen ardından EŞZAMANLI çağrılır: çağıranlar (workbookIndir ve testi)
// serbest bırakmayı `await` dönüşünde ölçer, ertelenmiş bir revoke o ölçümde görünmezdi.
// Yalnız tarayıcıda çağrılır (document gerektirir); testler Blob/URL ucunu spy ile aşar.
export function blobIndir(blob: Blob, dosyaAdi: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = dosyaAdi;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
