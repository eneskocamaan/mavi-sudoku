# Mavi Sudoku

Mavi temalı, sonsuz bulmacalı bir sudoku oyunu. Tarayıcıda oynanır; iPhone'da Safari → Paylaş → **Ana Ekrana Ekle** ile uygulama gibi açılır ve internetsiz de çalışır.

- Kolay / Orta / Zor, her oyunda yeni rastgele bulmaca (her zaman tek çözümlü)
- Not alma, otomatik kayıt, istatistikler
- Gece (koyu) ve Okyanus (açık) temaları

## Geliştirme

```bash
npm install
npm run dev        # http://localhost:5173
npm run dev:phone  # aynı Wi-Fi'deki telefondan denemek için
npm test
npm run build
```

`main` dalına her push'ta GitHub Actions oyunu test edip GitHub Pages'e yayınlar.
