# KitDeck

An unofficial Electron desktop client for Gimkit with Linux desktop integration, Quick Join by game code, persistent local bookmarks, system tray controls, and window state persistence.

## Features Beyond a Web Wrapper

- **Quick Join & Recent Codes (`Ctrl+K`)**: Enter a room code directly or pick from recently joined codes; supports `--join=CODE` CLI arguments via single-instance lock.
- **Local Bookmarks**: Save and manage favorite Gimkit room/kit URLs locally.
- **Linux Desktop Integration**: Automatic Wayland/X11 selection (`ozone-platform-hint=auto`), FreeDesktop `.desktop` entry, AppStream `.metainfo.xml`, and system tray quick actions.
- **Window & Media Controls**: Persistent window size/position, audio mute toggle, zoom controls (`Ctrl+` / `Ctrl-` / `Ctrl+0`), fullscreen (`F11`), offline error recovery, and session cache reset.

## Before Submitting to Flathub

1. **Replace the placeholder App ID** (`io.github.your_username.kitdeck`) across `package.json`, `data/*.desktop`, and `data/*.metainfo.xml` with your actual GitHub username/org (`io.github.<user>.<repo>`).
2. **Replace `build/icon.png`** with a 256×256+ PNG exported from `build/icon.svg` (or install `build/icon.svg` directly to `/app/share/icons/hicolor/scalable/apps/$FLATPAK_ID.svg`).
3. **Host on GitHub with tagged releases**: Flathub requires a reachable repository URL matching your App ID and a meaningful commit/release history.
4. **Author your Flatpak manifest manually**: Per [Flathub's Generative AI policy](https://docs.flathub.org/docs/for-app-authors/requirements#generative-ai-policy), Flatpak manifests must not contain AI-generated content. Generate offline npm sources with `flatpak-node-generator` and write your `io.github.<user>.kitdeck.yml` manifest using `org.freedesktop.Platform` + `org.electronjs.Electron2.BaseApp`.
5. **Validate locally**:
   ```bash
   appstreamcli validate data/io.github.<user>.kitdeck.metainfo.xml
   flatpak run --command=flatpak-builder-lint org.flatpak.Builder manifest io.github.<user>.kitdeck.yml
   ```
