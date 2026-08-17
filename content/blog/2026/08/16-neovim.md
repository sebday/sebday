---
title: Neovim that feels like Cursor
date: 2026-08-16
tags:
  - linux
  - devops
draft: true
featured: false
---
<img src="/images/blog/2026/08/16-neovim-1.png" alt="" loading="lazy" />

I've used Dreamweaver (lol), Notepad++, VS Code and then Cursor as my main editor. I've been using Cursor since it first came out and quite like it, mostly because I get on well with their Composer llm series.

But the usual complaints are there, as it's heavy with the full Electron dependancy and a bit slow. It works fine, but...

Many of the tech celebs I follow love Neovim (I always think of Teej first) and I have used VI and Neovim a bit in the past, enough to learn a few of the key bindings but never fell in love and didn't really want to spend the hours I knew I would setting it up Just So.

Then DHH inspired me to rebuild my desktop in Quickshell.. and I realised how quickly I could get used to Neovim if Composer is doing all the config. I havnt set anything by hand, it's all vibe coded hehe.



## Layout

LazyVim as the base, then a custom chrome layer on top.

```
status bar
┌──────────┬─────────────────────────┐
│          │  gap                    │
│ explorer │  buffer tabs            │
│          │  gap                    │
│          │  file                   │
└──────────┴─────────────────────────┘
```

Status at the top (lualine stuffed into the tabline). File tree on the left. Tabs for open files. Gaps so it does not feel cramped.

Neovim's built-in tabline is one row. It cannot do the blank space above and below the tabs, so those three lines are a tiny split window sitting on top of the editor. Looks like a normal IDE chrome bar. Under the hood it is a buffer.

## Sidebar

[snacks.nvim](https://github.com/folke/snacks.nvim) explorer, pinned left, always there once a real file is open.

Home (`~`) is my dotfiles repo, so the tree is a whitelist of git-tracked files plus whatever I already have open. Otherwise you get every icon theme SVG in `.local/share`. Projects under `~/projects` respect `.gitignore` like a normal repo.

Click a file, it opens as a tab. Same muscle memory as Cursor's file tree.

## Tabs

Not Vim tabpages. Those are extra layouts and they wreck this chrome.

These are buffer tabs. Filename, a `●` if it is dirty, left click to switch, middle click to close.

`:q` closes the current tab, not the window. Last tab quits Neovim. That one change is most of the "this feels like Cursor" effect.

## Projects

Bare `nvim` opens a project picker. Home plus everything in `~/projects`. Pick one, it cds there and restores the last session.

Each project is its own Neovim instance with its own cwd. Same idea as Cursor workspaces, without the Electron.

## Opening from the agent

The agent still runs in Cursor. I do not want it dumping files into Cursor's editor.

Say **"open in nvim"** in chat. A skill tells the agent to run `evo-nvim-open` with the files it just edited (or whatever you named).

That script finds the running Neovim whose cwd matches those files, then opens them as buffer tabs. Neovim 0.12 exposes an RPC socket on its own, so there is no extra server plugin.

First version used `--remote-tab-silent`. That creates Vim tabpages, one per file, and it looked like the existing tabs had vanished. Now it opens each file with `--remote-silent` so they land in the chrome tab bar next to whatever was already open.

I stay in the agent. The files appear in Neovim. No focus stealing, no new window.


---

- [ ] add a tag icon and for tag manangement?
- [ ] temp view for clicking artist name, genre tag or year tag on now playing to show all under that tag
- [ ] scrobber integration https://www.last.fm/user/distortedmind
- [ ] in the controls bar add a progress bar between the next and shuffle buttons, filling available width
- [ ] now playing notifications
- [ ] the playerctl play-pause and next prev key bindings are not working
- [ ] cache the current playlist for faster track swaps? it is good now tbf apart from the waveform
- [ ] add a search icon in the menu bar, that replaces the tabs with a search bar


on evoshell reload the now playing on the evo player is very slow to load. so are the playlist tabs in the menu bar

are there any design elements in evoshell we can pull into tokens, like the font tokens?

can we pull and live view data into the shopify panel?

in the evo system panel if the load is high force the hover popup open with a warning

the github popup only does 30day history i think so my streak is capped?

evo shell add a pin icon i nthe bottom right of the hoverpopups- a hoverpopup pins it turns it into a normal hypr window in floating mode. or keep maybe as floating quickshell panel?

click a 30 day revenue bar in the shopify evoshell panel creates a note in obsidian in the correct TGS or DIY folder in the correct month folder, 

add a drawer icon to open our evo panel sidebar in the settings mode and evo bar icon for power menu