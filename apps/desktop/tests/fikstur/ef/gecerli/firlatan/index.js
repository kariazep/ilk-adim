/* global Deno */
// ef-kabuk testi: işleyici fırlatır; mesajdaki değer günlüğe GİRMEMELİ.
Deno.serve(async () => {
  throw new TypeError('gizli-ayrinti-ali@ornek.com');
});
