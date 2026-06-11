export const ymdInTz = (date: Date, timeZone: string): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(date);

export const addDaysToYmd = (ymd: string, days: number): string => {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day) + days * 86_400_000).toISOString().slice(0, 10);
};

export const mondayOfWeek = (ymd: string): string => {
  const [year, month, day] = ymd.split('-').map(Number);
  const dayOfWeek = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return addDaysToYmd(ymd, -((dayOfWeek + 6) % 7));
};

export const weekdayIndexOfYmd = (ymd: string): number => {
  const [year, month, day] = ymd.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
};
