export const fmtMinutes = (mins: number): string => {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
};

export const fmtTime = (iso: string): string =>
  new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

export const elapsedMinutes = (clockIn: string): number =>
  Math.floor((Date.now() - new Date(clockIn).getTime()) / 60000);
