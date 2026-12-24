export type MotionKind='rise'|'suspend'|'plunge'|'strike'|'breath'|'cast'|'impact';
/** Timed animation markers. They are never read by movement or collision. */
export type MotionBeat=Readonly<{kind:MotionKind;start:number;duration:number;accent:number}>;
