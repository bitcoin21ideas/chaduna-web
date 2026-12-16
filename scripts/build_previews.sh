#!/bin/sh
# Generate the sizes used by the gallery and Winyl. Keep hand-cropped sources intact.
set -eu
cd "$(dirname "$0")/../assets/img"
mkdir -p previews

encode_sizes() {
    source_file=$1
    name=$(basename "$source_file" .webp)
    shift
    for width in "$@"; do
        cwebp -quiet -preset photo -q 82 -m 6 -sharp_yuv -resize "$width" 0 \
            "$source_file" -o "previews/$name-$width.webp"
    done
}

encode_sizes food/all-dishes-thumb.webp 400 800
for photo in food/selection-thumb.webp food/bruschettas-thumb.webp food/*/*-thumb.webp; do
    encode_sizes "$photo" 400 600
done

for art in events/*.webp; do
    encode_sizes "$art" 320 640 960
done
cwebp -quiet -lossless -m 6 -resize 192 0 logos/chaduna-white.png -o previews/chaduna-white-192.webp
