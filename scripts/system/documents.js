/**
 * FE Tactique (système) – classes de documents.
 */

export class FeActor extends Actor {
  /** La barre de PV du jeton (system.barre_pv) est calculée : on modifie system.pv à sa place. */
  async modifyTokenAttribute(attribute, value, isDelta = false, isBar = true) {
    if (attribute !== "barre_pv" || this.type !== "unite") return super.modifyTokenAttribute(attribute, value, isDelta, isBar);
    const { pv, barre_pv: bar } = this.system;
    const next = Math.clamp(isDelta ? pv + value : value, 0, bar.max);
    const allowed = Hooks.call("modifyTokenAttribute", { attribute, value, isDelta, isBar }, { "system.pv": next }, this);
    return allowed !== false ? this.update({ "system.pv": next }) : this;
  }
}

export class FeItem extends Item {}
