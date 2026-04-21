---
title: Mise
date: 2026-04-21
tags:
  - linux
draft: false
featured: false
---

I mentioned [[13-debian-to-arch-migration|swapping nvm for mise]] when I moved over to Arch last summer. Nine months in and it's become one of my favourite tools.

[Mise](https://mise.jdx.dev/) is one tool that replaces nvm, pyenv, rbenv, asdf, direnv and a small pile of install scripts. It handles Node, Python, Ruby, Bun, Go, Rust, the Shopify CLI, etc for me.

## Install

On Arch it's in the repos:

```
sudo pacman -S mise
```

Then activated in my bash config:

```bash
if command -v mise &> /dev/null; then
  eval "$(mise activate bash)"
fi
```

It hooks into the prompt and swaps the right versions in when I `cd` into a project.

## Global config

My global setup lives in `~/.config/mise/config.toml`:

```toml
[tools]
python = "latest"
node = "22"
"npm:@shopify/cli" = "latest"

[settings]
idiomatic_version_file_enable_tools = ["ruby"]
```

Three things I use everywhere - Python, Node LTS and the Shopify CLI. The `npm:` prefix is neat - mise will install a global npm package *and* pin it, so I can upgrade the Shopify CLI just like any other tool with `mise up`.

The `idiomatic_version_file_enable_tools` line lets mise read legacy `.ruby-version` files, which is handy when cloning older Ruby projects that don't have a mise config.

## Per-project

Every project gets a `.mise.toml` at the root. 

eg
```toml
# shopify-import
[tools]
ruby = "3.3"
```

Running `mise ls` on my machine right now:

```
bun               1.3.12
node              20.19.6
node              22.22.0
node              22.22.2
node              24.6.0
npm:@shopify/cli  3.93.2
python            3.10.19
python            3.13.7
ruby              3.3.0
ruby              3.3.10
ruby              3.4.5
```

All happily living side by side.

## Why I like it

> [!success] One tool, one config format, works everywhere

- No more remembering which tool manages which runtime
- Fast shell startup
- `.mise.toml` in the repo means anyone cloning gets the right versions with `mise install`
- Global npm packages get versioned too
- The AUR / pacman keeps it updated, no curl-to-bash install script

I'm still using nvm on my servers for now, mostly because they're set up and I haven't wanted to touch them. But next time I rebuild a server it'll be mise there too.
