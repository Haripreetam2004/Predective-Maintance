export interface CalendarEventItem {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  kind: 'failure' | 'service' | 'imported' | 'custom';
  assetCode?: string;
  detail?: string;
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortDate(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function parseIcsCalendar(raw: string): CalendarEventItem[] {
  const events: CalendarEventItem[] = [];
  // Unfold folded iCalendar lines
  const unfolded = raw.replace(/\r?\n[ \t]/g, '');
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);

  blocks.forEach((block, idx) => {
    const endIdx = block.search(/END:VEVENT/i);
    const body = endIdx >= 0 ? block.slice(0, endIdx) : block;
    const summaryMatch = body.match(/SUMMARY[^:]*:([^\r\n]+)/i);
    const dtStartMatch = body.match(/DTSTART[^:]*:(\d{4})(\d{2})(\d{2})/i);
    const descMatch = body.match(/DESCRIPTION[^:]*:([^\r\n]+)/i);

    if (summaryMatch && dtStartMatch) {
      const dateStr = `${dtStartMatch[1]}-${dtStartMatch[2]}-${dtStartMatch[3]}`;
      events.push({
        id: `ics-${idx}-${Date.now()}`,
        title: summaryMatch[1].replace(/\\,/g, ',').replace(/\\n/g, ' ').trim(),
        date: dateStr,
        kind: 'imported',
        detail: descMatch ? descMatch[1].replace(/\\n/g, ' ').trim() : 'Imported calendar event',
      });
    }
  });

  return events;
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/,/g, '\\,').replace(/;/g, '\\;').replace(/\r?\n/g, '\\n');
}

function formatIcsDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    d.getUTCFullYear().toString() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    'T' +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    'Z'
  );
}

export function exportEventsToIcs(events: { title: string; date: Date; description: string }[], filename: string) {
  const stamp = formatIcsDateTime(new Date());
  const vevents = events
    .map((ev, i) => {
      const start = formatIcsDateTime(ev.date);
      const end = formatIcsDateTime(new Date(ev.date.getTime() + 60 * 60 * 1000));
      return [
        'BEGIN:VEVENT',
        `UID:rotorsense-${Date.now()}-${i}@local`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${start}`,
        `DTEND:${end}`,
        `SUMMARY:${escapeIcsText(ev.title)}`,
        `DESCRIPTION:${escapeIcsText(ev.description)}`,
        'BEGIN:VALARM',
        'TRIGGER:-PT24H',
        'ACTION:DISPLAY',
        `DESCRIPTION:${escapeIcsText(ev.title)}`,
        'END:VALARM',
        'END:VEVENT',
      ].join('\r\n');
    })
    .join('\r\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//RotorSense//Predictive Maintenance//EN',
    'CALSCALE:GREGORIAN',
    vevents,
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
