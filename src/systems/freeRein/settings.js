// @ts-check
// M2-8b (MODS2-PLAN row M2-8): Free Rein 1.4 (RedRoryOTheGlen) off its IL (vendor/free-rein/il):
// LoadSettings' keys in the law's names, with the few derived numbers the mod computes as it reads them. The G keys
// (: the handling, the gallop, the yaw limit, the trample, full speed on travel) read the ruleset through
// modSetting as every mod key does; the P keys (controls, audio, inertia and slope feel, the widget, graphics) are the
// player's.

import { modSetting } from '../modSettings.js';

export const VENDOR = 'free-rein';
export const freeReinOn = () => modSetting(VENDOR, 'Enabled') === true;

export const STEERING = Object.freeze({ Key: 0, Mouse: 1 });
export const THROTTLE = Object.freeze({ Press: 0, Hold: 1 });
export const VIEW = Object.freeze({ Free: 0, Locked: 1 });
export const GALLOPING = Object.freeze({ None: 0, Vanilla: 1, Stamina: 2, Token: 3 });
export const TRAMPLING = Object.freeze({ None: 0, EnemiesOnly: 1, AllEntities: 2 });
export const SCALING = Object.freeze({ DoNotScale: 0, MaintainAspect: 1, ScaleToScreen: 2 });
export const RIDING = Object.freeze({ Vanilla: 0, Horse: 1, DraftHorse: 2, Pony: 3, Camel: 4 });
/** The heading widget's interval choices, in the mod's own order (its int[12]). */
export const HEADING_INTERVALS = Object.freeze([1, 2, 3, 5, 6, 9, 10, 15, 18, 30, 45, 90]);
/** The throttle steps (the mod's float[4]): back, stop, walk, full. */
export const SPEEDS = Object.freeze([-0.25, 0, 0.5, 1]);
/** The riding record ranges in the Expanded Textures archive 10002 (horse) / 10003 (cart): [start, end] by RIDING. */
export const RIDE_ARCHIVE = 10002;
export const RIDE_RANGES = Object.freeze({ 1: [23, 43], 2: [6, 22], 3: [44, 55], 4: [1, 5] });

/** The mod's shipped defaults (modsettings.json), in the law's names. */
export const DEFAULTS = Object.freeze({
  steering: STEERING.Key, throttle: THROTTLE.Press, view: VIEW.Free,
  galloping: GALLOPING.None, gallopMaxStamina: 1.0, gallopStaminaDrain: 1.0, gallopDuration: 2.0, maxGallopTokens: 3, gallopTokenCooldown: 3,
  acceleration: true, moveAcceleration: 1.0, moveBraking: 1.0, turnSpeed: 1.0, turnAcceleration: 1.0, turnBraking: 1.0,
  limitYaw: true, limitYawAngle: 165, trample: TRAMPLING.None, trampleSkill: 20,
  customAudio: true, customAudioVolume: 1.0, playerVocalization: true,
  inertia: true, inertiaSpeed: 1.0, inertiaStrength: 1.0,
  slopeFollow: true, slopeFollowSpeed: 1.0, slopeFollowStrength: 1.0,
  scaling: SCALING.DoNotScale, widgetSpeed: true, speedOffset: [0.5, 0.85], speedScale: 1.0, speedColor: '#ffffffff',
  widgetHeading: true, headingOffset: [0.5, 0.5], headingScale: 1.0, headingColor: '#ffffffff', headingIntervalIndex: 7,
  widgetSprint: true, sprintOffset: [0.1, 0.5], sprintScale: 1.0, sprintColor: '#ffffffff', sprintStaminaFrames: 20,
  showCharge: true, showChargeTime: 2.0,
  rideIndex: RIDING.Vanilla, variantIndex: 0,
  fullSpeedOnTravel: true, textureScaleFactor: 1.0,
});

/** The keys as modsettings.json names them, by the law's name. */
export const KEYS = Object.freeze({
  steering: 'Controls.DefaultSteeringType', throttle: 'Controls.DefaultThrottleType', view: 'Controls.DefaultViewType',
  galloping: 'Handling.Galloping', gallopMaxStamina: 'Handling.GallopMaxStamina', gallopStaminaDrain: 'Handling.GallopStaminaDrain', gallopDuration: 'Handling.GallopDuration', maxGallopTokens: 'Handling.MaxGallopTokens', gallopTokenCooldown: 'Handling.GallopTokenCooldown',
  acceleration: 'Handling.Acceleration', moveAcceleration: 'Handling.MoveAcceleration', moveBraking: 'Handling.MoveBraking', turnSpeed: 'Handling.TurnSpeed', turnAcceleration: 'Handling.TurnAcceleration', turnBraking: 'Handling.TurnBraking',
  limitYaw: 'Handling.LimitYawAngle', limitYawAngle: 'Handling.MaximumYawAngle', trample: 'Handling.Trampling', trampleSkill: 'Handling.HorseTrampleSkill',
  customAudio: 'CustomAudio.Enable', customAudioVolume: 'CustomAudio.Volume', playerVocalization: 'CustomAudio.PlayerSprintVocalization',
  inertia: 'Inertia.Enable', inertiaSpeed: 'Inertia.Speed', inertiaStrength: 'Inertia.Strength',
  slopeFollow: 'SlopeFollowing.Enable', slopeFollowSpeed: 'SlopeFollowing.Speed', slopeFollowStrength: 'SlopeFollowing.Strength',
  scaling: 'Widget.Scaling', widgetSpeed: 'Widget.Speed', speedOffset: 'Widget.SpeedPosition', speedScale: 'Widget.SpeedScale', speedColor: 'Widget.SpeedColor',
  widgetHeading: 'Widget.Heading', headingOffset: 'Widget.HeadingPosition', headingScale: 'Widget.HeadingScale', headingColor: 'Widget.HeadingColor', headingIntervalIndex: 'Widget.HeadingInterval',
  widgetSprint: 'Widget.Sprint', sprintOffset: 'Widget.SprintPosition', sprintScale: 'Widget.SprintScale', sprintColor: 'Widget.SprintColor', sprintStaminaFrames: 'Widget.SprintStaminaFrames',
  showCharge: 'Widget.HideSprint', showChargeTime: 'Widget.HideSprintTime',
  rideIndex: 'Graphics.Riding', variantIndex: 'Graphics.Variant',
  fullSpeedOnTravel: 'Compatibility.FullSpeedOnTravel', textureScaleFactor: 'Compatibility.TextureScaleFactor',
});

/**
 * LoadSettings (IL_109c): every key read, and the numbers the mod derives as it reads: the stamina drain base is
 * `2 - GallopMaxStamina`, the throttle drain `GallopStaminaDrain + 0.5`, the token count starts full, and the sprint
 * widget's frame count is the token count under Token galloping, else the SprintStaminaFrames slider.
 * @param {(vendor: string, key: string) => any} [read]
 */
export function readFreeReinSettings(read = modSetting) {
  const v = (k) => { const x = read(VENDOR, KEYS[k]); return x === undefined || x === null ? DEFAULTS[k] : x; };
  const n = (k) => Number(v(k));
  const b = (k) => v(k) === true;
  const pair = (k) => { const p = v(k); return Array.isArray(p) && p.length === 2 ? [Number(p[0]), Number(p[1])] : DEFAULTS[k]; };
  const s = {
    steering: n('steering'), throttle: n('throttle'), view: n('view'),
    galloping: n('galloping'), gallopMaxStamina: n('gallopMaxStamina'), gallopStaminaDrain: n('gallopStaminaDrain'), gallopDuration: n('gallopDuration'), maxGallopTokens: n('maxGallopTokens'), gallopTokenCooldown: n('gallopTokenCooldown'),
    acceleration: b('acceleration'), moveAcceleration: n('moveAcceleration'), moveBraking: n('moveBraking'), turnSpeed: n('turnSpeed'), turnAcceleration: n('turnAcceleration'), turnBraking: n('turnBraking'),
    limitYaw: b('limitYaw'), limitYawAngle: n('limitYawAngle'), trample: n('trample'), trampleSkill: n('trampleSkill'),
    customAudio: b('customAudio'), customAudioVolume: n('customAudioVolume'), playerVocalization: b('playerVocalization'),
    inertia: b('inertia'), inertiaSpeed: n('inertiaSpeed'), inertiaStrength: n('inertiaStrength'),
    slopeFollow: b('slopeFollow'), slopeFollowSpeed: n('slopeFollowSpeed'), slopeFollowStrength: n('slopeFollowStrength'),
    scaling: n('scaling'), widgetSpeed: b('widgetSpeed'), speedOffset: pair('speedOffset'), speedScale: n('speedScale'), speedColor: String(v('speedColor')),
    widgetHeading: b('widgetHeading'), headingOffset: pair('headingOffset'), headingScale: n('headingScale'), headingColor: String(v('headingColor')), headingIntervalIndex: n('headingIntervalIndex'),
    widgetSprint: b('widgetSprint'), sprintOffset: pair('sprintOffset'), sprintScale: n('sprintScale'), sprintColor: String(v('sprintColor')), sprintStaminaFrames: n('sprintStaminaFrames'),
    showCharge: b('showCharge'), showChargeTime: n('showChargeTime'),
    rideIndex: n('rideIndex'), variantIndex: n('variantIndex'),
    fullSpeedOnTravel: b('fullSpeedOnTravel'), textureScaleFactor: n('textureScaleFactor'),
  };
  return Object.freeze(derive(s));
}

/** The derived numbers, from the keys in the law's names. */
export function derive(s) {
  const tokenMax = s.maxGallopTokens;
  return {
    ...s,
    staminaDrainBase: 2.0 - s.gallopMaxStamina,
    staminaDrainThrottle: s.gallopStaminaDrain + 0.5,
    tokenDuration: s.gallopDuration,
    tokenMax,
    tokenTime: s.gallopTokenCooldown,
    sprintFrameCount: s.galloping === GALLOPING.Token ? tokenMax : s.sprintStaminaFrames,
    headingInterval: HEADING_INTERVALS[s.headingIntervalIndex] ?? HEADING_INTERVALS[7],
  };
}

/** The shipped settings as the law sees them (the test and pin baseline). */
export const SHIPPED = Object.freeze(derive({ ...DEFAULTS }));
