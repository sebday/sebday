---
title: walker
date: 2026-05-05
tags:
  - linux
draft: false
featured: false
---

[**walker**](https://aur.archlinux.org/packages/walker) on the **AUR** (Arch User Repository).

wayland application runner

<img src="/images/blog/2026/05/walker-1.png" alt="" loading="lazy" />

- `walker-launch` ensures Elephant and `walker --gapplication-service` are up, then execs the Walker UI (used by wallpaper picker, theme menu, IPTV, etc.).
- `walker-keybinds` drives launcher/keybind flows.
- `walker-iptv-cache.sh` / `walker-iptv-play.sh` refresh an IPTV channel list and launch `mpv` after picking a channel in Walker.
- `themes-apply.sh` restarts the Walker service after a theme switch so new `style.css` is picked up.

---

## Package details

- **Repository:** AUR
- **Upstream URL:** [github.com](https://github.com/abenz1267/walker)
- **License(s):** GPL

