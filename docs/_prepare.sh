#!/usr/bin/env bash
# Run before Jekyll locally, just as in the Guides workflow.
# Keep the dashboard as the single source of the SVG, gait and fonts.
set -eu
cd "$(dirname "$0")/.."
dest=docs/assets/harbor
mkdir -p docs/_includes/harbor "$dest"/{css,images,fonts}
cp static/template/delivery-{colors,panda}.tpl docs/_includes/harbor/
cp static/css/{delivery,harbor-base}.css "$dest/css/"
cp static/images/{delivery-bay,delivery-light,delivery-pier,icons}.svg "$dest/images/"
cp static/fonts/{dm-sans,fraunces}-{latin.woff2,latin-ext.woff2,OFL.txt} "$dest/fonts/"
cp static/pwa/icon-192.png "$dest/"
