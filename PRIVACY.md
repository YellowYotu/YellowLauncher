# YellowLauncher Privacy Policy

Effective 14 December 2026.

YellowLauncher is an independent Windows desktop launcher maintained by YellowYotu. This notice describes the Microsoft sign-in development version. Older unauthenticated builds are obsolete and are not covered as supported releases.

## Account information

Sign-in takes place on Microsoft's website in your browser. YellowLauncher does not ask for or store your Microsoft password. The app requests Xbox Live sign-in and offline access (to refresh the session), exchanges authentication tokens with Microsoft, Xbox Live and Minecraft Services, checks Minecraft ownership, and retrieves the Minecraft player name and profile ID. The app uses the returned account and entitlement information to provide licensed gameplay. It does not use friends lists or activity for launcher features.

The Microsoft refresh token is stored in Windows Credential Manager under the local user's account. The Minecraft access token is kept in memory and passed to the game process when it is launched. Do not share tokens, device codes, process arguments or unredacted logs. Signing out removes the stored launcher credential; you can also revoke the application's access in your Microsoft account.

## Local data and network requests

Launcher preferences, installation settings, wallpaper choices, game downloads and worlds are stored locally. The launcher uses Microsoft, Xbox Live and Minecraft services for sign-in, game metadata, downloads and official wallpapers, and GitHub for update checks and release downloads. In the experimental mod loader development branch, the launcher also requests public version metadata from Prism Launcher, Fabric and Quilt, and installer files and libraries from Forge, NeoForge, Fabric, Quilt, Prism and supported Maven repositories. No Microsoft account tokens are sent in these metadata or download requests. Modded game processes receive Minecraft launch credentials as part of the authenticated game launch. Those services may receive normal connection information such as your IP address and apply their own privacy policies. The launcher does not implement a developer-operated account server, advertising or analytics collection in the reviewed development code. Minecraft itself is governed by its own terms and privacy statement.

## Retention and your choices

Local settings and files remain until you remove them. You can sign out, revoke consent at https://account.live.com/consent/Manage, and remove local launcher data. Back up your worlds before deleting game folders. If you uninstall the launcher without signing out, the stored Windows credential may remain; it can be removed in Windows Credential Manager.

For privacy questions, contact the maintainer through https://github.com/YellowYotu/YellowLauncher/issues and request a private contact channel if needed. Do not post personal data, credentials or tokens in public issues.

Third-party privacy policies: [Microsoft Privacy Statement](https://privacy.microsoft.com/en-us/privacystatement) and [GitHub Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

This policy may be updated as the launcher changes.
