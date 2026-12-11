# Native Foundry v14 queries

Pin Cushion imports the native `ModuleSocket` service and `SocketlibProxy` adapter from the module template.
There is no socketlib package dependency, global, ready hook, recommended module or fallback transport.
Names follow Foundry's [prefixed query registry](https://foundryvtt.com/api/v14/variables/CONFIG.queries.html),
and delivery uses [User.query and User.queryMany](https://foundryvtt.com/api/v14/classes/foundry.documents.User.html).

Handlers register during `init`; the service activates during `ready`. Access it after `game.ready`:

```js
const api = game.modules.get("pin-cushion").api;
const folderData = await api.socket.executeAsGM("requestEvent", { action: "createFolder" });
const noteData = await api.socket.executeAsGM("setNoteRevealed", {
    notedata: { flags: {} },
    visible: false,
});
```

Both actions require a canonical, active GM sender. Folder creation also requires a GM recipient and uses
the sender's name, ignoring any claimed identity in the payload. Unknown folder actions are rejected.
The folder result is plain serialized data, not a live `Folder` document. Repeated sequential calls reuse
the requesting GM's existing root journal folder. Concurrent first-time requests are not deduplicated.

`setNoteRevealed` returns modified data when the `revealedNotes` setting is enabled, preserving both `true`
and `false`. It does not update a Note document. The caller must persist the result through Foundry's
document API and its permission checks. Players cannot use these remote actions to elevate privileges.
No active built-in player workflow depended on the previous socket registrations.

## Positional compatibility

The template's compatibility wrapper uses the same native transport and authorization:

```js
const compat = game.modules.get("pin-cushion").api.socket.compat;
const folderData = await compat.executeAsGM("requestEvent", { action: "createFolder" });
const noteData = await compat.executeAsGM("setNoteRevealed", { flags: {} }, false);
```

Replace an old socketlib instance with `api.socket.compat` when retaining positional calls.
The adapter preserves positional arguments, sender context, `undefined` results and broadcast behavior;
it does not install or contact socketlib. Native broadcasts return per-user settled results; compatibility
broadcasts dispatch without waiting for recipient handlers and report asynchronous failures through the logger.

The guarded `game.modules.get("pin-cushion").socket` alias exposes the **native** service where Foundry's
module record allows it without changing serialized metadata. Its positional adapter is `.socket.compat`.
If the alias cannot be installed safely, a warning is logged and the canonical `api.socket` remains available.
The manifest's boolean `socket` flag remains boolean in `toObject(true)` and `toJSON()`.

Local macro methods `api.requestEventArr`, `api.setNoteRevealedArr`, `api.setNoteRevealed` and
`PinCushion.setNoteRevealed` remain available. Local folder calls return a document; remote calls return its data.
The native service rejects calls before activation, missing/inactive recipients, missing active GMs,
non-JSON payloads/results and denied `QUERY_USER` permission. Default timeout is ten seconds;
mutations are not automatically retried after failure.

The imported transport/registry tests and Pin Cushion action tests use simulated clients.
Two-client verification in a licensed Foundry installation remains on the [migration checklist](v14-migration.md).
