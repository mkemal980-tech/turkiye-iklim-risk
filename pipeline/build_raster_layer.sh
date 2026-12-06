#!/usr/bin/env bash
set -euo pipefail

# Küresel bir GeoTIFF/NetCDF raster dosyasını Türkiye sınırına kırpıp:
# 1) Tarayıcıdan piksel sorgusu için COG (Cloud Optimized GeoTIFF)
# 2) Harita görselleştirmesi için renkli WebP PMTiles üretir.
#
# Kullanım:
#   ./pipeline/build_raster_layer.sh <girdi.tif> <katman_adi> <palet.txt> [opsiyonel_sinir.geojson]

if [ "$#" -lt 3 ]; then
  echo "Kullanım: $0 <girdi.tif> <katman_adi> <palet.txt> [sinir.geojson]"
  exit 1
fi

INPUT_FILE="$1"
LAYER_NAME="$2"
PALETTE_FILE="$3"
CUTLINE_FILE="${4:-}"

OUT_DIR="dist_layers"
mkdir -p "${OUT_DIR}/cog" "${OUT_DIR}/layers"

COG_OUT="${OUT_DIR}/cog/${LAYER_NAME}.tif"
COLOR_TMP="${OUT_DIR}/${LAYER_NAME}_colored.tif"
MBTILES_TMP="${OUT_DIR}/${LAYER_NAME}.mbtiles"
PMTILES_OUT="${OUT_DIR}/layers/${LAYER_NAME}.pmtiles"

WARP_ARGS=(
  -t_srs EPSG:3857
  -te 25.5 35.8 45.0 42.2
  -te_srs EPSG:4326
  -dstnodata -9999
  -r bilinear
  -of COG
  -co COMPRESS=DEFLATE
  -co BLOCKSIZE=256
  -co OVERVIEWS=IGNORE_EXISTING
)

if [ -n "${CUTLINE_FILE}" ]; then
  WARP_ARGS+=(-cutline "${CUTLINE_FILE}" -crop_to_cutline)
fi

echo "[1/4] Türkiye COG üretiliyor: ${COG_OUT}"
gdalwarp "${WARP_ARGS[@]}" "${INPUT_FILE}" "${COG_OUT}"

echo "[2/4] Renk paleti uygulanıyor: ${PALETTE_FILE}"
gdaldem color-relief "${COG_OUT}" "${PALETTE_FILE}" "${COLOR_TMP}" -alpha

echo "[3/4] MBTiles (WebP) oluşturuluyor..."
gdal_translate -of MBTILES -co TILE_FORMAT=WEBP -co QUALITY=80 "${COLOR_TMP}" "${MBTILES_TMP}"
gdaladdo -r average "${MBTILES_TMP}" 2 4 8 16 32

echo "[4/4] PMTiles'a dönüştürülüyor: ${PMTILES_OUT}"
pmtiles convert "${MBTILES_TMP}" "${PMTILES_OUT}"

rm -f "${COLOR_TMP}" "${MBTILES_TMP}"
echo "Hazır! R2'ye yüklenebilir:"
echo "  - ${COG_OUT}"
echo "  - ${PMTILES_OUT}"
