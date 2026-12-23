# Portfolio migration verification

Captured from [andrewyu.art](https://www.andrewyu.art/) on 2026-12-23. The [inventory](../inventory.json) records the source paths, navigation labels, slide identifiers, rich descriptions, alt text, image provenance, source and downloaded dimensions, byte counts and SHA-256 digests. The 11 section covers reuse the first artwork in each gallery. The source repeats the same sequence for its strip and lightbox.

| Original gallery | Artworks | Titles | Descriptions | Empty alt attributes |
|---|---:|---:|---:|---:|
| /paint | 3 | 1 | 3 | 0 |
| /sketches | 20 | 1 | 1 | 2 |
| /watercolor-etc | 5 | 0 | 0 | 0 |
| /visual-vocab | 4 | 1 | 4 | 0 |
| /comics | 11 | 11 | 6 | 0 |
| /new-gallery | 7 | 4 | 3 | 0 |
| /machine | 6 | 1 | 1 | 0 |
| /ocean | 7 | 1 | 5 | 0 |
| /dc2sf | 10 | 1 | 4 | 0 |
| /photo | 7 | 0 | 7 | 0 |
| /murals | 4 | 3 | 4 | 0 |
| **Total** | **84** | **24** | **38** | **2** |

## Source and local tests

Chrome desktop at 1440 × 900 and touch emulation at 390 × 844. The source and replacement were rendered separately. The initial source capture included images still loading, so the comparison used a second pass after scrolling the mobile galleries and a repeat capture of the desktop sketches once the strip aligned.

| Check | Observed result |
|---|---|
| Source pages including /, /murals-1 and /misc | 14/14 HTTP 200 |
| Original desktop artwork URLs | 84/84 HTTP 200 with the expected selected image and alt text |
| Local pages | 14/14 on each viewport |
| Artwork order, title, caption markup, alt text and decoded dimensions | 84/84 on each viewport |
| Copied image bytes served locally | 84/84 SHA-256 matches, 53,357,136 bytes |
| Replacement artwork URLs | 84/84 selected and visible on each viewport |
| Navigation | 14/14 destinations clicked on each viewport, all 11 cover targets checked |
| Controls | Autoplay, arrow keys, cover click, mobile swipe, mobile menu and logo passed. Each desktop gallery opened the lightbox, advanced, closed with Escape and traversed its strip. |
| Browser errors and external portfolio requests | 0 |
| Responsive spot checks | 33/33 for the root, comics and paint at 11 viewport sizes from 320 to 1920 pixels wide |

Across 28 paired first-view screenshots, the mean absolute RGB channel difference averaged 4.48 on a 0–255 scale. Gallery image widths and heights differed by less than one CSS pixel. The largest measured position difference was 2.8 CSS pixels. Caption boxes matched in height to within one CSS pixel. The comparison uses the logical cover viewport for landings, where the source crops a larger image and the replacement uses object-fit.

## GitHub Pages verification

GitHub reported the portfolio build for `5b275ca` complete at 19:46:43 UTC on 2026-12-23. The original homepage links remained in place during these live checks.

- All 14 published pages passed at both viewport sizes. All 84 files matched the source checksums, and all 168 artwork link visits selected and displayed the correct image.
- All 14 menu destinations opened on each viewport. The cover and logo links, automatic advance, swipe, keyboard and lightbox tests passed. The portfolio made zero external requests during the tests.
- The 14 HTML pages, CSS, JavaScript, inventory, favicon, three fonts and one artwork entry per gallery matched the local files byte for byte. The gallery and section paths also resolved without a trailing slash.
- Across the 28 live screenshot pairs, mean absolute channel difference averaged 4.32 out of 255. Maximum measured gallery image displacement was 2.8 CSS pixels.

## Fidelity and maintenance

- The 84 unique WebP files are the public image responses without recompression. The source published 23 landscape images at 2500 × 1875 while listing 3264 × 2448 in the page metadata. Both sizes are recorded. Empty alt attributes and missing titles and descriptions were retained.
- The original uses hosted Futura PT and Proxima Nova. The CSS uses those families when locally installed, with bundled [Jost](https://github.com/google/fonts/tree/main/ofl/jost) and [Albert Sans](https://github.com/google/fonts/tree/main/ofl/albertsans) as substitutes. The corresponding OFL files are in the fonts directory. Letter shapes and line wrapping can vary.
- The slideshow honors the system reduced-motion preference. Wide strips shrink to keep individual works visible on narrow laptops. Pages serves each original artwork slug through a static directory entry targeting the gallery fragment. The script restores the selected artwork URL.
- Edit the inventory and run `python3 art/_migration/build.py` from the repository root to regenerate the HTML. The build checks the image digests. No build step is needed for GitHub Pages.

## Repeat the browser tests

With Node, Playwright and Chrome installed, serve the repository root with `python3 -m http.server 8793 --bind 127.0.0.1`. In another terminal run the following. The final suite expects both homepage links to be migrated.

```sh
for suite in pages deep interactions home; do
  node art/_migration/test.cjs http://127.0.0.1:8793 "$suite"
done
```

Replace the origin with `https://andrewyu.co` to check production. Pass a directory as the last argument of the pages suite to save screenshots and rendered metadata.
