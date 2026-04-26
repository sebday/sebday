---
title: six months in, this arch build has been boring (in a good way)
date: 2026-04-26
tags:
  - linux
  - arch
draft: false
featured: false
---

Touch wood, but this machine has been unusually quiet. No mystery crashes, no “why is audio doing that again” weeks, no chasing down a half-updated AUR package at the worst possible moment. I think a few install-time choices are doing more work than I gave them credit for.

## keep the base boring

The heavy lifting lives in the official repos. `packages.txt` in my home repo is almost entirely `pacman`: Hyprland and the usual Wayland companions (greetd, waybar, fuzzel, the hypr* utilities), a sensible set of terminal and desktop tools, PipeWire, Thunar, Firefox, and a small “dev” slice (mise from the repo, Python, lazygit; I [[21-mise|wrote up mise]] a few days ago). That keeps updates predictable—one toolchain, one policy, one place to look when something regresses.

## shrink the AUR and skip the “grab everything as an app” habit

AUR helpers are a godsend, but the more you pull from the community-driven edge, the more you’re on the hook for rebuilds, upstream churn, and the occasional break when glibc or a soname moves. I still use [yay](https://github.com/Jguer/yay) for a tiny allowlist in `packages-aur.txt`: a couple of things that don’t exist in the repos or that I want as binaries. I’m not living out of the AUR. No blanket “install the whole desktop from the user repo”.

I also avoid piling in AppImages for everything. Fewer one-off runtimes and fewer ad hoc update stories usually means less surprise when you plug in a monitor or upgrade the kernel. (Editor: I use Cursor’s installer from their site so I’m not pulling a fat extra Node stack or another packaging path I don’t need from the AUR.)

## one path from zero to this desktop

`install.sh` bakes the philosophy in: base deps and dotfiles first, then bulk `pacman` from the manifest, then the short AUR pass, then services (greetd, Plymouth, user `darkhttpd` for my stylus workflow, `systemd-networkd` and `systemd-timesyncd`). The entrypoint is a single curl-to-bash from [sebday.dev](https://sebday.dev/install); `main` opens with a log line—“Starting Hyprland setup on Arch Linux”—so you know what you’re in for. Reproducibility isn’t the same as stability, but it makes “what did I actually install?” a question you can answer without archaeology.

## none of this guarantees anything

Arch is a rolling release; something will break eventually. What I think I’ve bought is a smaller surface area, fewer moving parts I didn’t choose, and updates that mostly look like the maintainers’ problem until they’re mine. For day-to-day use, that’s been enough to keep the superstition low—famous last words.
