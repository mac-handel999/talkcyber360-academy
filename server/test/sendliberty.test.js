import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  getBatchEmailStatus,
  sendBatchEmail,
  sendEmail,
  sendTemplateEmail,
} from '../lib/sendliberty.js'
import { sanitizeQuestions } from '../lib/quiz.js'
import { createCredentialPdf } from '../lib/credentials.js'

const originalFetch = globalThis.fetch
const originalApiKey = process.env.SL_API_KEY
const originalFrom = process.env.SL_FROM

afterEach(() => {
  globalThis.fetch = originalFetch
  if (originalApiKey === undefined) delete process.env.SL_API_KEY
  else process.env.SL_API_KEY = originalApiKey
  if (originalFrom === undefined) delete process.env.SL_FROM
  else process.env.SL_FROM = originalFrom
})

function configureEmail() {
  process.env.SL_API_KEY = 'test-secret'
  process.env.SL_FROM = 'TalkCyber360 Academy <sender@example.com>'
}

test('sends a single email with server-only credentials, text fallback, and attachments', async () => {
  configureEmail()
  let request
  globalThis.fetch = async (url, options) => {
    request = { url, options }
    return new Response(JSON.stringify({ success: true, messageId: 'message-id' }), { status: 200 })
  }

  const result = await sendEmail({
    to: 'student@example.com',
    subject: 'Grade published',
    html: '<p>Grade published.</p>',
    text: 'Grade published.',
    attachments: [{ filename: 'certificate.pdf', content: 'JVBERi0xLjQK', type: 'application/pdf' }],
  })

  assert.equal(result.messageId, 'message-id')
  assert.equal(request.url, 'https://sendliberty.com/api/send')
  assert.equal(request.options.headers.Authorization, 'Bearer test-secret')
  assert.deepEqual(JSON.parse(request.options.body), {
    to: 'student@example.com',
    subject: 'Grade published',
    html: '<p>Grade published.</p>',
    text: 'Grade published.',
    attachments: [{ filename: 'certificate.pdf', content: 'JVBERi0xLjQK', type: 'application/pdf' }],
    from: 'TalkCyber360 Academy <sender@example.com>',
  })
})

test('sends signup verification with Sendliberty template data', async () => {
  configureEmail()
  let body
  globalThis.fetch = async (_url, options) => {
    body = JSON.parse(options.body)
    return new Response(JSON.stringify({ success: true }), { status: 200 })
  }

  await sendTemplateEmail({
    to: 'student@example.com',
    template: 'verify-email',
    data: { name: 'Student', link: 'https://academy.example/verify' },
  })

  assert.equal(body.template, 'verify-email')
  assert.equal(body.data.name, 'Student')
  assert.equal(body.data.link, 'https://academy.example/verify')
})

test('queues batch email and reads its status through Sendliberty', async () => {
  configureEmail()
  const requests = []
  globalThis.fetch = async (url, options) => {
    requests.push({ url, options })
    return new Response(JSON.stringify({ success: true, batchId: 'batch_1234567890' }), { status: 202 })
  }

  await sendBatchEmail({
    subject: 'Hello {{name}}',
    text: 'Welcome, {{name}}',
    recipients: [{ email: 'student@example.com', variables: { name: 'Student' } }],
  })
  await getBatchEmailStatus('batch_1234567890')

  assert.equal(requests[0].url, 'https://sendliberty.com/api/batch')
  assert.deepEqual(JSON.parse(requests[0].options.body).recipients[0], {
    email: 'student@example.com',
    variables: { name: 'Student' },
  })
  assert.equal(requests[1].url, 'https://sendliberty.com/api/batch/batch_1234567890')
  assert.equal(requests[1].options.method, 'GET')
})

test('surfaces provider rate limits and Retry-After', async () => {
  configureEmail()
  globalThis.fetch = async () => new Response(JSON.stringify({ error: 'Rate limited' }), {
    status: 429,
    headers: { 'Retry-After': '2' },
  })

  await assert.rejects(sendEmail({
    to: 'student@example.com',
    subject: 'Hello',
    text: 'Hello',
  }), (error) => error.status === 429 && error.retryAfter === '2')
})

test('does not make requests when the server email credentials are missing', async () => {
  delete process.env.SL_API_KEY
  delete process.env.SL_FROM
  let called = false
  globalThis.fetch = async () => {
    called = true
    throw new Error('fetch must not run')
  }

  await assert.rejects(sendEmail({
    to: 'student@example.com',
    subject: 'Hello',
    text: 'Hello',
  }), (error) => error.status === 503)
  assert.equal(called, false)
})

test('generates a downloadable PDF credential', async () => {
  const pdf = await createCredentialPdf({
    kind: 'badge',
    student: { username: 'cyber-learner' },
    course: 'TC360-101 · Cybersecurity Foundations',
    module: 'Security fundamentals',
    publicId: 'public-credential-id',
    issuedAt: '2026-12-10T12:00:00.000Z',
    verificationUrl: 'https://academy.example/certificates/public-credential-id',
  })

  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-')
  assert.ok(pdf.length > 1000)
})

test('quiz delivery hides answer keys', () => {
  const questions = [
    { id: 'q1', prompt: 'First?', choices: ['A', 'B'], correct_index: 1, explanation: 'B is correct.', sort_order: 0 },
    { id: 'q2', prompt: 'Second?', choices: ['C', 'D'], correct_index: 0, explanation: null, sort_order: 1 },
  ]

  const deliveredQuestions = sanitizeQuestions(questions)
  assert.equal(Object.hasOwn(deliveredQuestions[0], 'correct_index'), false)
})
