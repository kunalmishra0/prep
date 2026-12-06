export const GMAIL_APPS_SCRIPT_TEMPLATE = `/**
 * Prep HQ — Automated Gmail Job Alert Forwarder (Google Apps Script)
 * Setup on your dedicated job-alerts Gmail inbox:
 * 1. Go to https://script.google.com -> New Project -> paste this code.
 * 2. Set PREP_HQ_ENDPOINT and JOB_INGEST_SECRET below (must match your Vercel / .env.local secret).
 * 3. Add a Time-driven Trigger -> run "forwardEligibleJobAlerts" every 1 hour (or 6 hours).
 */
const PREP_HQ_ENDPOINT = "https://YOUR_VERCEL_DOMAIN.vercel.app/api/jobs/ingest";
const JOB_INGEST_SECRET = "PASTE_YOUR_JOB_INGEST_SECRET_HERE";

// Matches alerts from LinkedIn, Unstop, Wellfound, Instahyre, Cutshort, Peerlist, Internshala, YC
const SEARCH_QUERY =
  'is:unread (from:linkedin OR from:unstop OR from:wellfound OR from:angel.co OR from:instahyre OR from:cutshort OR from:peerlist OR from:internshala OR from:ycombinator) (intern OR internship OR 2028 OR software OR ai OR ml OR python) newer_than:3d';

function forwardEligibleJobAlerts() {
  const threads = GmailApp.search(SEARCH_QUERY, 0, 25);
  if (!threads.length) return;

  const emails = [];
  for (const thread of threads) {
    const messages = thread.getMessages();
    const latest = messages[messages.length - 1];
    emails.push({
      messageId: latest.getId(),
      from: latest.getFrom(),
      subject: latest.getSubject(),
      date: latest.getDate().toISOString(),
      bodyText: latest.getPlainBody().slice(0, 12000),
    });
    thread.markRead();
  }

  const res = UrlFetchApp.fetch(PREP_HQ_ENDPOINT, {
    method: "post",
    contentType: "application/json",
    headers: { "x-ingest-secret": JOB_INGEST_SECRET },
    payload: JSON.stringify({ emails }),
    muteHttpExceptions: true,
  });

  Logger.log("Prep HQ ingest response (" + res.getResponseCode() + "): " + res.getContentText());
}
`;
