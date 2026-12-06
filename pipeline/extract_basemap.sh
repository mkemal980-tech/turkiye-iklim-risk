#!/usr/bin/env bash
set -euo pipefail

# Protomaps günlük küresel OpenStreetMap paketinden sadece Türkiye'yi keser.
# Gereksinim: go-pmtiles (https://github.com/protomaps/go-pmtiles)
#
# Kullanım:
#   ./pipeline/extract_basemap.sh [YYYYMMDD]

BUILD_DATE="${1:-20260401}"
OUT_DIR="dist_layers"
mkdir -p "${OUT_DIR}"

echo "Protomaps ${BUILD_DATE} paketinden Türkiye (25.5,35.8,45.0,42.2) çıkarılıyor..."
pmtiles extract \
  "https://build.protomaps.com/${BUILD_DATE}.pmtiles" \
  "${OUT_DIR}/turkey-basemap.pmtiles" \
  --bbox=25.5,35.8,45.0,42.2

echo "Hazır: ${OUT_DIR}/turkey-basemap.pmtiles"
