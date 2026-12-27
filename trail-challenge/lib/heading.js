import { norm } from './geo';

/** iPhones need permission, and only ask for it right after a tap. */
export async function askForCompass() {
  const D = globalThis.DeviceOrientationEvent;
  if (!D) return false;
  if (typeof D.requestPermission !== 'function') return true;
  try { return (await D.requestPermission()) === 'granted'; } catch { return false; }
}

/** Calls back with the true heading of the top of the screen, in degrees. */
export function watchHeading(declination, onHeading) {
  const read = (e) => {
    let magnetic = null;
    if (typeof e.webkitCompassHeading === 'number' && e.webkitCompassHeading >= 0) magnetic = e.webkitCompassHeading;
    else if (e.absolute && e.alpha != null) magnetic = 360 - e.alpha;
    if (magnetic == null) return;
    const screenTurn = globalThis.screen?.orientation?.angle ?? 0;
    onHeading(norm(magnetic + declination + screenTurn));
  };
  const kinds = ['deviceorientationabsolute', 'deviceorientation'];
  kinds.forEach((k) => addEventListener(k, read));
  return () => kinds.forEach((k) => removeEventListener(k, read));
}
