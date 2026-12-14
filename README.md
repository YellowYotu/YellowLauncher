# YellowLauncher Developer

Separate Windows x64 test build for the launcher UI, version catalog, installation settings, and local nickname. No Microsoft account authentication is performed by this build. Gameplay is restricted to the built-in demo mode on supported modern vanilla releases; full licensed gameplay and modded gameplay are not enabled. This is not a public production release. The main branch is unchanged.

The developer build stores its files under %LOCALAPPDATA%/YellowLauncherDeveloper and does not install production updates.

Windows builds are produced by GitHub Actions. Microsoft Edge WebView2 Runtime is required. The interface supports Russian, Ukrainian and English.

YellowLauncher is independent and not affiliated with Mojang or Microsoft.