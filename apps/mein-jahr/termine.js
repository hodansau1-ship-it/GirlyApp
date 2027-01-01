// Termine für den Apple-Kalender: täglich zur Wunschzeit, dazu monatlich der Backup-Hinweis.
export function reminderFile(time, appName) {
  const [h, m] = time.split(':'), d = new Date(), z = n => String(n).padStart(2, '0'), day = `${d.getFullYear()}${z(d.getMonth() + 1)}${z(d.getDate())}`;
  const first = new Date(d.getFullYear(), d.getMonth() + 1, 1), mon = `${first.getFullYear()}${z(first.getMonth() + 1)}01`, stamp = d.toISOString().replace(/[-:]|\.\d+/g, '');
  const esc = s => s.replace(/[\\;,]/g, c => '\\' + c).replace(/\s*\n\s*/g, ' ');
  const ev = (id, start, rule, text) => ['BEGIN:VEVENT', `UID:${id}-${stamp}@mein-jahr`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, 'DURATION:PT5M', `RRULE:${rule}`, `SUMMARY:${esc(text)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0S', `DESCRIPTION:${esc(text)}`, 'END:VALARM', 'END:VEVENT'];
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mein Jahr//DE', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${esc(appName)}`,
    ...ev('tag', `${day}T${h}${m}00`, 'FREQ=DAILY', 'Welchen Moment möchtest du heute festhalten? ❤️'),
    ...ev('backup', `${mon}T${h}${m}00`, 'FREQ=MONTHLY;BYMONTHDAY=1', `GirlyApp: Zeit für ein Backup in der Dateien-App`), 'END:VCALENDAR', ''].join('\r\n');
}
