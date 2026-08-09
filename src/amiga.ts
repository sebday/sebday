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

const embedCssLoader = `
  (function(){
    if(document.getElementById('sebday-embed-css')) return;
    const l=document.createElement('link');
    l.id='sebday-embed-css';
    l.rel='stylesheet';
    l.href='/amiga/sebday-embed.css';
    document.head.appendChild(l);
  })();
`;

export const AMIGA = {
  kickstartUrl: asset("roms/kick31.rom"),
  hdfUrl: asset("disk/classicwb.hdf"),
  hdfName: "classicwb.hdf",
  bootJsonUrl: asset("disk/boot.json"),
  startupScriptHdf: `
    ${embedCssLoader}
    wasm_configure('CHIP_RAM','2048');
    wasm_configure('FAST_RAM','8192');
    wasm_configure('AGNUS_REVISION','AGA');
    wasm_configure('DENISE_REVISION','AGA');
    wasm_configure('CPU_REVISION','2');
    wasm_configure('floppy_drive_count','0');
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
    ${embedCssLoader}
    wasm_configure('CHIP_RAM','2048');
    wasm_configure('FAST_RAM','8192');
    wasm_configure('AGNUS_REVISION','ECS_2MB');
    wasm_configure('DENISE_REVISION','ECS');
    wasm_configure('CPU_REVISION','0');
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
