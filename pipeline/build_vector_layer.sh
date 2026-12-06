#!/usr/bin/env bash
set -euo pipefail

# Vektör (poligon/çizgi) veri setini Türkiye bbox'ına kırpıp PMTiles'a paketler.
# Gereksinimler: ogr2ogr (GDAL), tippecanoe
#
# Kullanım:
#   ./pipeline/build_vector_layer.sh <girdi.gpkg> <cikti_adi> <layer_name>

if [ "$#" -lt 3 ]; then
  echo "Kullanım: $0 <girdi.gpkg> <cikti_adi> <layer_name>"
  exit 1
fi

INPUT_VEC="$1"
OUT_NAME="$2"
LAYER_ID="$3"

OUT_DIR="dist_layers/layers"
mkdir -p "${OUT_DIR}"
TMP_GEOJSON="dist_layers/${OUT_NAME}.geojson"

echo "[1/2] Türkiye sınırına kırpılıyor..."
ogr2ogr -f GeoJSON -clipsrc 25.5 35.8 45.0 42.2 "${TMP_GEOJSON}" "${INPUT_VEC}"

echo "[2/2] Tippecanoe ile PMTiles üretiliyor..."
tippecanoe -o "${OUT_DIR}/${OUT_NAME}.pmtiles" \
  -Z4 -z11 \
  --drop-densest-as-needed \
  --extend-zooms-if-still-dropping \
  -l "${LAYER_ID}" \
  "${TMP_GEOJSON}"

rm -f "${TMP_GEOJSON}"
echo "Hazır: ${OUT_DIR}/${OUT_NAME}.pmtiles"
