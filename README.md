# YellowLauncher

A lightweight launcher for Minecraft Java Edition on Windows x64. Manage vanilla installations and choose a wallpaper. Game launch is temporarily disabled pending Microsoft account authentication and game ownership verification.

## Development status

Microsoft sign-in and ownership verification are being prepared in the local development version. Mojang AppID review has been requested. The current public source revision disables gameplay pending integration; no public build is recommended for use at this time.

Build 2 and earlier are obsolete: they included an unauthenticated gameplay mode. Do not download, use or redistribute these builds. The next supported release will require verified Minecraft Java Edition ownership and Microsoft authentication.

[Privacy Policy](PRIVACY.md) · [Terms of Use](TERMS.md)

## Getting started

1. When a supported release is available, download its Windows ZIP.
2. Extract the entire archive to a writable folder. Keep the DLLs and the UI folder alongside YellowLauncher.exe.
3. Run YellowLauncher.exe.
4. Choose a version and memory limit. Play is disabled until Microsoft sign-in and game ownership verification are implemented.

The interface is available in English, Ukrainian, and Russian. Microsoft Edge WebView2 Runtime is required.

## Installations

Open Installations to find downloaded versions or create a named profile with its own game directory. Use Settings beside a version to adjust memory and window size. Duplicating a profile copies its settings. Removing a profile leaves its worlds on disk.

## Updates

By default, the launcher asks before updating. You can postpone the reminder or enable background downloads and install updates on exit. After an update, you can roll back to the previous local build.

Public releases are available without a GitHub account or token.

## Build from source

Use Windows x64 with CMake 3.22 or later, Ninja, and a 64-bit MinGW-w64 toolchain with C++20 support. Add the toolchain and Ninja to PATH. The required WebView2 SDK files, miniz and nlohmann/json are included in the vendor directory.

```powershell
cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release -DYELLOW_BUILD=2
cmake --build build --target package
```

Run `build/YellowLauncher.exe` or extract `build/YellowLauncher-v1.0-b2-win64.zip`. Keep the UI directory and DLLs with the executable. The WebView2 Runtime must be installed on the target PC.

## Scope

YellowLauncher lists the full official Mojang version catalog, with optional snapshot, beta and alpha filters. Launching requires Microsoft authentication and Minecraft Java Edition ownership verification. Modern launch profiles are supported experimentally; older profiles requiring legacy arguments or native library extraction are listed but cannot yet be launched.

YellowLauncher is an independent project and is not affiliated with Mojang or Microsoft.

## Experimental mod loader support (development branch)

The installation editor filters Minecraft versions using the official Fabric and Quilt game catalogs and the exact Minecraft requirements in the Prism Forge, NeoForge and LiteLoader indexes. Loader catalogs are refreshed on initialization and cached locally. Fabric and Quilt resolve a compatible stable loader through the official profile APIs and the Prism release index. Forge and NeoForge resolve a matching Prism profile, preferring the newest release, or the newest published prerelease when no release exists. The chosen version is pinned in the installation's yellow-loader.json. Modern Forge and NeoForge profiles use ForgeWrapper from the Prism metadata and the official installer and libraries; no separate installer button is required. Artifacts use SHA-1 verification and pinned Prism profiles use SHA-256.

This is experimental source code, not a tested public release. LiteLoader is catalog-only until legacy game support is implemented. Older Minecraft profiles requiring native extraction or legacy arguments remain unsupported, and no support for third-party loaders outside this catalog is implied. Microsoft authentication and Minecraft ownership verification remain mandatory. See [Prism Metadata API](https://meta.prismlauncher.org/v1/index.json), [Fabric Meta](https://github.com/FabricMC/fabric-meta), [Quilt Meta](https://github.com/QuiltMC/quilt-meta) and [ForgeWrapper](https://github.com/ZekerZhayard/ForgeWrapper).
