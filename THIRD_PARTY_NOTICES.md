# Third-party notices

Pin Cushion retains its existing GPLv3 license in [LICENSE](LICENSE) and the original contributor
credits and component licenses in [README.md](README.md#license).

The development/build/release tools, native query service, positional compatibility proxy, guarded module registry,
their imported tests, shared types, configuration and release documentation
are adapted from [Foundry VTT Module Template](https://github.com/p4535992/foundryvtt-module-template),
revision `5cc1b0fc366ce60db8706c9202960a9e96a483f4`.
The template's MIT license, copyright (c) 2025 Derek Fredrickson, is preserved in
[LICENSE.template](LICENSE.template) and included in the distribution.

The existing bundled jQuery PowerTip library by Steven Benner retains its MIT notice in
`src/scripts/libs/jquery.powertip.min.js`. Its styles and all original module attributions remain intact.
The separate libWrapper module remains a required runtime dependency; its code is not bundled.
`SocketlibProxy` is the template's adapter over Foundry native queries, not the socketlib package.
There is no socketlib dependency or fallback. The template's libWrapper shim and demonstration UI are not imported.

Optional label stroke/shadow rendering in `src/scripts/applications/pin-cushion.js` is adapted from
[More Pin Options](https://github.com/neovatar/more-pin-options), `scripts/index.js`, revision
`e661943556d2df70b7ae7cac6f46f368ad469e13` (neovatar, 2026). Its MIT notice is preserved in
[LICENSE.more-pin-options](LICENSE.more-pin-options) and included in the distribution.
No compendium content or assets were imported. More Pin Options takes precedence when active.

The maintained POI Teleporter fork, Journal Splitter and Advance Map Pin were reviewed only;
no code or assets from them were added in this change.
