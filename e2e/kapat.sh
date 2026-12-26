#!/usr/bin/env bash
# calistir.sh'ın açık bıraktığı veritabanını (deneme verisiyle) ve simülatörü kapatır.
set -euo pipefail
source "$(dirname "${BASH_SOURCE[0]}")/ortak.sh"

if [[ -d "$YEREL" ]]; then sb stop --no-backup >/dev/null 2>&1 || dur 'Yerel Supabase kapanmadı; Docker açık mı?'; fi
CIHAZ="$(cihaz_no)"
if [[ -n "$CIHAZ" ]]; then xcrun simctl shutdown "$CIHAZ" 2>/dev/null || true; fi
echo 'Kapatıldı.'
