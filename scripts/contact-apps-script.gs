/**
 * ClimbFit Website — Contact & Newsletter Form Handler (Google Apps Script)
 *
 * SETUP (2 minutes):
 * 1. Open https://script.google.com under anind@climbfit.com (or an account with
 *    anind@climbfit.com added under Gmail > Settings > Accounts > "Send mail as").
 * 2. Paste this entire file and save.
 * 3. Optional: paste a Google Sheet ID in SPREADSHEET_ID (or leave blank to
 *    auto-create "ClimbFit Website Leads" on first submission).
 * 4. Deploy > Web app > Execute as: Me > Who has access: Anyone.
 * 5. Paste the Web App URL into window.CLIMBFIT_CONFIG.formEndpoint in js/main.js.
 */

const PRIMARY_FROM_EMAIL = 'anind@climbfit.com';
const FALLBACK_FROM_EMAIL = 'anind@climbfit.in';
const ADMIN_EMAIL = 'anind@climbfit.in';
const BRAND_NAME = 'ClimbFit';
const SPREADSHEET_ID = ''; // Optional: paste an existing Google Sheet ID, or leave blank to auto-create one.

function getOrCreateSpreadsheet_() {
  if (SPREADSHEET_ID) {
    return SpreadsheetApp.openById(SPREADSHEET_ID);
  }
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('CF_LEADS_SHEET_ID');
  if (savedId) {
    try {
      return SpreadsheetApp.openById(savedId);
    } catch (_) {}
  }
  const ss = SpreadsheetApp.create('ClimbFit Website Leads');
  props.setProperty('CF_LEADS_SHEET_ID', ss.getId());
  return ss;
}

function getOrCreateTab_(ss, tabName, headers) {
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function formatIST_(date) {
  return Utilities.formatDate(date, 'Asia/Kolkata', 'yyyy-MM-dd HH:mm:ss') + ' IST';
}

/**
 * Resolve a safe ClimbFit sender address so user-facing auto-replies NEVER expose
 * a personal mailbox address in the From header.
 */
function resolveSafeSender_() {
  const candidates = [PRIMARY_FROM_EMAIL, FALLBACK_FROM_EMAIL];
  let activeEmail = '';
  try {
    activeEmail = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  } catch (_) {}

  let aliases = [];
  try {
    aliases = (GmailApp.getAliases() || []).map(a => String(a).toLowerCase());
  } catch (_) {}

  for (let i = 0; i < candidates.length; i++) {
    const addr = candidates[i].toLowerCase();
    if (activeEmail === addr || aliases.indexOf(addr) !== -1) {
      return { email: candidates[i], useFromOption: aliases.indexOf(addr) !== -1 };
    }
  }
  return null;
}

function sendContactAutoReply_(data, refId) {
  const sender = resolveSafeSender_();
  if (!sender) {
    return false; // Refuse to send from an undisclosed personal email address
  }

  const firstName = String(data.name || 'there').trim().split(/\s+/)[0];
  const subject = `Thanks for reaching out to ${BRAND_NAME} (${refId})`;

  const body =
    `Hi ${firstName},\n\n` +
    `Thanks for reaching out to ClimbFit! We received your message (Ref: ${refId}) and will get back to you within 24 hours.\n\n` +
    `In the meantime, here is a quick overview of what we build:\n` +
    `- Website: https://www.climbfit.in\n` +
    `- Services & Turnkey Walls: https://www.climbfit.in/services.html\n` +
    `- Standard Wall (Training Board): https://www.climbfit.in/training-board.html\n\n` +
    `Need anything urgent? Simply reply to this email or call +91 8982 789 640.\n\n` +
    `Best,\n` +
    `Anind & the ClimbFit Team\n` +
    `https://www.climbfit.in`;

  const opts = {
    name: 'ClimbFit Team',
    replyTo: sender.email
  };
  if (sender.useFromOption) {
    opts.from = sender.email;
  }

  GmailApp.sendEmail(data.email, subject, body, opts);
  return true;
}

function sendNewsletterWelcome_(email) {
  const sender = resolveSafeSender_();
  if (!sender) {
    return false;
  }

  const subject = 'Subscribed to ClimbFit Field Notes';
  const body =
    `Thanks for subscribing to ClimbFit Field Notes!\n\n` +
    `Explore our website and services anytime:\n` +
    `- Website: https://www.climbfit.in\n` +
    `- Services: https://www.climbfit.in/services.html\n\n` +
    `— ClimbFit Team\n` +
    `https://www.climbfit.in`;

  const opts = {
    name: 'ClimbFit Team',
    replyTo: sender.email
  };
  if (sender.useFromOption) {
    opts.from = sender.email;
  }

  GmailApp.sendEmail(email, subject, body, opts);
  return true;
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);

    // Reject honeypot bots silently
    if (data._gotcha) {
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }

    const now = new Date();
    const istTime = formatIST_(now);
    const refId = data.submissionRef || ('CF-' + now.getTime().toString(36).toUpperCase().slice(-6));
    const formType = data.formType === 'newsletter' ? 'newsletter' : 'contact';
    const ss = getOrCreateSpreadsheet_();

    if (formType === 'newsletter') {
      const email = String(data.email || '').trim();
      if (!email) throw new Error('Missing email');

      const sheet = getOrCreateTab_(ss, 'Newsletter', [
        'Timestamp (IST)', 'Ref ID', 'Email', 'Visitor ID', 'Visit Count',
        'Page URL', 'Referrer', 'UTM Source', 'UTM Medium', 'UTM Campaign', 'Timezone', 'Language'
      ]);
      sheet.appendRow([
        istTime, refId, email, data.visitorId || '', data.visitCount || '',
        data.pageUrl || '', data.referrer || '', data.utmSource || '',
        data.utmMedium || '', data.utmCampaign || '', data.timezone || '', data.language || ''
      ]);

      MailApp.sendEmail({
        to: ADMIN_EMAIL,
        subject: `[ClimbFit Newsletter] New subscriber: ${email}`,
        body:
          `Email: ${email}\nTime: ${istTime}\nGoogle Sheet: ${ss.getUrl()}\n` +
          `Page: ${data.pageUrl || ''}\nReferrer: ${data.referrer || 'Direct'}\n` +
          `UTM Source: ${data.utmSource || '-'}\nTimezone: ${data.timezone || '-'}`
      });

      const autoReplySent = sendNewsletterWelcome_(email);

      return ContentService.createTextOutput(JSON.stringify({ ok: true, ref: refId, autoReplySent: autoReplySent }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    // Contact form submission
    const name = String(data.name || '').trim();
    const email = String(data.email || '').trim();
    const message = String(data.message || '').trim();
    if (!name || !email || !message) {
      throw new Error('Missing required fields');
    }

    const contactSheet = getOrCreateTab_(ss, 'Contacts', [
      'Timestamp (IST)', 'Ref ID', 'Name', 'Email', 'Organization', 'Interest Type', 'Message',
      'Visitor ID', 'Visit Count', 'Landing Page', 'Source Page URL', 'Referrer',
      'UTM Source', 'UTM Medium', 'UTM Campaign', 'Timezone', 'Language', 'Screen Size', 'Theme'
    ]);

    contactSheet.appendRow([
      istTime,
      refId,
      name,
      email,
      data.organization || '',
      data.interestLabel || data.type || '',
      message,
      data.visitorId || '',
      data.visitCount || '',
      data.landingPage || '',
      data.pageUrl || '',
      data.referrer || '',
      data.utmSource || '',
      data.utmMedium || '',
      data.utmCampaign || '',
      data.timezone || '',
      data.language || '',
      data.screenSize || '',
      data.theme || ''
    ]);

    const adminSubject = `[ClimbFit Inquiry ${refId}] ${name}${data.organization ? ' — ' + data.organization : ''}`;
    const adminBody =
      `New contact submission on climbfit.in\n` +
      `Reference ID (matches Clarity tag "submission_ref"): ${refId}\n` +
      `Google Sheet: ${ss.getUrl()}\n\n` +
      `Name: ${name}\n` +
      `Email: ${email}\n` +
      `Organization: ${data.organization || '-'}\n` +
      `Interest: ${data.interestLabel || data.type || '-'}\n` +
      `Message:\n${message}\n\n` +
      `--- Visitor Context ---\n` +
      `Submitted: ${istTime}\n` +
      `Source URL: ${data.pageUrl || '-'}\n` +
      `Landing Page: ${data.landingPage || '-'}\n` +
      `Referrer: ${data.referrer || 'Direct'}\n` +
      `UTM Source / Medium / Campaign: ${data.utmSource || '-'} / ${data.utmMedium || '-'} / ${data.utmCampaign || '-'}\n` +
      `Timezone: ${data.timezone || '-'}\n` +
      `Language: ${data.language || '-'}\n` +
      `Screen: ${data.screenSize || '-'}\n` +
      `Theme: ${data.theme || '-'}\n` +
      `Visitor ID: ${data.visitorId || '-'} (Visit #${data.visitCount || 1})`;

    MailApp.sendEmail({
      to: ADMIN_EMAIL,
      subject: adminSubject,
      body: adminBody,
      replyTo: email
    });

    const autoReplySent = sendContactAutoReply_(data, refId);

    return ContentService.createTextOutput(JSON.stringify({ ok: true, ref: refId, autoReplySent: autoReplySent }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
