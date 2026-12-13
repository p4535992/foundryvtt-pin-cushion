# Priority for overlapping text pins and icons

When two notes overlap, the one on top receives the click in the shared area. This applies to icons and [text-only pins](text-only-pins.md).

1. As GM, switch to **Map Notes** and open each note in the **Full** profile.
2. Check **Elevation** first. To order two pins on the same elevation, give them different **Sort Order** values. For example, set a long region label to **0** and a town icon to **10**.
3. Save both pins and double-click their shared area. The town icon opens its link there. The rest of the region label still opens its own link.

A controllable token can also cover the pin on the Token layer. Switch to **Map Notes** to select the note underneath. [Token layer interactions](token-layer-integration.md)

## Demonstrations

### GM view

![Raise the bridge above an overlapping pin](../images/gm/pin-priority.gif)

[Download the GM WebM](../videos/gm/pin-priority.webm)

### Player view

![Target the frontmost pin at the crossing](../images/player/pin-priority.gif)

[Download the Player WebM](../videos/player/pin-priority.webm)
