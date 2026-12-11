/* One calendar-day helper for the tests, matching the app's localISO(): getFullYear/getMonth/getDate.
   toISOString().slice(0,10) is the UTC day and reads as yesterday between 00:00 and 05:30 IST. */
export function localISO(d = new Date()) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
export function plusDays(n, from = new Date()) {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  d.setDate(d.getDate() + n);
  return localISO(d);
}
