export const AMIGA = {
  kickstartUrl: "/amiga/roms/kick31.rom",
  hdfUrl: "/amiga/disk/classicwb.hdf",
  hdfName: "classicwb.hdf",
  zipUrl: "/amiga/disk/amiga.zip",
  zipName: "amiga.zip",
  startupScriptHdf: `
    wasm_configure('CHIP_RAM','2048');
    wasm_configure('FAST_RAM','8192');
    hd_mount_list=['classicwb.hdf'];
    df_mount_list=['Degalaga.adf'];
  `,
  startupScriptZip: `
    wasm_configure('CHIP_RAM','2048');
    wasm_configure('FAST_RAM','8192');
    df_mount_list=['wbench31.adf','Degalaga.adf'];
  `,
} as const;
