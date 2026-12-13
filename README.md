# YellowLauncher

A lightweight launcher for Minecraft Java Edition on Windows x64. Manage vanilla installations, choose a wallpaper, and play with a local offline profile.

[Download the latest release](https://github.com/YellowYotu/YellowLauncher/releases/latest)

## Getting started

1. Download the Windows ZIP attached to the release.
2. Extract the entire archive to a writable folder. Keep the DLLs and the UI folder alongside YellowLauncher.exe.
3. Run YellowLauncher.exe and enter a player name.
4. Choose a version and memory limit, then select Play. The first launch requires an internet connection to download game files and the Java runtime.

The interface is available in English, Ukrainian, and Russian. Microsoft Edge WebView2 Runtime is required.

## Installations

Open Installations to find downloaded versions or create a named profile with its own game directory. Use Settings beside a version to adjust memory and window size. Duplicating a profile copies its settings. Removing a profile leaves its worlds on disk.

## Updates

By default, the launcher asks before updating. You can postpone the reminder or enable background downloads and install updates on exit. After an update, you can roll back to the previous local build.

While this repository is private, each user needs repository access. For in-app updates, create a Windows Generic Credential named YellowLauncher:GitHub with your GitHub username and a fine-grained personal access token restricted to this repository with read-only Contents access. Never share your token.

## Scope

YellowLauncher supports stable vanilla releases from 1.19 onward. Offline profiles do not provide Microsoft authentication or access to servers that require it.

YellowLauncher is an independent project and is not affiliated with Mojang or Microsoft.