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

Modules listed in [integration research](wiki/integration-research.md) were inspected as possible future sources.
Their code and assets have not been copied into this change.
