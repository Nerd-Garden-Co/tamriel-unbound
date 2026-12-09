// @ts-check
// THE BUNDLE PAGES' DOOR - the one scene-side seam the hosts call to draw a bundle model: it composes the
// page's deps once (the keys CTRL-2's layer answers for the four bundle acts, the player's reduce-flashing and
// palette prefs) and pairs each BUNDLE-H model with the page that draws it, so a host's mount is one call
// (noticeWindow's Contracts tab, the Seat tab's march kind, the guild page's Officers, the pause face's Ritual bag,
// the siege HUD's ring, the held map's march key, the Stable page's cargo, the festival flats' readings, the
// region-boss fold's remains and beacon, the HUD's custody chips). The deps default to nothing bound, no reduction,
// the classic palette until B4a's settings rows land.
import { contractPageModel } from '../../ui/bundle/contractPage.js';
import { contractPageNode } from '../../ui/bundle/contractPageDom.js';
import { officerPanelModel } from '../../ui/bundle/officerPanel.js';
import { officerPanelNode } from '../../ui/bundle/officerPanelDom.js';
import { ritualBagModel } from '../../ui/bundle/ritualBagPage.js';
import { ritualBagNode } from '../../ui/bundle/ritualBagDom.js';
import { siegeVolumeLine, marchKeyRows } from '../../ui/bundle/marchRows.js';
import { siegeVolumeNode, marchKeyRowNode } from '../../ui/bundle/marchRowsDom.js';
import { seatMarchModel } from '../../ui/bundle/seatMarchTab.js';
import { seatMarchBody } from '../../ui/bundle/seatMarchDom.js';
import { wagonManifestModel } from './wagonManifest.js';
import { cargoSectionNode } from './wagonCargoDom.js';
import { lanternCarriers, verseCarrier, merchantCarrier } from './festivalCarriers.js';
import { lanternListNode, versePlaqueNode, merchantChoiceNode } from './festivalCarriersDom.js';
import { harvestArm, beaconArm } from './bossV2Arms.js';
import { harvestContainerNode, beaconNode } from './bossArmsDom.js';
import { custodyChipsNode } from './custodyChipsDom.js';
import { BUNDLE_ACTS } from '../../net/bundle/accessibility.js';

/**
 * @param {{ account: () => string, nowMs?: () => number, keyOf?: (act: string) => (string|null),
 *   reduce?: () => boolean, palette?: () => string, chips?: () => readonly string[] }} deps
 */
export function createBundlePages({ account, nowMs = () => Date.now(), keyOf = () => null, reduce = () => false, palette = () => 'classic', chips = () => [] }) {
  const pageDeps = () => {
    const bound = {};
    for (const act of BUNDLE_ACTS) { const k = keyOf(act); if (k) bound[act] = k; }
    return { bound, reduce: reduce(), palette: palette() };
  };
  return {
    deps: pageDeps,
    contracts: (contracts, hooks = {}) => contractPageNode(contractPageModel(contracts, account(), nowMs(), hooks), pageDeps()),
    seatMarch: (input) => seatMarchBody(seatMarchModel(input), pageDeps()),
    officers: (guild) => officerPanelNode(officerPanelModel(guild, account(), nowMs()), pageDeps()),
    ritualBag: (ledger) => ritualBagNode(ritualBagModel(ledger, account(), nowMs())),
    siegeVolume: (volume, opts = {}) => siegeVolumeNode(volume ? siegeVolumeLine(volume, opts) : '', pageDeps()),
    marchKey: (parcels, region = null) => marchKeyRowNode(marchKeyRows(parcels, region)),
    cargo: (manifests, opts = {}) => cargoSectionNode(wagonManifestModel(manifests, account(), opts)),
    lanterns: (road) => lanternListNode(lanternCarriers(road, nowMs()), pageDeps()),
    verse: (seed) => versePlaqueNode(verseCarrier(seed)),
    merchant: (seed, road) => merchantChoiceNode(merchantCarrier(seed, road, account())),
    remains: (e, opts) => { const arm = harvestArm(e, { nowMs: nowMs(), ...opts }); return arm ? harvestContainerNode(arm, nowMs(), pageDeps()) : null; },
    beacon: (h, px) => { const b = beaconArm(h, nowMs(), px); return b ? beaconNode(b, pageDeps()) : null; },
    chips: () => custodyChipsNode(chips(), pageDeps()),
  };
}
