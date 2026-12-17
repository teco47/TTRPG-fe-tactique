/**
 * FE Tactique (système) – classes de documents.
 */

export class FeActor extends Actor {
  /** Unité neuve : barre 1 = PV, affichée au survol pour tous (comme le module 0.29.0). */
  async _preCreate(data, options, user) {
    if ((await super._preCreate(data, options, user)) === false) return false;
    if (this.type !== "unite") return;
    const token = data.prototypeToken ?? {};
    const changes = {};
    if (!token.bar1?.attribute) changes["prototypeToken.bar1.attribute"] = "barre_pv";
    if (token.displayBars === undefined) changes["prototypeToken.displayBars"] = CONST.TOKEN_DISPLAY_MODES.HOVER;
    if (Object.keys(changes).length) this.updateSource(changes);
  }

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
