// R7 — shift bucketing. All times stored UTC, IST shift boundaries:
//   A: 06:00 – 14:00, B: 14:00 – 22:00, C: 22:00 – 06:00 (next day)
import type { ShiftCode } from "@jazzu/shared";

const IST_OFFSET_MIN = 5 * 60 + 30;

export function shiftCodeForUtc(utc: Date): ShiftCode {
  const istHour = (utc.getUTCHours() * 60 + utc.getUTCMinutes() + IST_OFFSET_MIN) / 60;
  const h = ((istHour % 24) + 24) % 24;
  if (h >= 6 && h < 14) return "A";
  if (h >= 14 && h < 22) return "B";
  return "C";
}
