import { NextResponse } from "next/server";
import { google } from "googleapis";
import { CalendarEventSummary } from "@/types/prep";

function getGoogleAuth() {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n");
  if (!email || !privateKey) return null;

  return new google.auth.GoogleAuth({
    credentials: {
      client_email: email,
      private_key: privateKey,
    },
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });
}

export async function GET(request: Request) {
  try {
    const auth = getGoogleAuth();
    if (!auth) {
      return NextResponse.json({
        configured: false,
        events: [],
        busyMinutes: 0,
        message: "Google Service Account env vars not configured yet.",
      });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date"); // YYYY-MM-DD in IST
    const now = new Date();
    const istDate =
      dateParam ||
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(now);

    const timeMin = new Date(`${istDate}T00:00:00+05:30`).toISOString();
    const timeMax = new Date(`${istDate}T23:59:59+05:30`).toISOString();

    const calendar = google.calendar({ version: "v3", auth });
    const calendarId = process.env.GOOGLE_CALENDAR_ID || "primary";

    const response = await calendar.events.list({
      calendarId,
      timeMin,
      timeMax,
      singleEvents: true,
      orderBy: "startTime",
    });

    const items = response.data.items || [];
    let busyMinutes = 0;

    const events: CalendarEventSummary[] = items.map((item) => {
      const allDay = Boolean(item.start?.date && !item.start?.dateTime);
      const start = item.start?.dateTime || item.start?.date || timeMin;
      const end = item.end?.dateTime || item.end?.date || timeMax;
      const diffMins = allDay
        ? 0
        : Math.max(0, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));

      if (!allDay && item.transparency !== "transparent") {
        busyMinutes += diffMins;
      }

      return {
        id: item.id || String(Math.random()),
        summary: item.summary || "(Busy)",
        start,
        end,
        allDay,
        durationMinutes: diffMins,
      };
    });

    return NextResponse.json({
      configured: true,
      date: istDate,
      events,
      busyMinutes,
    });
  } catch (error) {
    return NextResponse.json(
      {
        configured: true,
        events: [],
        busyMinutes: 0,
        error: error instanceof Error ? error.message : "Failed to fetch Google Calendar",
      },
      { status: 500 }
    );
  }
}
