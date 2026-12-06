# Türkiye İklim ve Afet Risk Haritası (Açık Veri / Ticari Olmayan)

Türkiye (`25.5°D–45.0°D, 35.8°K–42.2°K`) odaklı, ticari olmayan amaçla hazırlanmış, tamamen açık kaynaklı ve sunucusuz (0 USD/ay) çalışabilen iklim, hava-riski ve afet haritası uygulaması.

## Özellikler

- **Harita & 81 İl Arama:** MapLibre GL JS tabanlı interaktif harita, Türkçe karakter duyarsız 81 il ve koordinat araması (`Konya`, `İzmir`, `39.92, 32.85`).
- **Canlı Afet & Çevre Akışları:** AFAD Deprem API, Kandilli (KOERİ), EMSC SeismicPortal, MGM MeteoUYARI, ÇŞİDB Ulusal Hava Kalitesi (SİM) ve Belediye/DSİ baraj doluluk verilerini birleştirir (`AFAD > Kandilli > EMSC`).
- **Haritaya Tıkla → Anlık Konum Risk Raporu:** Open-Meteo'nun ticari olmayan ücretsiz API'leri üzerinden:
  - 7 günlük **ECMWF / ICON** hava tahmini (sıcaklık, yağış, rüzgâr hamlesi)
  - **Copernicus CAMS** hava kalitesi (`European AQI`, `PM2.5`, `PM10`, `NO₂`, `O₃`)
  - **Copernicus GloFAS** nehir taşkın debisi ve medyan oranı
  - R2'de COG dosyası tanımlı katmanlarda `geotiff.js` ile piksel değeri okuma
- **Uydu Katmanları (Doğrudan Çalışır):** NASA GIBS üzerinden MODIS Terra TrueColor ve VIIRS aktif termal anomali katmanları.
- **GDAL / PMTiles Veri Hattı:** ESHM20 (Deprem), WRI Aqueduct 4.0 & Floods, NASA CMIP6, Copernicus DEM ve Zemin Çökmesi (*Subsidence*) veri setlerini Türkiye'ye kırpıp Cloudflare R2'ye yüklemeye hazır scriptler.

## Hızlı Başlangıç

```bash
npm install
npm run dev
```

Canlı deprem, MGM uyarı, hava istasyonu ve baraj verilerini yerel olarak güncellemek için:

```bash
npm run data:live
```

## GDAL & PMTiles Katman Üretimi (Türkiye Kırpma)

Gereksinimler: `gdal` (`gdalwarp`, `gdaldem`, `gdal_translate`, `gdaladdo`), `go-pmtiles` (`pmtiles`), `tippecanoe`.

1. **Türkiye Vektör Altlık Haritası (Protomaps):**
   ```bash
   chmod +x pipeline/*.sh
   ./pipeline/extract_basemap.sh 20260401
   ```
2. **Raster Risk Katmanı (COG + Renkli PMTiles):**
   ```bash
   ./pipeline/build_raster_layer.sh eshm20_pga.tif eshm20_pga_tr pipeline/palettes/seismic_pga.txt
   ```
3. **Vektör Katman (ör. WRI Aqueduct 4.0):**
   ```bash
   ./pipeline/build_vector_layer.sh aqueduct40.gpkg aqueduct_water_stress_tr water_stress
   ```
4. Üretilen `dist_layers/` klasörünü **Cloudflare R2**'ye yükleyin, `pipeline/r2-cors.json` CORS ayarını uygulayın ve `.env` dosyasında `VITE_R2_BASE_URL` değerini tanımlayın.

## Lisans ve Yasal Uyarı

- Kullanılan tüm veri setleri `CC BY 4.0`, `CC0`, `ODbL` veya ilgili kurumun açık kamu lisansı altındadır. Uygulama içindeki **Veri Kaynakları & Lisanslar** penceresinden tam liste görüntülenebilir.
- **Önemli:** Bu uygulama resmi erken uyarı sistemi değildir; resmi kararlar için **AFAD** ve **MGM** duyuruları esas alınmalıdır.
