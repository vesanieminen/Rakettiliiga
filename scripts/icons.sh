#!/bin/sh
# Export full-bleed RGB icons. Each platform supplies its own corner mask.
set -eu
mkdir -p public/icons
export_icon() {
  convert docs/icon.png -gravity center -crop "${3}x${3}+0+0" +repage \
    -resize "${1}x${1}" -strip "PNG24:public/icons/volley-$2.png"
}
# The car and ball must fit inside the central 80% diameter safe circle.
export_icon 512 maskable-512 1040
export_icon 512 512 800
export_icon 192 192 800
for size in 180 167 152; do
  export_icon "$size" "apple-$size" 740
done
export_icon 48 favicon 724
