// @ts-check
// M2-8b: Free Rein's riding law, the one import for a host.
export { VENDOR, freeReinOn, readFreeReinSettings, derive, DEFAULTS, SHIPPED, KEYS, STEERING, THROTTLE, VIEW, GALLOPING, TRAMPLING, SCALING, RIDING, SPEEDS, HEADING_INTERVALS } from './settings.js';
export { TRANSPORT, freeReinState, resetVariables } from './state.js';
export { freeReinFrame, movingLessThanHalfSpeed, POPUPS } from './ride.js';
export { steerFrame, cartTurnMods } from './steer.js';
export { throttleKeys, throttleEase, moveMods } from './throttle.js';
export { tokenFrame, staminaFrame, staminaDrain, tokenCooldown, tryStartCharge, chargeFrame, canRun, showCharges } from './gallop.js';
export { inertiaFrame, slopeFrame, pitchMaxLimit } from './inertia.js';
export { gaitFor, ridingAudioTick, landingSteps, classicLoop, customLoopVolume, neighFrame, startRidingAudio, stopRidingAudio } from './audio.js';
export { ridingPicture, horseRect, animFrameTime, animStep, NATIVE_W, NATIVE_H, SCALE_FACTOR_X } from './draw.js';
export { widgetEnabled, headingFrameCount, sprintRecord, speedFrame, headingFrame, sprintFrame, widgetScale, widgetRect, widgetDraw, WIDGET_ARCHIVE } from './widget.js';
export { trampleGate, expireHits, trampleSkills, trampleOutcome, trampleVoice, TRAMPLE_SKILL } from './trample.js';
export * as clips from './clips.js';
export * as vec from './vec.js';
