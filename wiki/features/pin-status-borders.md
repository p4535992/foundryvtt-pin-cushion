# Map Notes status borders

As a GM or assistant GM, select **Map Notes**. Each visible pin gains a border that tells you where its journal link points and which players are eligible to see the marker. Open **Pin status legend** (the checklist icon) in the Map Notes toolbar for the color key.

**For the whole world**, a GM with permission to change world settings can open **Game Settings → Configure Settings → Pin Cushion → Show pin status borders**. This setting is on by default. Turn it off to hide the borders and legend for every GM and assistant immediately. Turning it back on restores each GM’s personal choice.

**For your own view**, choose **Hide my borders** or **Show my borders** in the legend. Each GM starts with borders visible. Switching to another layer hides the borders. Players never see them.

## Check player access

On **Map Notes**, hover over a pin as a GM or assistant GM. The access table works even with borders or journal previews turned off. It includes offline players. Switch to **Tokens** to see the configured journal preview or overlay.

| Column          | What a check mark means                                                                                                       |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Map             | The player is eligible to see the marker under the note's visibility rules.                                                   |
| Double-click    | The player can open the linked target from the visible pin.                                                                   |
| Journal or Page | The player can open the linked document, even if the pin is hidden. This column only appears when the pin has a journal link. |

For example, a player with Limited access can see a pin pointing to a text page but needs Observer to read it. Limited access is enough to open a linked image page. A pin without a journal has no double-click action to open one.

The table reports permissions. A distance limit appears below the table when applicable. Token positions, fog, personal filters, zoom and overlapping tokens can still affect what the player sees or can click on their screen.

![Check who can see the pin, double-click it and read the linked page, then switch to Tokens](../images/gm/pin-access.gif)

[Download the GM WebM](../videos/gm/pin-access.webm)

| Map Notes                                                                                       | Tokens                                                                                 |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| ![The player can see Alder Bridge but cannot open the linked page](../images/gm/pin-access.png) | ![The GM sees the configured Alder Bridge tooltip](../images/gm/pin-token-tooltip.png) |

## Border style — player visibility

- **Dashed** — The pin is hidden from every player.
- **Double** — Only some players are eligible to see the pin, or a player needs an owned token within the configured range.
- **Solid** — All players are eligible to see the pin.

## Border color — journal link

- **White or gray** — The pin has no journal link.
- **Blue** — The pin links to a journal entry.
- **Gold** — The pin links to a specific journal page.
- **Purple** — The pin links to a heading within a journal page.

## Pin icon reference

Match the border around your pin to a row below. The icon in the middle keeps its configured image and tint.

| Pin as seen by the GM                                                                              | Saved link                | Border        | What it means                                                                     |
| -------------------------------------------------------------------------------------------------- | ------------------------- | ------------- | --------------------------------------------------------------------------------- |
| ![Unlinked pin with a solid white border](../images/pin-status-borders/icons/unlinked-all.png)     | No journal                | Solid white   | All players are eligible to see this unlinked pin.                                |
| ![Unlinked pin with a double gray border](../images/pin-status-borders/icons/unlinked-limited.png) | No journal                | Double gray   | Access to this unlinked pin is limited by player or token distance.               |
| ![Unlinked pin with a dashed gray border](../images/pin-status-borders/icons/unlinked-hidden.png)  | No journal                | Dashed gray   | This unlinked pin is hidden from every player.                                    |
| ![Journal pin with a solid blue border](../images/pin-status-borders/icons/journal-all.png)        | Journal entry             | Solid blue    | All players are eligible to see the pin for this journal.                         |
| ![Journal pin with a double blue border](../images/pin-status-borders/icons/journal-limited.png)   | Journal entry             | Double blue   | Only some players are eligible to see the journal pin, or a token must be nearby. |
| ![Journal pin with a dashed blue border](../images/pin-status-borders/icons/journal-hidden.png)    | Journal entry             | Dashed blue   | The pin keeps its journal link and is hidden from every player.                   |
| ![Page pin with a solid gold border](../images/pin-status-borders/icons/page-all.png)              | Journal page              | Solid gold    | All players are eligible to see the pin for this page.                            |
| ![Page pin with a double gold border](../images/pin-status-borders/icons/page-limited.png)         | Journal page              | Double gold   | Only some players are eligible to see the page pin, or a token must be nearby.    |
| ![Page pin with a dashed gold border](../images/pin-status-borders/icons/page-hidden.png)          | Journal page              | Dashed gold   | The pin keeps its page link and is hidden from every player.                      |
| ![Heading pin with a solid purple border](../images/pin-status-borders/icons/heading-all.png)      | Heading on a journal page | Solid purple  | All players are eligible to see the pin for this section.                         |
| ![Heading pin with a double purple border](../images/pin-status-borders/icons/heading-limited.png) | Heading on a journal page | Double purple | Only some players are eligible to see the section pin, or a token must be nearby. |
| ![Heading pin with a dashed purple border](../images/pin-status-borders/icons/heading-hidden.png)  | Heading on a journal page | Dashed purple | The pin keeps its section link and is hidden from every player.                   |

The audience includes enabled player and trusted-player accounts, even when they are offline. A dashed border also covers GM-only pins and unrevealed pins. Open the pin sheet to inspect the specific restriction.

Visibility of a marker and permission to read its linked journal are separate. Scene access, fog, token vision, personal category filters, zoom and cosmetic choices such as hiding the player icon can still affect what a player sees.

Compare the [light map](../images/pin-status-borders/gm.png), [dark map](../images/pin-status-borders/gm-dark.png), [assistant GM legend](../images/pin-status-borders/assistant.png) and [player view](../images/pin-status-borders/player.png).
