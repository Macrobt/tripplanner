// Dates and time zones. All times in the data are local times of the place.

export function todayIn(tz) {
  // Date YYYY-MM-DD in the given time zone
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  return parts;
}

export function nowMinutesIn(tz) {
  const f = new Intl.DateTimeFormat('it-IT', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const [h, m] = f.format(new Date()).split(':').map(Number);
  return h * 60 + m;
}

export function toMinutes(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export function formatMinutes(min) {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
}

export function duration(min) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

export function utcOffsetLabel(tz, isoDate) {
  try {
    const d = isoDate ? new Date(`${isoDate}T12:00:00Z`) : new Date();
    const name = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' })
      .formatToParts(d).find((p) => p.type === 'timeZoneName').value;
    return name.replace('GMT', 'UTC').replace(/^UTC$/, 'UTC+0');
  } catch { return ''; }
}

export function tzCity(tz) {
  const map = { 'Europe/Rome': 'Roma', 'Asia/Tokyo': 'Giappone', 'Europe/London': 'Londra', 'America/New_York': 'New York' };
  return map[tz] || tz.split('/').pop().replace(/_/g, ' ');
}

const fmtLong = new Intl.DateTimeFormat('it-IT', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fmtShortWd = new Intl.DateTimeFormat('it-IT', { weekday: 'short', timeZone: 'UTC' });
const fmtDayMonth = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const asUTC = (iso) => new Date(`${iso}T00:00:00Z`);

export function longDate(iso) {
  const s = fmtLong.format(asUTC(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function shortWeekday(iso) { return fmtShortWd.format(asUTC(iso)).replace('.', ''); }
export function dayMonth(iso) { return fmtDayMonth.format(asUTC(iso)).replace('.', ''); }
export function dayNumber(iso) { return asUTC(iso).getUTCDate(); }

export function daysBetween(aIso, bIso) {
  return Math.round((asUTC(bIso) - asUTC(aIso)) / 86400000);
}
