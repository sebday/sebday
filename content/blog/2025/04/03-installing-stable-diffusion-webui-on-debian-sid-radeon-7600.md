---
title: Installing Stable Diffusion WebUI on Debian Sid & Radeon 7600
date: 2025-04-03
tags:
  - linux
slug: 2025-04-03-installing-stable-diffusion-webui-on-debian-sid-radeon-7600
draft: false
---

### Install rocm

Use the repo amd drivers and don'd bother installing from the amd site.

`sudo apt install rocm-cmake rocm-smi rocm-opencl-icd`

Annoyingly ROCM 6.1 breaks btop v1.3. The next bump should be fixed.

### Install Python3.10

Install Python with altinstall, so we have the current package and the older version available - python3.13 and python3.10 both can be venv'd

```
tar xzf Python-3.10.6.tgz
sudo apt install make build-essential libssl-dev zlib1g-dev libbz2-dev libreadline-dev libsqlite3-dev wget curl llvm libncursesw5-dev xz-utils tk-dev libxml2-dev libxmlsec1-dev libffi-dev liblzma-dev libnsl-dev libtirpc-dev
./configure
make
sudo make altinstall
```

### Install from the repo

```
git clone https://github.com/AUTOMATIC1111/stable-diffusion-webui 
cd stable-diffusion-webui
python3.10 -m venv venv
source venv/bin/activate
pip install --pre torch torchvision --index-url https://download.pytorch.org/whl/nightly/rocm6.2.4
python -m pip install --upgrade pip wheel
```

### Check if the driver is loaded

`python -c "import torch; print(torch.cuda.get_arch_list())"`

### Run with args

```
AMDGPU_TARGETS="gfx1102" PYTORCH_ROCM_ARCH="gfx1102" HSA_OVERRIDE_GFX_VERSION="11.0.2" TRITON_USE_ROCM=1 python launch.py --lowvram
```

[https://github.com/ROCm/ROCm/issues/4380](https://github.com/ROCm/ROCm/issues/4380)

[https://github.com/teleprint-me/mini/blob/main/kb/rocm.md](https://github.com/teleprint-me/mini/blob/main/kb/rocm.md)

##  Setup for Arch Linux

### Key Components:

- Python: 3.10.19 via mise
- PyTorch: Nightly build with ROCm 6.2.4 (torch-2.7.0.dev20250310+rocm6.2.4)
- GPU: AMD Radeon RX 7600 (gfx1103 → overridden to gfx1102)
### Configuration (webui-user.sh):

- Command line args: --lowvram
- PyTorch install: Nightly builds from rocm6.2.4 index
- GPU environment variables:
```
HSA_OVERRIDE_GFX_VERSION="11.0.2"
AMDGPU_TARGETS="gfx1102"
PYTORCH_ROCM_ARCH="gfx1102"
TRITON_USE_ROCM=1
AMD_SERIALIZE_KERNEL=3
```
