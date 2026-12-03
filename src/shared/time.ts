export const nowInSeconds = (): number => Math.floor(Date.now() / 1000);

export const minutesToMs = (minutes: number): number => minutes * 60_000;
