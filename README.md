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

## Experimental Fabric support (development branch)

Create a named installation, select a supported modern Minecraft version and choose Fabric. At first authenticated launch, YellowLauncher intersects the Prism Metadata API Fabric release index with the official Fabric compatibility API, selects the newest stable compatible loader, and pins it in the installation's local yellow-loader.json. Game files remain downloaded from Mojang; Fabric profiles and libraries come from the official Fabric API and Maven repositories. Library downloads are checked against their SHA-1 sidecars. No Prism account or API key is used.

This is experimental source code, not a tested public release. Forge, NeoForge, Quilt and legacy versions are not yet implemented. The existing Microsoft authentication and ownership gate remains mandatory. See [Prism Metadata API](https://meta.prismlauncher.org/v1/index.json) and [Fabric Meta](https://github.com/FabricMC/fabric-meta).
