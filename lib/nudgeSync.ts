import { calendarClient } from "./sheets";
import { parseCompletedDates, readSheetRows } from "./habitSheet";
import { HABIT_NAMES } from "./constants";
import { dateInZone, getNudge, NUDGE_TIMEZONE, type Nudge } from "./nudges";

export const NUDGE_EVENT_START = "18:00";
export const NUDGE_EVENT_END = "18:15";
const OWNER_KEY = "habitTrackerNudgeDate";

export type NudgeSyncResult =
  | { status: "disabled" }
  | { status: "created" | "updated" | "skipped"; date: string; nudges: Nudge[] };

/**
 * Upsert today's app-owned "Habits" event. Found by a private extended property,
 * so the user's own events (even ones titled "Habits") are never touched.
 */
export const syncNudgeEvent = async (now = new Date()): Promise<NudgeSyncResult> => {
  const calendarId = process.env.GOOGLE_CALENDAR_ID;
  if (!calendarId) return { status: "disabled" };

  const today = dateInZone(now, NUDGE_TIMEZONE);
  const completed = parseCompletedDates(await readSheetRows());
  const nudges = HABIT_NAMES
    .map(habit => getNudge(habit, new Set(completed[habit].map(e => e.date)), today))
    .filter((n): n is Nudge => n !== null);

  const existing = (await calendarClient.events.list({
    calendarId,
    privateExtendedProperty: [`${OWNER_KEY}=${today}`],
    singleEvents: true,
  })).data.items?.[0];

  if (!existing && nudges.length === 0) return { status: "skipped", date: today, nudges };

  const body = {
    summary: nudges.length
      ? `Habits: ${nudges.map(n => (n.status === "warning" ? `⚠️ ${n.habit}` : n.habit)).join(", ")}`
      : "Habits: all done ✓",
    description: nudges.map(n => n.message).join("\n"),
    start: { dateTime: `${today}T${NUDGE_EVENT_START}:00`, timeZone: NUDGE_TIMEZONE },
    end: { dateTime: `${today}T${NUDGE_EVENT_END}:00`, timeZone: NUDGE_TIMEZONE },
    // Reminders are per-user: the calendar owner gets their own default
    // notifications for this calendar, not anything set by the service account.
    reminders: { useDefault: true },
    extendedProperties: { private: { [OWNER_KEY]: today } },
  };

  if (existing?.id) {
    await calendarClient.events.patch({ calendarId, eventId: existing.id, requestBody: body });
    return { status: "updated", date: today, nudges };
  }
  await calendarClient.events.insert({ calendarId, requestBody: body });
  return { status: "created", date: today, nudges };
};
