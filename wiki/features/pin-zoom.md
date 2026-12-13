# Map pin zoom

1. As GM, open **Scene Configuration → Pin Cushion → Map pin zoom** and enable **Use scene pin zoom**.
2. For icons that stay the same size on screen, set **Minimum icon scale** and **Maximum icon scale** to **1**. For a growing icon, try **0.75** and **1.5**, with **Lower zoom limit** at **0.5** and **Upper zoom limit** at **2**. The size changes between those limits and holds at either end.
3. Save, switch to **Tokens**, show your notes and zoom in and out. **Pin HUD scale** adjusts journal previews and the scene navigation control. A value of **1** keeps their usual size.

To show a local landmark only when zoomed in, open its **Full → Visibility** section and set **Hide below zoom**. **Hide above zoom** sets the opposite limit. Use **0** to clear either limit. The **Map Notes** layer ignores these two thresholds while editing. For the lettering itself, use [label scaling](label-scaling.md).
