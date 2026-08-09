# ClassicWB one-time install

## Automated (recommended)

ClassicWB **LITE** ships a pre-installed `System.hdf` (no WinUAE wizard needed). Degalaga is copied onto the HDF with [amitools](https://github.com/cnvogt3/amitools).

```bash
npm run amiga:install
```

This downloads ClassicWB LITE to a temp folder, adds Degalaga to `Games/Degalaga/`, copies assets to `public/amiga/`, runs `amiga:prepare`, and cleans up.

**Sources (override with env vars):**

| Var | Default |
|-----|---------|
| `AMIGA_KICKSTART` | `~/downloads/ksroms/kick31.rom` |
| `AMIGA_DEGALAGA` | `~/downloads/Amiga/Games/degalaga/Degalaga.adf` |
| `AMIGA_KEEP_VENV` | unset — set to `1` to keep the temp amitools venv |

## Manual WinUAE path

If you prefer ClassicWB UAE with the interactive wizard, see [ClassicWB UAE instructions](https://classicwb.abime.net/classicweb/instructionsuae.htm) using `install31.adf` from your WB31 set. Copy the finished `System.hdf` to `public/amiga/disk/classicwb.hdf` and run `npm run amiga:prepare`.
