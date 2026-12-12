/** Let Foundry handle the token gesture when this part of a pin covers a token. */
export function prioritizeTokenAtPoint(control) {
  const area = control.hitArea;
  const contains = area.contains.bind(area);
  area.contains = (x, y) => {
    if (!contains(x, y)) return false;
    const tokens = canvas.tokens;
    if (!tokens?.active || !tokens.interactiveChildren || !tokens.objects?.worldVisible) return true;

    // Both icon and curved-text hits arrive in control-local coordinates, including zoom and pivot.
    const point = tokens.objects.toLocal({ x, y }, control);
    const bounds = new PIXI.Rectangle(point.x, point.y, 0, 0);
    const hits = tokens.quadtree.getObjects(bounds, {
      collisionTest: ({ t: token }) =>
        token.visible &&
        token.renderable &&
        token.interactive &&
        token.hitArea?.contains(point.x - token.x, point.y - token.y),
    });
    return hits.size === 0;
  };
}
