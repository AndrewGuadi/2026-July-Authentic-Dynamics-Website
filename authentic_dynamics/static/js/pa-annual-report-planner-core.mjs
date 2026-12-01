export const DOS_PORTAL_URL = 'https://file.dos.pa.gov/';
export const DOS_ANNUAL_REPORT_URL = 'https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/annual-reports.html';
export const DOS_CAR_URL = 'https://www.pa.gov/agencies/dos/programs/business/types-of-filings-and-registrations/certificates-of-annual-registration';

const RULES = Object.freeze({
  'business-corporation': { label: 'Business corporation', month: 6, day: 30, fee: '$7', feeCents: 700 },
  'nonprofit-corporation': { label: 'Nonprofit corporation', month: 6, day: 30, fee: '$0 — no state fee', feeCents: 0 },
  llc: { label: 'Limited liability company (LLC)', month: 9, day: 30, fee: '$7', feeCents: 700, notForProfit: true, professional: true },
  'limited-partnership': { label: 'Limited partnership (LP)', month: 12, day: 31, fee: '$7', feeCents: 700, notForProfit: true },
  'llp-lllp': { label: 'Limited liability partnership / limited liability limited partnership', month: 12, day: 31, fee: '$7', feeCents: 700, car: true },
  'other-association': { label: 'Other filing association', month: 12, day: 31, fee: 'Confirm in the filing portal', feeCents: null },
  exempt: { label: 'Sole proprietorship or general partnership (not an LLP)', exempt: true },
  unsure: { label: 'Another or unknown entity type', unsure: true }
});

const isoDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TypeError('Use a valid date in YYYY-MM-DD format.');
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    throw new TypeError('Use a real calendar date.');
  }
  return date;
};

export function firstReportYear(formationYear) {
  if (formationYear === null || formationYear === undefined || formationYear === '') return null;
  const year = Number(formationYear);
  if (!Number.isInteger(year) || year < 1800 || year > 2100) {
    throw new RangeError('Enter a valid formation or Pennsylvania registration year.');
  }
  return Math.max(2025, year + 1);
}

export function formatDate(value) {
  const date = isoDate(value);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC'
  }).format(date);
}

export function calculateAnnualReportPlan({
  entityType, reportYear, formationYear = null, notForProfitPurpose = false,
  restrictedProfessional = false, today
}) {
  const rule = RULES[entityType];
  if (!rule) throw new TypeError('Choose a supported entity type.');
  const year = Number(reportYear);
  if (!Number.isInteger(year) || year < 2025 || year > 2100) {
    throw new RangeError('Choose a report year from 2025 onward.');
  }
  const todayDate = isoDate(today);
  const formation = formationYear === null || formationYear === undefined || formationYear === ''
    ? null : Number(formationYear);
  const firstYear = formation === null ? null : firstReportYear(formation);
  const carRequired = Boolean(rule.car || (entityType === 'llc' && restrictedProfessional)) &&
    (formation === null || formation <= year);

  if (rule.exempt) {
    return { status: 'not-required', entityType, entityLabel: rule.label, reportYear: year,
      firstReportYear: firstYear, dueDate: null, feeLabel: 'No annual report required' };
  }
  if (rule.unsure) {
    return { status: 'verify', entityType, entityLabel: rule.label, reportYear: year,
      firstReportYear: firstYear, dueDate: null, feeLabel: 'Confirm with the Department of State' };
  }
  if (firstYear !== null && year < firstYear) {
    return { status: 'not-due-yet', entityType, entityLabel: rule.label, reportYear: year,
      firstReportYear: firstYear, dueDate: null, feeLabel: 'No report due for this year', carRequired };
  }

  const notForProfit = Boolean(notForProfitPurpose) && Boolean(rule.notForProfit);
  const feeCents = notForProfit ? 0 : rule.feeCents;
  const feeLabel = notForProfit ? '$0 — not-for-profit purpose' : rule.fee;
  const dueDate = `${year}-${String(rule.month).padStart(2, '0')}-${String(rule.day).padStart(2, '0')}`;
  const due = isoDate(dueDate);
  const daysRemaining = Math.round((due.getTime() - todayDate.getTime()) / 86400000);
  return {
    status: daysRemaining > 0 ? 'upcoming' : daysRemaining === 0 ? 'due-today' : 'overdue',
    entityType, entityLabel: rule.label, reportYear: year, firstReportYear: firstYear,
    dueDate, feeLabel, feeCents, daysRemaining, carRequired,
    enforcementApplies: year >= 2027
  };
}

function escapeIcs(value) {
  return String(value).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,').replace(/;/g, '\\;');
}

function foldIcsLine(line) {
  const chunks = [];
  let current = '';
  for (const character of line) {
    if (current.length >= 70) {
      chunks.push(current);
      current = ' ';
    }
    current += character;
  }
  chunks.push(current);
  return chunks.join('\r\n');
}

export function buildCalendarInvite(plan, { uid, dtstamp }) {
  if (!plan?.dueDate || !uid || !dtstamp) throw new TypeError('A calculated deadline and calendar identifiers are required.');
  const due = isoDate(plan.dueDate);
  const end = new Date(due.getTime() + 86400000);
  const compact = value => value.toISOString().slice(0, 10).replace(/-/g, '');
  const summary = `PA Annual Report due - ${plan.entityLabel} (${plan.reportYear})`;
  const description = [
    `File the Pennsylvania annual report by ${formatDate(plan.dueDate)}.`,
    `Entity: ${plan.entityLabel}.`,
    `Report year: ${plan.reportYear}.`,
    `State filing fee: ${plan.feeLabel}.`,
    `Official filing portal: ${DOS_PORTAL_URL}`,
    `Requirements: ${DOS_ANNUAL_REPORT_URL}`
  ].join('\n');
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Authentic Dynamics//PA Annual Report Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:PA Annual Report Reminders',
    'BEGIN:VEVENT',
    `UID:${escapeIcs(uid)}@authenticdynamics.com`,
    `DTSTAMP:${dtstamp}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `DESCRIPTION:${escapeIcs(description)}`,
    `URL:${DOS_PORTAL_URL}`,
    `DTSTART;VALUE=DATE:${compact(due)}`,
    `DTEND;VALUE=DATE:${compact(end)}`,
    'BEGIN:VALARM',
    'TRIGGER:-P30D',
    'ACTION:DISPLAY',
    'DESCRIPTION:PA annual report due in 30 days',
    'END:VALARM',
    'BEGIN:VALARM',
    'TRIGGER:-P7D',
    'ACTION:DISPLAY',
    'DESCRIPTION:PA annual report due in 7 days',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}
