export function amigaAssetsBase(): string {
  const url = import.meta.env.PUBLIC_AMIGA_ASSETS_URL;
  if (!url) return "";
  return url.replace(/\/$/, "");
}

function asset(path: string): string {
  const base = amigaAssetsBase();
  const clean = path.replace(/^\//, "");
  return base ? `${base}/${clean}` : `/amiga/${clean}`;
}

export const AMIGA = {
  kickstartUrl: asset("roms/kick31.rom"),
  zipUrl: asset("disk/amiga.zip"),
  zipName: "amiga.zip",
  bootJsonUrl: asset("disk/boot.json"),
  startupScriptHdf: `
    wasm_configure('CHIP_RAM','2048');
    wasm_configure('FAST_RAM','8192');
    hd_mount_list=['classicwb.hdf'];
    wasm_configure('WARP_MODE','WARP_ALWAYS');
    on_hdr_step=(drive_number,cylinder)=>{
      on_power_led_dim=()=>{
        wasm_configure('WARP_MODE','WARP_NEVER');
        on_power_led_dim=()=>{};
      };
      on_hdr_step=()=>{};
    };
  `,
  startupScriptZip: `
    wasm_configure('CHIP_RAM','2048');
    wasm_configure('FAST_RAM','8192');
    df_mount_list=['wbench31.adf'];
    wasm_configure('WARP_MODE','WARP_ALWAYS');
    on_hdr_step=(drive_number,cylinder)=>{
      on_power_led_dim=()=>{
        wasm_configure('WARP_MODE','WARP_NEVER');
        on_power_led_dim=()=>{};
      };
      on_hdr_step=()=>{};
    };
  `,
} as const;
