import { NextResponse } from "next/server";
import { fetchEventsAcrossCalendars, getGoogleCalendarContext } from "@/lib/googleCalendar";

export async function GET(request: Request) {
  try {
    const ctx = await getGoogleCalendarContext();
    if (!ctx) {
      return NextResponse.json({
        configured: false,
        events: [],
        busyMinutes: 0,
        message: "Google Service Account env vars not configured yet.",
      });
    }

    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get("date");
    const istDate =
      dateParam ||
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const timeMin = new Date(`${istDate}T00:00:00+05:30`).toISOString();
    const timeMax = new Date(`${istDate}T23:59:59+05:30`).toISOString();

    const { events, busyMinutes } = await fetchEventsAcrossCalendars(
      ctx.calendar,
      ctx.readCalendarIds,
      timeMin,
      timeMax
    );

    return NextResponse.json({
      configured: true,
      date: istDate,
      calendarCount: ctx.readCalendarIds.length,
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
