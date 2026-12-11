/** A native control icon which suppresses its background after every refresh. */
export class BackgroundlessControlIcon extends foundry.canvas.containers.ControlIcon {
  _refresh() {
    super._refresh();
    this.bg.visible = false;
  }
}
