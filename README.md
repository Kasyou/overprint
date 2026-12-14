# Overprint

**A two-ink print studio.**

Turn any image into a riso-style two-ink print: halftone or dither, two inks overprinting on paper, a little off-registration, a little grain. Then export a high-resolution PNG.

[**Open Overprint →**](https://kasyou.github.io/overprint/) &nbsp;·&nbsp; [Report an issue](https://github.com/Kasyou/overprint/issues)

![Overprint, a pink and blue two-ink landscape print](preview.png)

## The idea

A two-colour risograph print is a small act of translation: a photograph becomes two screens, two inks, one sheet of paper. Overprint is a browser-sized version of that idea. There is no server and no image upload — every dot is computed locally.

The built-in sample, *Meridian*, is a landscape drawn in code: a low sun, layered ridges, a paper sky. It starts as grayscale and ends as a pink-and-blue print.

## How to use

1. **Choose an image.** Use the sample, upload a file, drag one onto the stage, or paste one from the clipboard.
2. **Pick two inks and a paper.** The colour inputs and the preset chips change the whole print. Inks multiply over each other; the paper is the light.
3. **Choose a screen.** **Halftone** uses two rotated dot grids (15° and 75°) with adjustable cell size. **Dither** uses an 8 × 8 Bayer threshold for a finer, grittier texture.
4. **Tune the press.** Off-reg shifts the second ink; grain roughens the paper; contrast stretches the tonal separation. Cell size only applies to halftone.
5. **Compare and export.** **Original** flips to the source image. **Export PNG** renders up to 2400 px wide (and up to 4000 px tall).

## How it works

- The source is drawn to a working canvas and reduced to luminance.
- Two density maps are derived from that luminance: **Ink A** takes the shadows; **Ink B** takes the midtones with a bell-shaped curve.
- **Halftone:** each ink is an AM screen with round dots, rotated 15° and 75°; the dot radius follows the density. **Dither:** the same densities are thresholded with an 8 × 8 Bayer matrix.
- The inks are composited **multiplicatively** on the paper, so where both screens are present the colour gets darker and more complex.
- **Off-registration** samples the second ink at an offset, so its dots and image content drift together. **Grain** adds a small random value to the final pixels.
- The preview runs at up to 1200 × 1400; the export scales the cell size and offset with the output, so the print keeps its proportions.

No dependencies, no WebGL, no image libraries. Just Canvas 2D and a per-pixel loop.

## Notes

- Images are downscaled to a maximum dimension of 2000 px before printing, to keep the browser responsive.
- The halftone cell is expressed in preview pixels; exports use a proportionally larger cell.
- Grain is randomised per render, so the preview can shimmer slightly while you drag a slider. The exported PNG gets its own grain.
- The **Original** view is the source image, not a photograph of paper.

## Controls

| Input | Action |
| --- | --- |
| Upload image / Use sample | Change the source |
| Drop / paste | Load an image onto the stage |
| Ink A / Ink B / Paper | Set the print colours |
| Preset chip | Load an ink pair |
| Halftone / Dither | Switch the screen type |
| Cell | Halftone dot size |
| Off-reg | Second-ink misregistration |
| Grain | Paper noise |
| Contrast | Tonal separation |
| Original | Compare with the source |
| Export PNG | Download the print |

## Run it locally

```bash
python -m http.server 4178
```

Open <http://localhost:4178>. Opening `index.html` directly also works.

## Project layout

```
overprint/
├── index.html      # stage, panel, controls
├── styles.css      # darkroom print-studio UI
├── app.js          # sample art, halftone/dither renderer, exports
├── favicon.svg
├── preview.png
└── LICENSE
```

## License

MIT — see [LICENSE](LICENSE). Print something.
