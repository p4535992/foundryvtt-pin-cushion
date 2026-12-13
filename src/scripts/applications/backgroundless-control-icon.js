/**
 * Customize the background of a native Foundry control icon.
 * @module
 */

/** A native control icon which suppresses its background after every refresh. */
export class BackgroundlessControlIcon extends foundry.canvas.containers.ControlIcon {
  /** Refresh the native control icon and suppress its background. */
  _refresh() {
    super._refresh();
    this.bg.visible = false;
  }
}
