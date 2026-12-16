const SENDLIBERTY_URL = 'https://sendliberty.com'

import { CONTACT, contactFooterHtml, contactFooterText, contactLinks } from '../config/contact.js'

function getConfig() {
  const { SL_API_KEY, SL_FROM } = process.env
  if (!SL_API_KEY || !SL_FROM) {
    const error = new Error('Transactional email is not configured on the server.')
    error.status = 503
    throw error
  }
  return { apiKey: SL_API_KEY, from: SL_FROM }
}

async function requestSendliberty(path, { method = 'POST', body } = {}) {
  const { apiKey, from } = getConfig()
  const response = await fetch(`${SENDLIBERTY_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    ...(body ? { body: JSON.stringify({ ...body, from }) } : {}),
    signal: AbortSignal.timeout(12000),
  })

  const responseText = await response.text()
  let payload = {}
  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      payload = { message: responseText }
    }
  }

  if (!response.ok) {
    const message = typeof payload.message === 'string'
      ? payload.message
      : typeof payload.error === 'string'
        ? payload.error
        : 'Email provider request failed.'
    console.error('Sendliberty request failed.', { status: response.status, message })
    const error = new Error(message)
    error.status = response.status === 429 ? 429 : response.status >= 400 && response.status < 500 ? 502 : 503
    error.retryAfter = response.headers.get('retry-after')
    throw error
  }

  return payload
}

export function sendTemplateEmail({ to, template, data }) {
  const links = contactLinks(CONTACT.academy)
  const contactData = links.length
    ? {
      contactName: CONTACT.academy.name,
      contactEmail: CONTACT.academy.email || '',
      contactWhatsapp: links.find((l) => l.label === 'WhatsApp')?.href || '',
      contactCommunity: CONTACT.academy.whatsappCommunity || '',
      contactFooterText: contactFooterText(),
      contactFooterHtml: contactFooterHtml(),
    }
    : {}
  return requestSendliberty('/api/send', {
    body: { to, template, data: { ...data, ...contactData } },
  })
}

export function sendEmail({ to, subject, html, text, replyTo, attachments }) {
  const footerHtml = contactFooterHtml()
  const footerText = contactFooterText()
  return requestSendliberty('/api/send', {
    body: {
      to,
      subject,
      ...(html ? { html: footerHtml ? `${html}${footerHtml}` : html } : {}),
      ...(text ? { text: footerText ? `${text}${footerText}` : text } : {}),
      ...(replyTo ? { replyTo } : {}),
      ...(attachments ? { attachments } : {}),
    },
  })
}

export function sendBatchEmail({ subject, html, text, replyTo, recipients }) {
  const footerHtml = contactFooterHtml()
  const footerText = contactFooterText()
  return requestSendliberty('/api/batch', {
    body: {
      subject,
      ...(html ? { html: footerHtml ? `${html}${footerHtml}` : html } : {}),
      ...(text ? { text: footerText ? `${text}${footerText}` : text } : {}),
      ...(replyTo ? { replyTo } : {}),
      recipients,
    },
  })
}

export function getBatchEmailStatus(batchId) {
  return requestSendliberty(`/api/batch/${encodeURIComponent(batchId)}`, { method: 'GET' })
}
