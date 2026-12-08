# Lynch XMAS Logo

Christmas 2026 variant of the **LYNCH DIGITANCE STUDIOS** badge — the LD monogram wearing an oversized Santa hat, draped over the top of the circular badge and spilling outside the ring.

## Files

| File | Use |
|---|---|
| `logo-xmas-full-1024.png` | Master, black background |
| `logo-xmas-transparent-1024.png` | Website use — background outside the badge/hat cut out |
| `logo-xmas-512.png` / `logo-xmas-256.png` | App icons, avatars |
| `logo-xmas-64.png` | Small avatar / favicon source |
| `favicon.ico` | Browser tab icon (16 / 32 / 48) |
| `logo-original.png` | The regular logo — revert after the season |
| `variant-quarter-cover-alt.png` | Alternate with a smaller hat |
| `variant-half-cover-source.png` | Raw generated art the pack is cut from |

## Rebuild the sizes

```bash
npm install
npm run export
```

The script flood-keys the black background (outside the badge only — the interior stays black by design), area-averages down to each size, and rebuilds `favicon.ico`.

## Notes

- Badge interior black is intentional; only pixels outside the badge/hat are transparent.
- Hat: matte red felt, white faux-fur trim diagonal across the top, pom hanging right.
- Logo colors are unchanged: gradient ring (red → purple → blue), red "L", blue "D" chrome with red arrow, white LYNCH, blue DIGITANCE.

© Lynch Digitance Studios. All rights reserved.
