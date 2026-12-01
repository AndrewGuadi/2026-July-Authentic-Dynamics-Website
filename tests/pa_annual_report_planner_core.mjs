import assert from 'node:assert/strict';
import {
  buildCalendarInvite, calculateAnnualReportPlan, firstReportYear, formatDate
} from '../authentic_dynamics/static/js/pa-annual-report-planner-core.mjs';

assert.equal(firstReportYear(2020), 2025);
assert.equal(firstReportYear(2024), 2025);
assert.equal(firstReportYear(2025), 2026);
assert.equal(firstReportYear(2026), 2027);
assert.equal(firstReportYear(''), null);
assert.throws(() => firstReportYear('not-a-year'), RangeError);

const common = { today: '2026-11-30' };
const corporation = calculateAnnualReportPlan({
  ...common, entityType: 'business-corporation', reportYear: 2027
});
assert.equal(corporation.dueDate, '2027-06-30');
assert.equal(corporation.feeCents, 700);
assert.equal(corporation.status, 'upcoming');
assert.equal(corporation.enforcementApplies, true);

const nonprofit = calculateAnnualReportPlan({
  ...common, entityType: 'nonprofit-corporation', reportYear: 2027
});
assert.equal(nonprofit.feeCents, 0);
assert.equal(nonprofit.feeLabel, '$0 — no state fee');

const llc = calculateAnnualReportPlan({
  ...common, entityType: 'llc', reportYear: 2027
});
assert.equal(llc.dueDate, '2027-09-30');
assert.equal(llc.feeCents, 700);
assert.equal(llc.carRequired, false);

const nonprofitLlc = calculateAnnualReportPlan({
  ...common, entityType: 'llc', reportYear: 2027, notForProfitPurpose: true
});
assert.equal(nonprofitLlc.feeCents, 0);

const lp = calculateAnnualReportPlan({
  ...common, entityType: 'limited-partnership', reportYear: 2026
});
assert.equal(lp.dueDate, '2026-12-31');
assert.equal(lp.daysRemaining, 31);
assert.equal(lp.status, 'upcoming');

const nonprofitLp = calculateAnnualReportPlan({
  ...common, entityType: 'limited-partnership', reportYear: 2027, notForProfitPurpose: true
});
assert.equal(nonprofitLp.feeCents, 0);

const llp = calculateAnnualReportPlan({
  ...common, entityType: 'llp-lllp', reportYear: 2027
});
assert.equal(llp.dueDate, '2027-12-31');
assert.equal(llp.carRequired, true);

const pllc = calculateAnnualReportPlan({
  ...common, entityType: 'llc', reportYear: 2027, restrictedProfessional: true
});
assert.equal(pllc.carRequired, true);

const other = calculateAnnualReportPlan({
  ...common, entityType: 'other-association', reportYear: 2027
});
assert.equal(other.dueDate, '2027-12-31');
assert.equal(other.feeCents, null);

const exempt = calculateAnnualReportPlan({
  ...common, entityType: 'exempt', reportYear: 2027
});
assert.equal(exempt.status, 'not-required');
assert.equal(exempt.dueDate, null);

const unsure = calculateAnnualReportPlan({
  ...common, entityType: 'unsure', reportYear: 2027
});
assert.equal(unsure.status, 'verify');

const notDue = calculateAnnualReportPlan({
  ...common, entityType: 'llp-lllp', reportYear: 2026, formationYear: 2026
});
assert.equal(notDue.status, 'not-due-yet');
assert.equal(notDue.firstReportYear, 2027);
assert.equal(notDue.carRequired, true);

const formedAfterReportYear = calculateAnnualReportPlan({
  ...common, entityType: 'llp-lllp', reportYear: 2026, formationYear: 2027
});
assert.equal(formedAfterReportYear.carRequired, false);

const overdue = calculateAnnualReportPlan({
  today: '2026-11-30', entityType: 'llc', reportYear: 2026
});
assert.equal(overdue.dueDate, '2026-09-30');
assert.equal(overdue.status, 'overdue');
assert.equal(overdue.enforcementApplies, false);

const dueToday = calculateAnnualReportPlan({
  today: '2026-12-31', entityType: 'limited-partnership', reportYear: 2026
});
assert.equal(dueToday.status, 'due-today');
assert.equal(dueToday.daysRemaining, 0);
assert.equal(formatDate('2027-06-30'), 'June 30, 2027');
assert.throws(() => calculateAnnualReportPlan({
  ...common, entityType: 'llc', reportYear: 2024
}), RangeError);
assert.throws(() => calculateAnnualReportPlan({
  ...common, entityType: 'llc', reportYear: 2027, today: '2026-02-30'
}), TypeError);

const ics = buildCalendarInvite(lp, {
  uid: 'planner-test-1', dtstamp: '20261130T120000Z'
});
assert.match(ics, /DTSTART;VALUE=DATE:20261231/);
assert.match(ics, /DTEND;VALUE=DATE:20270101/);
assert.match(ics, /TRIGGER:-P30D/);
assert.match(ics, /TRIGGER:-P7D/);
assert.match(ics, /https:\/\/file\.dos\.pa\.gov\//);
assert.match(ics, /END:VCALENDAR/);
assert.throws(() => buildCalendarInvite(exempt, { uid: 'x', dtstamp: '20261130T120000Z' }));

console.log('PA annual report planner core checks passed: entity schedules, fees, first-year logic, CAR warnings, transition status and calendar export.');
