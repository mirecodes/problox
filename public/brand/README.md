# Fuelblox brand assets

Montserrat ExtraBold Italic, with U, B and O redrawn as rounded rectangles: the font's own 11.3° slant, widths and stroke weights (vertical 0.198em, horizontal 0.15em), with continuous (squircle) corners whose inner curve sits inside the outer one.
All letters are outlined paths, so the files render the same without the font installed.

| File | Use |
|---|---|
| `fuelblox-wordmark-on-light.svg` | Wordmark for light backgrounds (ink `#0f1116`) |
| `fuelblox-wordmark-on-dark.svg` | Wordmark for dark backgrounds (`#f3f4f6`) |
| `fuelblox-wordmark-reversed.svg` | White wordmark inside a black rounded block |
| `fuelblox-wordmark-gradient.svg` | Dawn-fire gradient wordmark (gold → orange → red → crimson) |
| `fuelblox-icon-dark.svg` | Square app icon, dark tile |
| `fuelblox-icon-light.svg` | Square app icon, light tile |
| `png/*.png` | Transparent PNG exports (wordmarks 2000 px wide, icons 1024 px) |

The icon SVGs animate: the gradient inside the O turns once every 12 s (SVG `animateTransform`, works in browsers including inside `<img>`). The PNGs are a still frame — use them where animation isn't supported (app stores, favicons, social images).

Gradient colours — dark: `#ffc53d #ff8a1f #ff4a2e #e8215a` · light: `#f5a400 #f26a0d #e3341f #c4174c`.
