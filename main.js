"use strict";

function doGet() {
  return HtmlService.createHtmlOutputFromFile('index')
    .setTitle('自分宛のメンション');
}

const GOOGLE_CLOUD_PROJECT_NUMBER = '1039019738786';

/** 自分宛のメンションを新しい順に最大500件取得します。 */
function getMyMentions() {
  const endpoint = 'https://chat.googleapis.com/v1/spaces/-/messages:search';
  const filter = 'annotations.user_mentions.user.name:users/me';
  const messages = [];
  let pageToken = '';

  for (let page = 0; page < 5; page++) {
    const payload = { filter: filter, pageSize: 100, orderBy: 'createTime desc' };
    if (pageToken) payload.pageToken = pageToken;

    const response = UrlFetchApp.fetch(endpoint, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    const status = response.getResponseCode();
    const body = response.getContentText();
    if (status < 200 || status >= 300) {
      let details = body;
      try {
        const parsed = JSON.parse(body);
        details = parsed.error && parsed.error.message ? parsed.error.message : body;
      } catch (ignored) {}
      if (status === 403 && /Chat API has not been used|Chat API.*disabled/i.test(details)) {
        const consoleUrl = 'https://console.developers.google.com/apis/api/chat.googleapis.com/overview' +
          '?project=' + GOOGLE_CLOUD_PROJECT_NUMBER;
        throw new Error('Google Cloudプロジェクト ' + GOOGLE_CLOUD_PROJECT_NUMBER + ' でGoogle Chat APIを有効にし、数分待ってから再読み込みしてください。設定先: ' + consoleUrl);
      }
      throw new Error('Google Chat API (' + status + '): ' + details);
    }

    const result = JSON.parse(body);
    (result.results || []).forEach(function(item) {
      const message = item.message || {};
      messages.push({
        text: message.text || message.formattedText || '',
        createTime: message.createTime || '',
        sender: message.sender && (message.sender.displayName || message.sender.name) || '',
        spaceName: message.space && (message.space.displayName || message.space.name) || ''
      });
    });
    pageToken = result.nextPageToken || '';
    if (!pageToken) break;
  }

  return messages;
}
