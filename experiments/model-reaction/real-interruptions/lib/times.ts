/** In seconds after the call. If the break comes first, the caller leaves and the action is not done. */
export type Times = { action: number; break: number };
/** With random times, the numbers are the upper limits. */
export type TimeSettings = Times & { isRandom: boolean };

export const MAX_SECONDS = 10;

export const drawTimes = ({ isRandom, ...times }: TimeSettings): Times =>
  isRandom ? { action: drawUpTo(times.action), break: drawUpTo(times.break) } : times;

const drawUpTo = (max: number) => Math.round(Math.random() * max * 10) / 10;

export const describeTimes = (times: Times) => `action ${times.action} s, break ${times.break} s`;
