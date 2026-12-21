// features/official-letter/api.ts — Resmî Yazı modalının belge türü birliği.
// Modalın veri çekme yolları (çocuk, evrak, sağlık, aidat) ilgili modüllerin
// kendi api dosyalarındadır; bu dosya yalnız dört belge türünü adlandıran
// `OfficialDocType` birliğini taşır. Birlik BURADA TANIMLANIR (packages/shared'da
// DEĞİL): yalnız bu modül ve tüketicileri kullanır, @shared'a TAŞINMAZ.
// G31 (T4) — dördüncü tür EKLENDİ: 'kvkk_acik_riza' (ıslak imzalı KVKK Açık
// Rıza Formu).
export type OfficialDocType = 'ogrenci_kayit' | 'saglik_bilgi' | 'aidat_makbuzu' | 'kvkk_acik_riza';
