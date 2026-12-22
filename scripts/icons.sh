#!/bin/sh
# Export from the vector master with Inkscape. Leave extra room for Android masks.
set -eu
mkdir -p public/icons
export_icon() {
  inkscape docs/icon.svg --export-area="$3" --export-width="$1" --export-height="$1" \
    --export-png-color-mode=RGB_8 --export-filename="public/icons/$2.png"
}
export_icon 512 maskable-512 0:0:512:512
export_icon 512 icon-512 20:20:492:492
export_icon 192 icon-192 20:20:492:492
export_icon 180 apple-touch-icon 20:20:492:492
export_icon 48 favicon 32:32:480:480
