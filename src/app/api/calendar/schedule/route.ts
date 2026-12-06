import { NextResponse } from "next/server";
import { fetchEventsAcrossCalendars, getGoogleCalendarContext } from "@/lib/googleCalendar";

interface TaskInput {
  id: string;
  title: string;
  track: string;
  est_minutes: number;
  linked_url?: string | null;
}

export async function POST(request: Request) {
  try {
    const ctx = await getGoogleCalendarContext();
    if (!ctx) {
      return NextResponse.json(
        {
          configured: false,
          error:
            "Set GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, and GOOGLE_CALENDAR_ID to enable auto-scheduling.",
        },
        { status: 400 }
      );
    }

    const body = (await request.json()) as { date?: string; tasks?: TaskInput[] };
    const tasks = body.tasks || [];
    if (tasks.length === 0) {
      return NextResponse.json({ scheduled: [], message: "No pending tasks to schedule." });
    }

    const istDate =
      body.date ||
      new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());

    const dayStart = new Date(`${istDate}T08:00:00+05:30`);
    const dayEnd = new Date(`${istDate}T23:00:00+05:30`);

    // Check busy blocks across ALL shared calendars (Exams, Holidays, Tasks, Primary)
    const { events } = await fetchEventsAcrossCalendars(
      ctx.calendar,
      ctx.readCalendarIds,
      dayStart.toISOString(),
      dayEnd.toISOString()
    );

    const busyIntervals = events
      .filter((ev) => !ev.allDay)
      .map((ev) => ({
        start: new Date(ev.start).getTime(),
        end: new Date(ev.end).getTime(),
      }))
      .sort((a, b) => a.start - b.start);

    let cursor = Math.max(dayStart.getTime(), Date.now() + 10 * 60 * 1000);
    cursor = Math.ceil(cursor / (15 * 60 * 1000)) * (15 * 60 * 1000);

    const scheduled: Array<{ taskId: string; eventId: string; start: string; end: string }> = [];

    for (const task of tasks) {
      const durationMs = Math.max(15, task.est_minutes) * 60 * 1000;

      let placed = false;
      while (cursor + durationMs <= dayEnd.getTime()) {
        const slotEnd = cursor + durationMs;
        const conflict = busyIntervals.find((b) => cursor < b.end && slotEnd > b.start);
        if (!conflict) {
          placed = true;
          break;
        }
        cursor = Math.ceil((conflict.end + 5 * 60 * 1000) / (15 * 60 * 1000)) * (15 * 60 * 1000);
      }

      if (!placed) break;

      const startISO = new Date(cursor).toISOString();
      const endISO = new Date(cursor + durationMs).toISOString();

      const created = await ctx.calendar.events.insert({
        calendarId: ctx.writeCalendarId,
        requestBody: {
          summary: `[Prep HQ · ${task.track}] ${task.title}`,
          description: task.linked_url
            ? `Auto-scheduled by Prep HQ.\nResource: ${task.linked_url}`
            : "Auto-scheduled by Prep HQ.",
          start: { dateTime: startISO, timeZone: "Asia/Kolkata" },
          end: { dateTime: endISO, timeZone: "Asia/Kolkata" },
        },
      });

      busyIntervals.push({ start: cursor, end: cursor + durationMs });
      cursor = cursor + durationMs + 10 * 60 * 1000;

      scheduled.push({
        taskId: task.id,
        eventId: created.data.id || "",
        start: startISO,
        end: endISO,
      });
    }

    return NextResponse.json({
      configured: true,
      scheduled,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to schedule events",
      },
      { status: 500 }
    );
  }
}
