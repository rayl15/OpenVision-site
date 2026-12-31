# OpenVision website

The website for [OpenVision](https://github.com/rayl15/OpenVision). Plain HTML, CSS and JavaScript, with no build step.

- `index.html`: home page, with the scrolling 3D story (`scene.js`) and the opening folder (`folder.js`)
- `get.html`: how to install, TestFlight and Android status, supported glasses
- `sponsors.html`: what support pays for, and company sponsors
- `404.html`: shown for missing pages

## Preview

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Changing it

The header and footer are repeated in all four pages, so change them in each one. The 3D models are built in code, so there are no model files. `poses` in `scene.js` sets where everything sits at each step of the story. If a browser can’t show 3D, the page falls back to text.

[three.js](https://threejs.org) r160 is in `assets/three.min.js`, under the MIT License. The font is [Figtree](https://github.com/erikdkennedy/figtree), under the licence in `assets/figtree-OFL.txt`.
