# YellowLauncher

A lightweight launcher for Minecraft Java Edition on Windows x64. Manage vanilla installations and choose a wallpaper. Game launch is temporarily disabled pending Microsoft account authentication and game ownership verification.

[Download the latest release](https://github.com/YellowYotu/YellowLauncher/releases/latest)

## Getting started

1. Download the Windows ZIP attached to the release.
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

YellowLauncher supports stable vanilla releases from 1.19 onward. Game launch is temporarily unavailable. Microsoft authentication and game ownership verification are not implemented in this revision.

YellowLauncher is an independent project and is not affiliated with Mojang or Microsoft.
