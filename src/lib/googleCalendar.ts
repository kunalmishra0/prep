import { calendar_v3, google } from "googleapis";
import { CalendarEventSummary } from "@/types/prep";

export interface GoogleCalendarContext {
  calendar: calendar_v3.Calendar;
  writeCalendarId: string;
  readCalendarIds: string[];
}

export async function getGoogleCalendarContext(): Promise<GoogleCalendarContext | null> {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !privateKey) return null;

  const auth = new google.auth.GoogleAuth({
    credentials: { client_email: email, private_key: privateKey },
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });

  const calendar = google.calendar({ version: "v3", auth });
  const writeCalendarId = process.env.GOOGLE_CALENDAR_ID || "primary";

  const extraIds = (process.env.GOOGLE_READ_CALENDAR_IDS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const idSet = new Set<string>([writeCalendarId, ...extraIds]);

  // Also include any calendars already subscribed in the service account's calendarList
  try {
    const listRes = await calendar.calendarList.list({}, { timeout: 5000 });
    for (const entry of listRes.data.items || []) {
      if (entry.id) idSet.add(entry.id);
    }
  } catch {
    // Non-fatal if calendarList isn't populated or times out
  }

  return {
    calendar,
    writeCalendarId,
    readCalendarIds: Array.from(idSet),
  };
}

export async function fetchEventsAcrossCalendars(
  calendar: calendar_v3.Calendar,
  calendarIds: string[],
  timeMin: string,
  timeMax: string
): Promise<{ events: CalendarEventSummary[]; busyMinutes: number }> {
  const settled = await Promise.allSettled(
    calendarIds.map(async (calId) => {
      const res = await calendar.events.list(
        {
          calendarId: calId,
          timeMin,
          timeMax,
          singleEvents: true,
          orderBy: "startTime",
        },
        { timeout: 5000 }
      );
      return { calId, calName: res.data.summary || calId, items: res.data.items || [] };
    })
  );

  const events: CalendarEventSummary[] = [];
  let busyMinutes = 0;

  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    const { calName, items } = result.value;

    for (const item of items) {
      const allDay = Boolean(item.start?.date && !item.start?.dateTime);
      const start = item.start?.dateTime || item.start?.date || timeMin;
      const end = item.end?.dateTime || item.end?.date || timeMax;
      const diffMins = allDay
        ? 0
        : Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));

      if (!allDay && item.transparency !== "transparent") {
        busyMinutes += diffMins;
      }

      const title = item.summary || "(Busy)";
      const label = calendarIds.length > 1 ? `[${calName}] ${title}` : title;

      events.push({
        id: `${calName}_${item.id || Math.random()}`,
        summary: label,
        start,
        end,
        allDay,
        durationMinutes: diffMins,
      });
    }
  }

  events.sort((a, b) => new Date(a.start).getTime() - new Date(b.start).getTime());
  return { events, busyMinutes };
}

