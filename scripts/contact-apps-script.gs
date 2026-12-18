/**
 * ClimbFit Website — Contact & Newsletter Form Handler (Google Apps Script)
 *
 * Collects all Contact & Newsletter form submissions into Google Sheets
 * and sends a summary notification email to your configured recipients
 * (without sending an automated reply email to the submitter).
 *
 * SETUP:
 * 1. Open https://script.google.com and paste this file.
 * 2. Set NOTIFY_EMAILS below (inside script.google.com, or in Project Settings >
 *    Script Properties as NOTIFY_EMAILS) to your comma-separated notification emails.
 * 3. Optional: paste an existing Google Sheet ID in SPREADSHEET_ID (or leave blank
 *    to auto-create "ClimbFit Website Leads" on first submission).
 * 4. Deploy > Manage deployments > Edit > New version > Deploy (Execute as: Me, Anyone).
 */

const NOTIFY_EMAILS = 'anind@climbfit.in'; // Replace in script.google.com or set Script Property NOTIFY_EMAILS
const SPREADSHEET_ID = ''; // Optional: paste an existing Google Sheet ID, or leave blank to auto-create one.

function getNotificationRecipients_() {
  try {
    const prop = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAILS');
    if (prop && prop.trim()) return prop.trim();
  } catch (_) {}
  return NOTIFY_EMAILS;
}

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

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const data = JSON.parse(raw);

    // Reject honeypot bots silently
    if (data._gotcha) {
      return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
    }

    if (data.formType === 'studio_save') {
      const ss = getOrCreateSpreadsheet_();
      const studioSheet = getOrCreateTab_(ss, 'Studio_State', ['Room', 'UpdatedAt', 'Payload']);
      const room = String(data.room || 'climbfit_team_v1').trim();
      const payload = typeof data.payload === 'string' ? data.payload : JSON.stringify(data.payload || {});
      const updatedAt = new Date().toISOString();
      const CHUNK = 40000;
      const chunks = [];
      for (let i = 0; i < payload.length; i += CHUNK) chunks.push(payload.slice(i, i + CHUNK));
      if (!chunks.length) chunks.push('{}');

      const rows = studioSheet.getDataRange().getValues();
      let foundRow = -1;
      for (let r = 1; r < rows.length; r += 1) {
        if (String(rows[r][0]) === room) {
          foundRow = r + 1;
          break;
        }
      }
      const rowData = [room, updatedAt, ...chunks];
      if (foundRow > 0) {
        studioSheet.getRange(foundRow, 1, 1, Math.max(rowData.length, studioSheet.getLastColumn())).clearContent();
        studioSheet.getRange(foundRow, 1, 1, rowData.length).setValues([rowData]);
      } else {
        studioSheet.appendRow(rowData);
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true, room, updatedAt }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    const now = new Date();
    const istTime = formatIST_(now);
    const refId = data.submissionRef || ('CF-' + now.getTime().toString(36).toUpperCase().slice(-6));
    const formType = data.formType === 'newsletter'
      ? 'newsletter'
      : data.formType === 'community_login'
        ? 'community_login'
        : 'contact';
    const ss = getOrCreateSpreadsheet_();
    const recipients = getNotificationRecipients_();

    if (formType === 'community_login') {
      const name = String(data.name || '').trim();
      const email = String(data.email || '').trim();
      if (!name || !email) throw new Error('Missing community member details');

      const memberSheet = getOrCreateTab_(ss, 'Community_Logins', [
        'Timestamp (IST)', 'Ref ID', 'Event', 'Name', 'Email', 'Handle', 'Home Wall',
        'Visitor ID', 'Source URL', 'Timezone', 'Language', 'Screen Size'
      ]);
      memberSheet.appendRow([
        istTime,
        refId,
        data.eventType || 'signup',
        name,
        email,
        data.handle || '',
        data.board || '',
        data.visitorId || '',
        data.pageUrl || '',
        data.timezone || '',
        data.language || '',
        data.screenSize || ''
      ]);

      if (data.eventType !== 'profile_update') {
        MailApp.sendEmail({
          to: recipients,
          subject: `[ClimbFit Community] New member: ${name} (${data.handle || ''})`,
          body:
            `New community signup/login on climbfit.in/community.html\n` +
            `Google Sheet: ${ss.getUrl()}\n\n` +
            `Name: ${name}\n` +
            `Email: ${email}\n` +
            `Handle: ${data.handle || '-'}\n` +
            `Home Wall: ${data.board || '-'}\n` +
            `Time: ${istTime}\n` +
            `Timezone: ${data.timezone || '-'}`
        });
      }

      return ContentService.createTextOutput(JSON.stringify({ ok: true, ref: refId }))
        .setMimeType(ContentService.MimeType.JSON);
    }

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
        to: recipients,
        subject: `[ClimbFit Newsletter] New subscriber: ${email}`,
        body:
          `New newsletter subscriber on climbfit.in\n` +
          `Ref ID: ${refId}\n` +
          `Google Sheet: ${ss.getUrl()}\n\n` +
          `Email: ${email}\n` +
          `Time: ${istTime}\n` +
          `Page: ${data.pageUrl || '-'}\n` +
          `Referrer: ${data.referrer || 'Direct'}\n` +
          `UTM Source / Medium / Campaign: ${data.utmSource || '-'} / ${data.utmMedium || '-'} / ${data.utmCampaign || '-'}\n` +
          `Timezone: ${data.timezone || '-'}`
      });

      return ContentService.createTextOutput(JSON.stringify({ ok: true, ref: refId }))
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
      to: recipients,
      subject: adminSubject,
      body: adminBody,
      replyTo: email
    });

    return ContentService.createTextOutput(JSON.stringify({ ok: true, ref: refId }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function doGet(e) {
  try {
    const action = (e && e.parameter && e.parameter.action) || '';
    if (action === 'studio_load') {
      const room = String((e.parameter && e.parameter.room) || 'climbfit_team_v1').trim();
      const ss = getOrCreateSpreadsheet_();
      const studioSheet = getOrCreateTab_(ss, 'Studio_State', ['Room', 'UpdatedAt', 'Payload']);
      const rows = studioSheet.getDataRange().getValues();
      for (let r = 1; r < rows.length; r += 1) {
        if (String(rows[r][0]) === room) {
          const updatedAt = String(rows[r][1] || '');
          const payload = rows[r].slice(2).filter(Boolean).join('');
          return ContentService.createTextOutput(JSON.stringify({ ok: true, room, updatedAt, payload }))
            .setMimeType(ContentService.MimeType.JSON);
        }
      }
      return ContentService.createTextOutput(JSON.stringify({ ok: true, room, updatedAt: '', payload: null }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, service: 'ClimbFit Endpoint' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err && err.message ? err.message : err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
