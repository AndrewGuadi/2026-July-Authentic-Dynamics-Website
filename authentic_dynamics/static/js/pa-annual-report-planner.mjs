import {
  DOS_ANNUAL_REPORT_URL, DOS_CAR_URL, DOS_PORTAL_URL,
  buildCalendarInvite, calculateAnnualReportPlan, formatDate
} from './pa-annual-report-planner-core.mjs';

const root = document.querySelector('[data-pa-report-planner]');
if (root) {
  const form = root.querySelector('#pa-report-form');
  const entityType = root.querySelector('#entity-type');
  const reportYear = root.querySelector('#report-year');
  const formationYear = root.querySelector('#formation-year');
  const notForProfit = root.querySelector('#not-for-profit');
  const restrictedProfessional = root.querySelector('#restricted-professional');
  const notForProfitWrap = root.querySelector('#not-for-profit-wrap');
  const professionalWrap = root.querySelector('#pllc-wrap');
  const result = root.querySelector('#planner-result');
  const status = root.querySelector('#planner-status');
  const alerts = root.querySelector('#plan-alerts');
  const downloadActions = root.querySelector('#plan-download-actions');
  const calendarButton = root.querySelector('#download-calendar');
  const checklistDownload = root.querySelector('#download-checklist');
  const checklist = [...root.querySelectorAll('[data-check-item]')];
  const progress = root.querySelector('#checklist-progress');
  const remember = root.querySelector('#remember-plan');
  const saveStatus = root.querySelector('#save-status');
  const clearButton = root.querySelector('#clear-plan');
  const currentYear = Number(root.dataset.currentYear);
  const storageKey = 'ad-pa-annual-report-plan-v1';
  let currentPlan = null;
  let storageAvailable = true;

  try {
    window.localStorage.getItem(storageKey);
  } catch {
    storageAvailable = false;
    remember.disabled = true;
    saveStatus.textContent = 'This browser blocks local storage. Download a calendar reminder or checklist to keep a copy.';
  }

  function todayInPennsylvania() {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(new Date());
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
  }

  function setOptionalFields() {
    const type = entityType.value;
    notForProfitWrap.hidden = !['llc', 'limited-partnership'].includes(type);
    professionalWrap.hidden = type !== 'llc';
    if (notForProfitWrap.hidden) notForProfit.checked = false;
    if (professionalWrap.hidden) restrictedProfessional.checked = false;
  }

  function updateProgress() {
    const ready = checklist.filter(item => item.checked).length;
    progress.textContent = `${ready} of ${checklist.length} details ready`;
  }

  function snapshot() {
    return {
      entityType: entityType.value,
      reportYear: reportYear.value,
      formationYear: formationYear.value,
      notForProfitPurpose: notForProfit.checked,
      restrictedProfessional: restrictedProfessional.checked,
      checklist: checklist.map(item => item.checked)
    };
  }

  function persist() {
    if (!remember.checked || !storageAvailable) return;
    if (!entityType.value) {
      saveStatus.textContent = 'Choose an entity type before saving this plan.';
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(snapshot()));
      saveStatus.textContent = 'Saved on this device. Entity type, years, entity options and checklist states are stored.';
    } catch {
      saveStatus.textContent = 'The browser could not save this plan. Use a download to keep a copy.';
    }
  }

  function addAlert(message, linkText, linkUrl) {
    const paragraph = document.createElement('p');
    paragraph.append(document.createTextNode(message));
    if (linkText && linkUrl) {
      paragraph.append(document.createTextNode(' '));
      const link = document.createElement('a');
      link.href = linkUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = linkText;
      paragraph.append(link);
    }
    alerts.append(paragraph);
  }

  function statusLabel(plan) {
    if (plan.status === 'upcoming') return `${plan.daysRemaining} days remaining`;
    if (plan.status === 'due-today') return 'Due today';
    if (plan.status === 'overdue') return 'Past due — check status';
    if (plan.status === 'not-due-yet') return 'Not due yet';
    if (plan.status === 'not-required') return 'Not required';
    return 'Confirm with DOS';
  }

  function summaryFor(plan) {
    if (plan.status === 'not-required') {
      return 'Pennsylvania lists sole proprietorships and general partnerships that are not limited liability partnerships among the types that do not file an annual report. Other licenses, tax filings or registrations may still apply.';
    }
    if (plan.status === 'verify') {
      return 'This entity type is not covered by the quick planner. Check the Department of State’s complete list before deciding whether a report is required.';
    }
    if (plan.status === 'not-due-yet') {
      return `No annual report is due for ${plan.reportYear} based on the formation year entered. The first report is due in calendar year ${plan.firstReportYear}; Pennsylvania’s requirement began in 2025.`;
    }
    if (plan.status === 'overdue') {
      return 'The selected deadline has passed. Check the entity’s current status in the official business search and file promptly if the entity is active and the report is still outstanding.';
    }
    if (plan.status === 'due-today') {
      return 'The filing deadline is today. Check the current record, complete the report and save the filed document from the state portal.';
    }
    return 'The filing window begins January 1 of the report year. The online form can prefill information already on file; review it so the report is current when submitted.';
  }

  function renderPlan({ focus = true } = {}) {
    currentPlan = calculateAnnualReportPlan({
      entityType: entityType.value,
      reportYear: Number(reportYear.value),
      formationYear: formationYear.value ? Number(formationYear.value) : null,
      notForProfitPurpose: notForProfit.checked,
      restrictedProfessional: restrictedProfessional.checked,
      today: todayInPennsylvania()
    });

    const plan = currentPlan;
    root.querySelector('#plan-state').textContent = statusLabel(plan);
    root.querySelector('#planner-result-title').textContent =
      plan.status === 'not-required' ? 'No annual report for this entity type'
        : plan.status === 'verify' ? 'Confirm your entity type'
          : plan.status === 'not-due-yet' ? 'Your first report is due later'
            : 'Your annual report';
    root.querySelector('#plan-deadline').textContent = plan.dueDate ? formatDate(plan.dueDate)
      : plan.status === 'not-due-yet' ? 'Not due in this year' : 'Not applicable';
    root.querySelector('#plan-fee').textContent = plan.feeLabel;
    root.querySelector('#plan-first-year').textContent = plan.firstReportYear ?? 'Not entered';
    root.querySelector('#plan-year').textContent = plan.reportYear;
    root.querySelector('#plan-summary').textContent = summaryFor(plan);

    alerts.replaceChildren();
    if (plan.status === 'overdue') {
      addAlert('The Department’s business search can show whether the entity is active and whether the report is recorded. This planner cannot verify filing status or calculate penalties.', 'Check the business record', 'https://file.dos.pa.gov/search/business');
    }
    if (plan.enforcementApplies) {
      addAlert('Starting with annual reports due in 2027, the Department says a missed report can lead to administrative dissolution, cancellation or termination six months after the deadline, with loss of name protection.', 'Read the official annual report guidance', DOS_ANNUAL_REPORT_URL);
    }
    if (plan.carRequired) {
      addAlert('Separate filing: LLPs, LLLPs and restricted professional companies (PLLC/RPCs) in existence on December 31 also have a Certificate of Annual Registration due April 15. This planner does not calculate that filing or its fee.', 'Read the Certificate of Annual Registration rules', DOS_CAR_URL);
    }
    if (plan.feeCents === null && plan.dueDate) {
      addAlert('The Department’s published fee list does not specify a fee here. Confirm the current amount in Business Filing Services before submitting.');
    }
    alerts.hidden = alerts.childElementCount === 0;

    const hasDeadline = Boolean(plan.dueDate);
    downloadActions.hidden = !hasDeadline;
    calendarButton.hidden = !hasDeadline || plan.status === 'overdue';
    root.querySelector('#filing-checklist').hidden = !hasDeadline;
    updateProgress();
    result.hidden = false;
    status.classList.remove('is-error');
    status.textContent = plan.status === 'upcoming'
      ? `Deadline calculated. ${plan.daysRemaining} days remain.`
      : plan.status === 'overdue' ? 'Deadline calculated. Review the official filing status.'
        : plan.status === 'due-today' ? 'Deadline calculated. The report is due today.'
          : 'Your filing guidance is ready.';
    if (focus) root.querySelector('#planner-result-title').focus();
    persist();
  }

  function invalidate() {
    if (!currentPlan) return;
    currentPlan = null;
    result.hidden = true;
    status.textContent = 'Your selections changed. Check the deadline again to refresh the plan.';
  }

  function downloadBlob(content, filename, mimeType) {
    const objectUrl = URL.createObjectURL(new Blob([content], { type: mimeType }));
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    root.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  }

  function restoreSavedPlan() {
    if (!storageAvailable) return;
    let saved;
    try {
      const raw = window.localStorage.getItem(storageKey);
      if (!raw) return;
      saved = JSON.parse(raw);
    } catch {
      window.localStorage.removeItem(storageKey);
      return;
    }
    const entityValues = new Set([...entityType.options].map(option => option.value));
    const yearValues = new Set([...reportYear.options].map(option => option.value));
    const savedFormationYear = saved?.formationYear ? Number(saved.formationYear) : null;
    if (!saved || !saved.entityType || !entityValues.has(saved.entityType) || !yearValues.has(String(saved.reportYear)) ||
        (saved.formationYear && (!Number.isInteger(savedFormationYear) || savedFormationYear < 1800 || savedFormationYear > currentYear))) {
      window.localStorage.removeItem(storageKey);
      return;
    }
    entityType.value = saved.entityType;
    reportYear.value = String(saved.reportYear);
    formationYear.value = saved.formationYear || '';
    notForProfit.checked = saved.notForProfitPurpose === true;
    restrictedProfessional.checked = saved.restrictedProfessional === true;
    if (Array.isArray(saved.checklist)) {
      checklist.forEach((item, index) => { item.checked = saved.checklist[index] === true; });
    }
    remember.checked = true;
    setOptionalFields();
    updateProgress();
    renderPlan({ focus: false });
    saveStatus.textContent = 'Your saved plan was restored from this device.';
  }

  form.addEventListener('submit', event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    try {
      renderPlan();
    } catch (error) {
      result.hidden = true;
      currentPlan = null;
      status.classList.add('is-error');
      status.textContent = error.message;
    }
  });

  form.addEventListener('change', () => {
    setOptionalFields();
    invalidate();
    persist();
  });
  form.addEventListener('input', invalidate);

  remember.addEventListener('change', () => {
    if (remember.checked) {
      persist();
    } else {
      if (storageAvailable) {
        try { window.localStorage.removeItem(storageKey); } catch { /* Storage is optional. */ }
      }
      saveStatus.textContent = 'Saved plan removed from this device.';
    }
  });

  checklist.forEach(item => item.addEventListener('change', () => {
    updateProgress();
    persist();
  }));

  clearButton.addEventListener('click', () => {
    form.reset();
    entityType.value = '';
    reportYear.value = String(currentYear);
    formationYear.value = '';
    notForProfit.checked = false;
    restrictedProfessional.checked = false;
    checklist.forEach(item => { item.checked = false; });
    remember.checked = false;
    if (storageAvailable) {
      try { window.localStorage.removeItem(storageKey); } catch { /* Storage is optional. */ }
    }
    currentPlan = null;
    result.hidden = true;
    status.classList.remove('is-error');
    status.textContent = 'Cleared. Choose an entity type and report year to start again.';
    saveStatus.textContent = 'Saved plan removed from this device.';
    setOptionalFields();
    updateProgress();
    entityType.focus();
  });

  calendarButton.addEventListener('click', () => {
    if (!currentPlan?.dueDate || currentPlan.status === 'overdue') return;
    const uid = window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : `pa-report-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const dtstamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const calendar = buildCalendarInvite(currentPlan, { uid, dtstamp });
    downloadBlob(calendar, `pa-annual-report-${currentPlan.reportYear}.ics`, 'text/calendar;charset=utf-8');
    status.textContent = 'Calendar reminder download requested. Your calendar app controls how alerts are handled.';
  });

  checklistDownload.addEventListener('click', () => {
    if (!currentPlan?.dueDate) return;
    const items = checklist.map(item => `${item.checked ? '[x]' : '[ ]'} ${item.parentElement.textContent.trim()}`);
    const text = [
      'Pennsylvania Annual Report Preparation Checklist',
      `Entity type: ${currentPlan.entityLabel}`,
      `Report year: ${currentPlan.reportYear}`,
      `Deadline: ${formatDate(currentPlan.dueDate)}`,
      `State filing fee: ${currentPlan.feeLabel}`,
      '',
      ...items,
      '',
      'Information should be current as of the filing date. No financial information is required.',
      'Confirm your entity status, filing requirements and fee with the Pennsylvania Department of State.',
      DOS_ANNUAL_REPORT_URL,
      DOS_PORTAL_URL,
      '',
      'Prepared with the Authentic Dynamics PA Annual Report Planner. Informational only; not legal or tax advice.'
    ].join('\n');
    downloadBlob(text, `pa-annual-report-checklist-${currentPlan.reportYear}.txt`, 'text/plain;charset=utf-8');
    status.textContent = 'Checklist download requested. Your browser controls where it is saved.';
  });

  setOptionalFields();
  updateProgress();
  restoreSavedPlan();
}
