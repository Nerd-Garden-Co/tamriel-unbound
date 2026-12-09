// QAE-2: the two position triggers, always-on. CurrentInBlockPixel.cs (`player inblock position x X y Y [delta D]`):
// the player's flat position inside the current map pixel against (X, Y) on a 0..128 grid of 6.4 units a cell -
// the file's own _pixMult, the map pixel's 819.2 units over its 128 samples - within D cells (0.1 with no delta,
// which is why a bare line practically never holds). WithinUnits.cs (`player within N units of foe|item _x_`):
// the resource's standing object within N units flat and a unit of height of the player. Both read the host's
// scene: `hooks.playerPixelPosition()` ([east, north] from the pixel's south-west corner), `hooks.playerScenePosition()`
// and `hooks.resourcePosition(resource)` ([x, y, z]); a host without them, or a resource with no object standing,
// answers false - DFU with no scene.
import { ActionTemplate } from './actions.js';
import { Symbol as QuestSymbol } from './symbol.js';
import { parseInt as questParseInt } from './parseUtils.js';
import { firstMatch } from './qaeCommon.js';

export const PIX_MULT = 6.4;
const IN_BLOCK = Object.freeze([
  /player inblock position x (?<xCoord>\d+) y (?<yCoord>\d+) delta (?<distance>\d+)/,
  /player inblock position x (?<xCoord>\d+) y (?<yCoord>\d+)/,
]);
const WITHIN = Object.freeze([
  /player within (?<distance>\d+) units of foe (?<foe>[a-zA-Z0-9_.-]+)/,
  /player within (?<distance>\d+) units of item (?<item>[a-zA-Z0-9_.-]+)/,
]);
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const dist2 = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

export class CurrentInBlockPixel extends ActionTemplate {
  static typeName = 'CurrentInBlockPixel';
  get saveShape() { return [['xCoord'], ['yCoord'], ['distance']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.xCoord = 0; this.yCoord = 0; this.distance = 0;
  }
  get pattern() { return IN_BLOCK[1]; }
  test(source) { return firstMatch(IN_BLOCK, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new CurrentInBlockPixel(parentQuest);
    a.xCoord = clamp(questParseInt(m.groups.xCoord), 0, 128);
    a.yCoord = clamp(questParseInt(m.groups.yCoord), 0, 128);
    a.distance = m.groups.distance != null ? questParseInt(m.groups.distance) : 0.1;
    return a;
  }
  checkTrigger(_caller) {
    const p = this.parentQuest?.hooks?.playerPixelPosition?.();
    if (!p) return false;
    const delta = dist2(this.xCoord * PIX_MULT, this.yCoord * PIX_MULT, p[0], p[1]);
    return delta >= 0 && delta <= this.distance * PIX_MULT;
  }
}

export class WithinUnits extends ActionTemplate {
  static typeName = 'WithinUnits';
  get saveShape() { return [['distance'], ['symbol', 'sym']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.distance = 0;
    this.symbol = null;
  }
  get pattern() { return WITHIN[0]; }
  test(source) { return firstMatch(WITHIN, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new WithinUnits(parentQuest);
    a.distance = questParseInt(m.groups.distance);
    a.symbol = new QuestSymbol(m.groups.foe ?? m.groups.item);
    return a;
  }
  checkTrigger(_caller) {
    const hooks = this.parentQuest?.hooks;
    const resource = this.parentQuest?.getResource?.(this.symbol) ?? null;
    if (!resource) return false;
    const target = hooks?.resourcePosition?.(resource);
    const player = hooks?.playerScenePosition?.();
    if (!target || !player) return false;
    const sameFloor = Math.abs(target[1] - player[1]) <= 1.0;
    const closeHorizontally = dist2(target[0], target[2], player[0], player[2]) <= this.distance;
    return closeHorizontally && sameFloor;
  }
}

export const qaePositionTemplates = () => [new WithinUnits(null), new CurrentInBlockPixel(null)];

// QUEST-3: CurrentMapPixel.cs - `player currentmappixel x X y Y [delta D]`, an always-on trigger over PlayerGPS's
// current map pixel (`hooks.world.currentMapPixel()`, world.js's playerTravelPixel), DFPosition.Distance being the
// plain Euclidean distance in pixels (0 <= d <= D; a bare line holds on the pixel alone).
const MAP_PIXEL = Object.freeze([
  /player currentmappixel x (?<xCoord>\d+) y (?<yCoord>\d+) delta (?<distance>\d+)/,
  /player currentmappixel x (?<xCoord>\d+) y (?<yCoord>\d+)/,
]);

export class CurrentMapPixel extends ActionTemplate {
  static typeName = 'CurrentMapPixel';
  get saveShape() { return [['xCoord'], ['yCoord'], ['distance']]; }
  constructor(parentQuest) {
    super(parentQuest);
    this.isTriggerCondition = true;
    this.isAlwaysOnTriggerCondition = true;
    this.xCoord = 0; this.yCoord = 0; this.distance = 0;
  }
  get pattern() { return MAP_PIXEL[1]; }
  test(source) { return firstMatch(MAP_PIXEL, source); }
  createNew(source, parentQuest) {
    const m = this.test(source);
    if (!m) return null;
    const a = new CurrentMapPixel(parentQuest);
    a.xCoord = questParseInt(m.groups.xCoord);
    a.yCoord = questParseInt(m.groups.yCoord);
    a.distance = m.groups.distance != null ? questParseInt(m.groups.distance) : 0;
    return a;
  }
  checkTrigger(_caller) {
    const p = this.parentQuest?.hooks?.world?.currentMapPixel?.() ?? null;
    if (!p) return false;
    const delta = Math.sqrt(Math.abs(p.x - this.xCoord) ** 2 + Math.abs(p.y - this.yCoord) ** 2);
    return delta >= 0 && delta <= this.distance;
  }
}

export const qaeMapPixelTemplates = () => [new CurrentMapPixel(null)];
