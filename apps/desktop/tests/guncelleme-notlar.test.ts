// Sürüm notlarının düz metne çevrilmesi (Y8-5 kartı GN-7; G5, L5): etiketler ve betik / biçem içerikleri atılır,
// HTML varlıkları çözülür, satır sonları korunur, en çok 4 000 karakter; dizi girdide yalnız en yeni sürümün notu.
import { describe, expect, it } from 'vitest';
import { notlariDuzMetneCevir } from '../src/cekirdek/guncelleme/notlar.ts';

describe('notlariDuzMetneCevir (GN-7)', () => {
  it('GN-7 — etiketler atılır, metin kalır', () => {
    expect(notlariDuzMetneCevir('<p>Yeni <b>özellik</b> geldi</p>')).toBe('Yeni özellik geldi');
    expect(notlariDuzMetneCevir('<a href="x" onclick="kotu()">bağlantı</a>')).toBe('bağlantı');
  });

  it('GN-7 — <script> ve <style> içeriği de atılır (büyük harf, öznitelik ve kapanmamış etiket dahil)', () => {
    expect(notlariDuzMetneCevir('Önce<script>alert(1)</script> sonra')).toBe('Önce sonra');
    expect(notlariDuzMetneCevir('A<SCRIPT type="x">kotu()</SCRIPT >B')).toBe('AB');
    expect(notlariDuzMetneCevir('A<style>p{color:red}</style>B')).toBe('AB');
    expect(notlariDuzMetneCevir('A<script>kapanmayan betik')).toBe('A');
  });

  it('GN-7 — &amp; &lt; &gt; &quot; &#39; &#x27; &nbsp; çözülür; çözülen < etiket sayılmaz', () => {
    expect(notlariDuzMetneCevir('a &amp; b &lt;c&gt; &quot;d&quot; &#39;e&#39; &#x27;f&#x27;')).toBe(
      `a & b <c> "d" 'e' 'f'`,
    );
    expect(notlariDuzMetneCevir('x&nbsp;y')).toBe('x y');
    expect(notlariDuzMetneCevir('&lt;script&gt;alert(1)&lt;/script&gt;')).toBe('<script>alert(1)</script>');
    expect(notlariDuzMetneCevir('&amp;lt;')).toBe('&lt;');
  });

  it('GN-7 — satır sonları korunur; <br> ve paragraf sonu satır sonu olur; fazla boş satır teke iner', () => {
    expect(notlariDuzMetneCevir('Birinci satır\nİkinci satır')).toBe('Birinci satır\nİkinci satır');
    expect(notlariDuzMetneCevir('a\r\nb')).toBe('a\nb');
    expect(notlariDuzMetneCevir('a<br>b<br/>c')).toBe('a\nb\nc');
    expect(notlariDuzMetneCevir('<p>a</p><p>b</p>')).toBe('a\nb');
    expect(notlariDuzMetneCevir('<ul><li>bir</li><li>iki</li></ul>')).toBe('bir\niki');
    expect(notlariDuzMetneCevir('a\n\n\n\nb')).toBe('a\n\nb');
  });

  it('GN-7 — 4 000 karakterde kesilir', () => {
    const uzun = 'ç'.repeat(5000);
    const sonuc = notlariDuzMetneCevir(uzun);
    expect(sonuc).toHaveLength(4000);
    expect(notlariDuzMetneCevir('a'.repeat(4000))).toHaveLength(4000);
  });

  it('GN-7 — dizi girdide yalnız en yeni sürümün notu alınır (sıra ne olursa olsun)', () => {
    const notlar = [
      { version: '0.9.1', note: '<p>eski</p>' },
      { version: '0.9.3', note: '<p>en yeni</p>' },
      { version: '0.9.2', note: '<p>orta</p>' },
    ];
    expect(notlariDuzMetneCevir(notlar)).toBe('en yeni');
    expect(notlariDuzMetneCevir([{ version: '0.9.10', note: 'on' }, { version: '0.9.9', note: 'dokuz' }])).toBe('on');
    expect(notlariDuzMetneCevir([{ version: '1.0.0', note: null }])).toBeNull();
    expect(notlariDuzMetneCevir([])).toBeNull();
  });

  it('GN-7 — boş, yalnız etiket, yalnız boşluk, sayı, null, undefined, nesne → null', () => {
    for (const bos of ['', '   ', '<p></p>', '<script>x()</script>', '<br>\n<br>', 42, null, undefined, {}, true]) {
      expect(notlariDuzMetneCevir(bos)).toBeNull();
    }
  });
});
