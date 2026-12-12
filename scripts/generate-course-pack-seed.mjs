// Generates seed-course-pack.sql from talkcyber360-course-pack.json.
// Run: node scripts/generate-course-pack-seed.mjs
// The generated SQL is the deliverable to paste into the Supabase SQL Editor;
// this generator only removes manual quoting/counting mistakes. Illustrated
// motifs below are original shapes drawn for each lesson illustration_brief.
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const pack = JSON.parse(readFileSync(join(root, 'talkcyber360-course-pack.json'), 'utf8'))

const escXml = (value) => String(value)
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const sqlText = (value) => `'${String(value).replaceAll("'", "''")}'`
const sqlJson = (value) => `${sqlText(JSON.stringify(value))}::jsonb`
const dollar = (tag, value) => {
  if (String(value).includes(`$${tag}$`)) throw new Error(`Dollar tag $${tag}$ appears in content`)
  return `$${tag}$${value}$${tag}$`
}

// --- SVG motif helpers (cyan/navy theme; classes styled in ui.css for light/dark) ---
const T = (x, y, s, cls = 'ill-ink ill-label', anchor = 'middle') =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${escXml(s)}</text>`
const R = (x, y, w, h, cls = 'ill-box', rx = 10) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" class="${cls}"/>`
const C = (cx, cy, r, cls = 'ill-accent') => `<circle cx="${cx}" cy="${cy}" r="${r}" class="${cls}"/>`
const LN = (x1, y1, x2, y2, cls = 'ill-line') =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${cls}"/>`
const P = (d, cls = 'ill-line') => `<path d="${d}" class="${cls}"/>`
const CHECK = (cx, cy, cls = 'ill-good') =>
  `<path d="M${cx - 9} ${cy}l7 7 13-15" class="ill-check ${cls}"/>`
const CARDS = (labels, y = 120, w = 104, gap = 14, h = 120) => {
  const total = labels.length * w + (labels.length - 1) * gap
  let x = 320 - total / 2
  return labels.map((label) => {
    const out = `${R(x, y, w, h)}${C(x + w / 2, y + 38, 17)}${T(x + w / 2, y + h - 16, label, 'ill-muted ill-small')}`
    x += w + gap
    return out
  }).join('')
}
const DOTS = (points, r = 6, cls = 'ill-accent') => points.map(([x, y]) => C(x, y, r, cls)).join('')

const MOTIFS = {
  'tc360-101-1-1': `${P('M320 48 L474 104 V204 C474 270 422 316 320 344 C218 316 166 270 166 204 V104 Z', 'ill-line ill-shield')}${P('M320 86 L402 142 L382 142 L382 252 L258 252 L258 142 L238 142 Z')}${LN(320, 142, 320, 252)}${LN(258, 197, 382, 197)}${T(289, 178, 'People', 'ill-ink ill-small')}${T(351, 178, 'Info', 'ill-ink ill-small')}${T(289, 232, 'Devices', 'ill-ink ill-small')}${T(351, 232, 'Services', 'ill-ink ill-small')}${CHECK(452, 120)}`,
  'tc360-101-1-2': `${P('M320 84 L188 256 L452 256 Z')}${R(292, 60, 56, 38)}${P('M292 62 L320 84 L348 62')}${T(320, 92, 'C', 'ill-accent ill-big')}${R(160, 238, 54, 42)}${LN(176, 252, 198, 252)}${LN(176, 264, 198, 264)}${T(187, 296, 'Integrity', 'ill-muted ill-small')}${R(426, 238, 54, 42)}${P('M422 238 L444 224 L466 238 L488 224 L510 238')}${T(453, 296, 'Availability', 'ill-muted ill-small')}${T(478, 92, 'Confidentiality', 'ill-muted ill-small', 'start')}`,
  'tc360-101-2-1': `${CARDS(['Criminal', 'Hacktivist', 'Insider', 'State group', 'Beginner'], 118, 104, 12, 132)}${T(88, 282, 'money', 'ill-muted ill-small')}${T(204, 282, 'cause', 'ill-muted ill-small')}${T(320, 282, 'mistakes', 'ill-muted ill-small')}${T(436, 282, 'spying', 'ill-muted ill-small')}${T(552, 282, 'curious', 'ill-muted ill-small')}`,
  'tc360-101-2-2': `${R(198, 62, 204, 232, 'ill-box', 26)}${R(214, 104, 172, 86, 'ill-soft', 14)}${T(300, 132, 'URGENT: verify now', 'ill-bad ill-small')}${T(300, 156, 't1ny-link.example', 'ill-bad ill-small')}${T(300, 180, 'Send your OTP code', 'ill-bad ill-small')}${C(392, 118, 17, 'ill-bad')}${T(392, 125, '!', 'ill-stoptext')}${LN(402, 108, 468, 96)}${T(476, 98, 'Urgency', 'ill-bad ill-small', 'start')}${LN(402, 150, 468, 150)}${T(476, 154, 'Odd link', 'ill-bad ill-small', 'start')}${LN(402, 188, 468, 196)}${T(476, 200, 'Asks for OTP', 'ill-bad ill-small', 'start')}${T(300, 262, 'Fake message', 'ill-muted ill-small')}`,
  'tc360-101-3-1': `${R(272, 72, 96, 216)}${C(348, 184, 7, 'ill-gold')}${C(196, 138, 20, 'ill-gold')}${LN(214, 150, 252, 188)}${LN(238, 172, 254, 164)}${LN(248, 182, 264, 174)}${T(202, 196, 'Password', 'ill-muted ill-small')}${R(436, 104, 88, 156, 'ill-box', 16)}${T(480, 146, 'CODE', 'ill-accent ill-label')}${DOTS([[458, 176], [480, 176], [502, 176]], 6)}${C(540, 104, 18, 'ill-good')}${P('M530 104 l7 7 13-15', 'ill-darkline')}${T(480, 300, 'Second lock: MFA', 'ill-muted ill-small')}`,
  'tc360-101-3-2': `${T(320, 92, '3 - 2 - 1', 'ill-accent ill-big')}${R(78, 120, 140, 160)}${R(104, 142, 88, 34, 'ill-soft')}${R(104, 188, 88, 34, 'ill-soft')}${R(104, 234, 88, 34, 'ill-soft')}${T(148, 308, 'Device', 'ill-muted ill-small')}${R(262, 120, 140, 160)}${R(288, 174, 88, 52, 'ill-soft')}${T(332, 207, 'copy', 'ill-ink ill-small')}${T(332, 308, 'Second storage', 'ill-muted ill-small')}${P('M452 176 a34 26 0 0 1 32-22 a28 22 0 0 1 52 8 a26 20 0 0 1 -6 44 h-78 a26 22 0 0 1 0-50 Z', 'ill-line ill-shield')}${T(492, 308, 'Cloud copy', 'ill-muted ill-small')}`,
  'tc360-101-4-1': `${C(320, 186, 58, 'ill-soft')}${T(320, 182, 'Respond', 'ill-ink ill-label')}${T(320, 202, 'safely', 'ill-muted ill-small')}<circle cx="320" cy="186" r="108" class="ill-ring"/>${C(320, 78, 17)}${T(320, 84, '1', 'ill-labeldark ill-label')}${T(320, 56, 'Spot', 'ill-ink ill-small')}${C(414, 132, 17)}${T(414, 138, '2', 'ill-labeldark ill-label')}${T(458, 122, 'Contain', 'ill-ink ill-small')}${C(414, 240, 17)}${T(414, 246, '3', 'ill-labeldark ill-label')}${T(458, 262, 'Report', 'ill-ink ill-small')}${C(320, 294, 17)}${T(320, 300, '4', 'ill-labeldark ill-label')}${T(320, 322, 'Evidence', 'ill-ink ill-small')}${C(226, 240, 17)}${T(226, 246, '5', 'ill-labeldark ill-label')}${T(182, 262, 'Recover', 'ill-ink ill-small')}${C(226, 132, 17)}${T(226, 138, '6', 'ill-labeldark ill-label')}${T(182, 122, 'Learn', 'ill-ink ill-small')}`,
  'tc360-101-4-2': `${P('M84 282 C176 210 252 268 336 190 S496 118 562 150', 'ill-line ill-dash')}${C(84, 282, 12, 'ill-good')}${T(116, 306, 'Start', 'ill-ink ill-small', 'start')}${P('M562 150 L562 108 L596 122 L562 136', 'ill-bad')}${LN(186, 238, 186, 196)}${R(160, 176, 74, 24, 'ill-soft')}${T(197, 193, 'Networks', 'ill-ink ill-xsmall')}${LN(316, 222, 316, 184)}${R(288, 164, 76, 24, 'ill-soft')}${T(326, 181, 'SOC', 'ill-ink ill-xsmall')}${LN(444, 162, 444, 128)}${R(414, 108, 80, 24, 'ill-soft')}${T(454, 125, 'Cloud', 'ill-ink ill-xsmall')}${T(320, 92, '8 tracks to explore', 'ill-accent ill-label')}`,
  'tc360-102-1-1': `${R(92, 76, 66, 108, 'ill-box', 14)}${R(478, 86, 108, 72)}${LN(490, 170, 574, 170)}${R(478, 244, 108, 62, 'ill-box', 8)}${R(272, 158, 96, 64)}${T(320, 196, 'Router', 'ill-ink ill-small')}${P('M292 156 a40 40 0 0 1 56 0')}${P('M282 146 a56 56 0 0 1 76 0')}${LN(158, 150, 276, 178)}${LN(478, 130, 366, 182)}${LN(530, 244, 352, 216)}${T(125, 210, 'Phone', 'ill-muted ill-small')}${T(532, 128, 'Laptop', 'ill-muted ill-small')}${T(532, 280, 'Printer', 'ill-muted ill-small')}`,
  'tc360-102-1-2': `${R(64, 124, 136, 116)}${DOTS([[96, 160], [132, 160], [168, 160], [114, 196], [150, 196]])}${T(132, 230, 'Home LAN', 'ill-ink ill-small')}${P('M252 176 a30 22 0 0 1 26-30 a26 20 0 0 1 48 4 a22 17 0 0 1 16 26 Z', 'ill-line ill-shield')}${T(298, 214, 'ISP', 'ill-muted ill-small')}${R(446, 116, 124, 124)}${LN(466, 142, 550, 142)}${LN(466, 166, 550, 166)}${T(508, 214, 'Server', 'ill-ink ill-small')}${LN(200, 182, 252, 182)}${LN(344, 182, 446, 182)}${R(150, 280, 44, 28, 'ill-soft')}${T(172, 300, '1', 'ill-ink ill-small')}${R(230, 280, 44, 28, 'ill-soft')}${T(252, 300, '2', 'ill-ink ill-small')}${R(310, 280, 44, 28, 'ill-soft')}${T(332, 300, '3', 'ill-ink ill-small')}${T(430, 300, 'numbered packets', 'ill-muted ill-small', 'start')}`,
  'tc360-102-2-1': `${R(24, 158, 88, 68, 'ill-box', 8)}${T(68, 198, 'ISP', 'ill-ink ill-label')}${R(128, 158, 88, 68, 'ill-box', 8)}${T(172, 198, 'Modem', 'ill-ink ill-label')}${R(232, 158, 88, 68, 'ill-soft', 8)}${T(276, 198, 'Router', 'ill-ink ill-label')}${R(336, 158, 88, 68, 'ill-box', 8)}${T(380, 198, 'Switch', 'ill-ink ill-label')}${R(440, 158, 88, 68, 'ill-box', 8)}${T(484, 198, 'AP', 'ill-ink ill-label')}${R(544, 158, 72, 68, 'ill-box', 8)}${T(580, 198, 'Devices', 'ill-ink ill-xsmall')}${LN(114, 192, 126, 192)}${LN(218, 192, 230, 192)}${LN(322, 192, 334, 192)}${LN(426, 192, 438, 192)}${LN(530, 192, 542, 192)}${T(320, 120, 'One chain, different jobs', 'ill-muted ill-label')}`,
  'tc360-102-2-2': `${R(176, 84, 288, 42, 'ill-soft')}${T(320, 112, 'Application', 'ill-ink ill-label')}${R(176, 136, 288, 42)}${T(320, 164, 'Transport', 'ill-ink ill-label')}${R(176, 188, 288, 42)}${T(320, 216, 'Internet', 'ill-ink ill-label')}${R(176, 240, 288, 42)}${T(320, 268, 'Network access', 'ill-ink ill-label')}${LN(136, 96, 136, 268)}${P('M126 256 L136 272 L146 256')}${T(136, 82, 'send', 'ill-muted ill-xsmall')}${LN(504, 272, 504, 100)}${P('M494 112 L504 96 L514 112')}${T(504, 292, 'reply', 'ill-muted ill-xsmall')}`,
  'tc360-102-3-1': `${C(172, 122, 27, 'ill-soft')}${P('M172 149 V216 M118 248 L172 216 L226 248 M172 216 L150 282 M172 216 L194 282')}${R(136, 168, 72, 28, 'ill-gold', 6)}${T(172, 188, 'MAC', 'ill-labeldark ill-label')}${P('M392 168 L466 116 L540 168')}${R(404, 168, 124, 104)}${R(440, 208, 52, 32, 'ill-soft', 6)}${T(466, 230, 'IP', 'ill-ink ill-label')}${T(172, 306, 'Same name everywhere', 'ill-muted ill-small')}${T(466, 306, 'Address for this network', 'ill-muted ill-small')}`,
  'tc360-102-3-2': `${R(72, 118, 154, 150)}${LN(92, 118, 92, 268)}${T(159, 162, 'DNS', 'ill-accent ill-label')}${LN(116, 186, 202, 186)}${LN(116, 208, 202, 208)}${LN(116, 230, 178, 230)}${P('M226 193 L282 193')}${P('M270 183 L284 193 L270 203')}${R(292, 162, 188, 62, 'ill-soft', 8)}${T(386, 200, '192.168.1.10', 'ill-ink ill-mono')}${R(500, 246, 74, 40, 'ill-box', 6)}${T(537, 271, 'DHCP', 'ill-ink ill-small')}${R(492, 150, 66, 36, 'ill-soft', 6)}${T(525, 173, 'ticket', 'ill-muted ill-xsmall')}${T(537, 306, 'settings handed out', 'ill-muted ill-small')}`,
  'tc360-102-4-1': `${R(104, 76, 432, 216)}${LN(320, 76, 320, 292)}${LN(104, 184, 320, 184)}${LN(320, 184, 536, 184)}${C(320, 184, 10, 'ill-accent')}${T(320, 172, 'Router', 'ill-ink ill-xsmall')}<circle cx="320" cy="184" r="58" class="ill-ring-good"/><circle cx="320" cy="184" r="104" class="ill-ring-warn"/>${T(168, 112, '2.4 GHz: farther', 'ill-warn ill-small')}${T(468, 268, '5 GHz: faster', 'ill-good ill-small')}`,
  'tc360-102-4-2': `${R(56, 96, 160, 62, 'ill-soft', 12)}${T(136, 133, 'Ping gateway?', 'ill-ink ill-small')}${R(240, 96, 160, 62, 'ill-soft', 12)}${T(320, 133, 'Ping 8.8.8.8?', 'ill-ink ill-small')}${R(424, 96, 160, 62, 'ill-soft', 12)}${T(504, 133, 'Ping a name?', 'ill-ink ill-small')}${LN(136, 158, 136, 196)}${LN(320, 158, 320, 196)}${LN(504, 158, 504, 196)}${R(56, 200, 160, 62)}${T(136, 230, 'Local network', 'ill-ink ill-small')}${T(136, 250, 'check cable / Wi-Fi', 'ill-muted ill-xsmall')}${R(240, 200, 160, 62)}${T(320, 230, 'Internet route', 'ill-ink ill-small')}${T(320, 250, 'check router / ISP', 'ill-muted ill-xsmall')}${R(424, 200, 160, 62)}${T(504, 230, 'DNS', 'ill-ink ill-small')}${T(504, 250, 'name lookup failed', 'ill-muted ill-xsmall')}`,
  'tc360-201-1-1': `${P('M132 168 A38 36 0 0 1 208 168 Z', 'ill-hat-white')}${R(116, 164, 108, 10, 'ill-hat-white')}${T(170, 204, 'White', 'ill-ink ill-small')}${P('M282 168 A38 36 0 0 1 358 168 Z', 'ill-hat-grey')}${R(266, 164, 108, 10, 'ill-hat-grey')}${T(320, 204, 'Grey', 'ill-ink ill-small')}${P('M432 168 A38 36 0 0 1 508 168 Z', 'ill-darkfill')}${R(416, 164, 108, 10, 'ill-darkfill')}${T(470, 204, 'Black', 'ill-ink ill-small')}${R(226, 232, 96, 58, 'ill-soft', 6)}${CHECK(248, 256)}${T(284, 266, 'Permission', 'ill-muted ill-xsmall', 'start')}${T(320, 310, 'Only the white hat has permission', 'ill-muted ill-small')}`,
  'tc360-201-1-2': `${R(196, 64, 248, 232)}${T(320, 96, 'Scope', 'ill-accent ill-label')}${CHECK(228, 126)}${T(248, 131, 'Systems in scope', 'ill-ink ill-small', 'start')}${CHECK(228, 166)}${T(248, 171, 'Dates and times', 'ill-ink ill-small', 'start')}${CHECK(228, 206)}${T(248, 211, 'Allowed methods', 'ill-ink ill-small', 'start')}${CHECK(228, 246)}${T(248, 251, 'Emergency contacts', 'ill-ink ill-small', 'start')}`,
  'tc360-201-2-1': `${LN(56, 190, 584, 190)}${C(84, 190, 24)}${T(84, 197, '1', 'ill-labeldark ill-label')}${T(84, 158, 'Plan', 'ill-ink ill-small')}${C(184, 190, 24)}${T(184, 197, '2', 'ill-labeldark ill-label')}${T(184, 228, 'Recon', 'ill-ink ill-small')}${C(284, 190, 24)}${T(284, 197, '3', 'ill-labeldark ill-label')}${T(284, 158, 'Scan', 'ill-ink ill-small')}${C(384, 190, 24)}${T(384, 197, '4', 'ill-labeldark ill-label')}${T(384, 228, 'Test', 'ill-ink ill-small')}${C(484, 190, 24)}${T(484, 197, '5', 'ill-labeldark ill-label')}${T(484, 158, 'Cleanup', 'ill-ink ill-small')}${C(564, 190, 24, 'ill-good')}${T(564, 197, '6', 'ill-labeldark ill-label')}${T(564, 228, 'Report', 'ill-ink ill-small')}${T(320, 292, 'Notes at every stage', 'ill-muted ill-small')}`,
  'tc360-201-2-2': `${R(96, 76, 448, 216, 'ill-dashbox')}${T(150, 106, 'isolated network', 'ill-muted ill-small', 'start')}${R(206, 116, 228, 132)}${R(224, 134, 92, 72, 'ill-soft', 6)}${T(270, 174, 'VM 1', 'ill-ink ill-small')}${R(328, 134, 92, 72, 'ill-soft', 6)}${T(374, 174, 'VM 2', 'ill-ink ill-small')}${P('M182 248 L458 248 L482 276 L158 276 Z')}${T(320, 310, 'Practice stays inside your own lab', 'ill-muted ill-small')}`,
  'tc360-202-1-1': `${R(248, 138, 150, 128)}${P('M236 140 L323 92 L410 140')}${R(262, 164, 34, 34, 'ill-soft', 4)}${CHECK(279, 181)}${R(350, 164, 34, 34, 'ill-soft', 4)}${R(306, 212, 34, 54, 'ill-soft', 4)}${C(120, 206, 15)}${P('M102 232 C140 210 170 224 196 214 M196 206 L184 214 L198 226')}${T(128, 258, 'Pen test', 'ill-muted ill-small')}${P('M180 96 C300 52 420 96 470 140', 'ill-line ill-dash')}${T(470, 84, 'Red team plan', 'ill-muted ill-small')}${T(323, 48, 'Scanner checks windows', 'ill-accent ill-small')}`,
  'tc360-202-1-2': `${R(76, 134, 136, 118, 'ill-darkfill')}${T(144, 203, 'Black box', 'ill-ink ill-label')}${R(252, 134, 136, 118, 'ill-soft')}${T(320, 203, 'Grey box', 'ill-ink ill-label')}${R(428, 134, 136, 118, 'ill-clearbox')}${T(496, 203, 'White box', 'ill-ink ill-label')}${T(320, 108, 'How much does the tester know?', 'ill-muted ill-label')}`,
  'tc360-202-2-1': `${R(104, 74, 252, 218)}${T(230, 104, 'Test plan', 'ill-accent ill-label')}${CHECK(136, 134)}${T(158, 139, 'Objectives', 'ill-ink ill-small', 'start')}${CHECK(136, 172)}${T(158, 177, 'Scope and exclusions', 'ill-ink ill-small', 'start')}${CHECK(136, 210)}${T(158, 215, 'Schedule', 'ill-ink ill-small', 'start')}${CHECK(136, 248)}${T(158, 253, 'Data handling', 'ill-ink ill-small', 'start')}${C(486, 184, 54, 'ill-bad')}${C(486, 184, 36, 'ill-soft')}${T(486, 191, 'STOP', 'ill-stoptext')}${T(486, 262, 'emergency contact', 'ill-muted ill-small')}`,
  'tc360-202-2-2': `${R(186, 62, 268, 236)}${R(206, 80, 228, 52, 'ill-soft', 6)}${T(320, 103, 'Executive summary', 'ill-ink ill-xsmall')}${T(320, 122, 'for leaders', 'ill-muted ill-xsmall')}${R(206, 148, 40, 26, 'ill-bad', 4)}${R(248, 148, 40, 26, 'ill-warn', 4)}${R(290, 148, 40, 26, 'ill-gold', 4)}${R(332, 148, 40, 26, 'ill-good', 4)}${R(374, 148, 40, 26, 'ill-accent', 4)}${T(320, 196, 'Critical to Info', 'ill-muted ill-xsmall')}${LN(216, 222, 424, 222)}${LN(216, 244, 424, 244)}${LN(216, 266, 360, 266)}${T(320, 318, 'Evidence + impact + fix', 'ill-muted ill-small')}`,
  'tc360-203-1-1': `<circle cx="282" cy="190" r="104" class="ill-ring"/><circle cx="282" cy="190" r="78" class="ill-ring"/><circle cx="282" cy="190" r="52" class="ill-ring"/><ellipse cx="282" cy="178" rx="34" ry="12" class="ill-soft"/>${P('M248 178 V214 A34 12 0 0 0 316 214 V178')}${T(282, 204, 'Data', 'ill-ink ill-small')}${T(448, 118, 'Physical', 'ill-muted ill-small', 'start')}${T(428, 162, 'Network', 'ill-muted ill-small', 'start')}${T(408, 206, 'Host + app', 'ill-muted ill-small', 'start')}${T(388, 250, 'People', 'ill-muted ill-small', 'start')}`,
  'tc360-203-1-2': `${R(64, 116, 136, 168, 'ill-soft', 6)}${T(132, 148, 'Guests', 'ill-ink ill-label')}${DOTS([[104, 196], [132, 216], [160, 196]])}${R(244, 116, 136, 168, 'ill-box', 6)}${T(312, 148, 'Staff', 'ill-ink ill-label')}${DOTS([[284, 196], [312, 216], [340, 196]])}${R(424, 116, 152, 168, 'ill-darkfill', 6)}${T(500, 148, 'Servers', 'ill-ink ill-label')}${DOTS([[462, 196], [500, 216], [538, 196]])}${R(204, 98, 18, 204, 'ill-accent', 4)}${R(392, 98, 18, 204, 'ill-accent', 4)}${T(320, 322, 'Firewall rules between zones', 'ill-muted ill-small')}`,
  'tc360-203-2-1': `${R(72, 206, 96, 62)}${P('M58 276 L182 276 L196 292 L44 292 Z')}${P('M168 196 C260 116 380 116 452 176')}${P('M168 240 C260 200 380 204 452 224')}${C(300, 178, 10, 'ill-gold')}${P('M291 172 a9 9 0 0 1 18 0')}${R(456, 140, 96, 154)}${DOTS([[482, 176], [510, 176], [538, 176], [482, 206], [510, 206], [538, 206]], 6)}${T(504, 262, 'Office', 'ill-ink ill-small')}${T(310, 132, 'Encrypted tunnel (VPN)', 'ill-accent ill-small')}`,
  'tc360-203-2-2': `${LN(80, 116, 330, 150)}${LN(80, 166, 330, 182)}${LN(80, 216, 330, 214)}${LN(80, 266, 330, 246)}${T(120, 104, 'events', 'ill-muted ill-small')}${R(336, 104, 212, 176)}${T(442, 134, 'SIEM dashboard', 'ill-ink ill-xsmall')}${R(360, 196, 24, 56, 'ill-accent', 4)}${R(396, 170, 24, 82, 'ill-good', 4)}${R(432, 182, 24, 70, 'ill-warn', 4)}${R(468, 156, 24, 96, 'ill-bad', 4)}${C(566, 92, 22, 'ill-gold')}${C(566, 108, 6, 'ill-darkfill')}${T(566, 134, 'alert', 'ill-muted ill-xsmall')}`,
  'tc360-204-1-1': `${R(70, 108, 150, 104)}${LN(120, 212, 120, 228)}${LN(170, 212, 170, 228)}${LN(100, 228, 190, 228)}${T(145, 150, 'Tier 1', 'ill-accent ill-label')}${T(145, 174, 'triage', 'ill-muted ill-xsmall')}${R(245, 108, 150, 104)}${LN(295, 212, 295, 228)}${LN(345, 212, 345, 228)}${LN(275, 228, 365, 228)}${T(320, 150, 'Tier 2', 'ill-accent ill-label')}${T(320, 174, 'investigate', 'ill-muted ill-xsmall')}${R(420, 108, 150, 104)}${LN(470, 212, 470, 228)}${LN(520, 212, 520, 228)}${LN(450, 228, 540, 228)}${T(495, 150, 'Tier 3', 'ill-accent ill-label')}${T(495, 174, 'hunt', 'ill-muted ill-xsmall')}${T(320, 282, 'A SOC watches around the clock', 'ill-muted ill-small')}`,
  'tc360-204-1-2': `${R(58, 146, 524, 104, 'ill-darkbox', 12)}${T(320, 182, '2026-12-12 03:14:09', 'ill-accent ill-mono')}${T(320, 212, 'user=ada  action=login  result=failed', 'ill-ink ill-mono')}${T(320, 238, 'src=203.0.113.50', 'ill-warn ill-mono')}${LN(150, 146, 150, 122)}${T(150, 110, 'WHEN', 'ill-muted ill-xsmall')}${LN(280, 146, 280, 122)}${T(280, 110, 'WHO', 'ill-muted ill-xsmall')}${LN(420, 146, 420, 122)}${T(420, 110, 'WHAT', 'ill-muted ill-xsmall')}${LN(500, 250, 500, 274)}${T(500, 292, 'WHERE', 'ill-muted ill-xsmall')}`,
  'tc360-204-2-1': `${Array.from({ length: 16 }, (_, i) => { const col = i % 4, row = Math.floor(i / 4); return R(150 + col * 92, 106 + row * 44, 82, 36, (col + row) % 3 === 0 ? 'ill-soft' : 'ill-box', 6) }).join('')}${T(196, 92, 'Recon', 'ill-muted ill-xsmall')}${T(288, 92, 'Access', 'ill-muted ill-xsmall')}${T(380, 92, 'Persist', 'ill-muted ill-xsmall')}${T(472, 92, 'Impact', 'ill-muted ill-xsmall')}${T(96, 196, 'tactics', 'ill-muted ill-small')}${T(320, 306, 'MITRE ATT&CK: shared defender language', 'ill-muted ill-small')}`,
  'tc360-204-2-2': `${P('M176 84 H464 L362 206 H278 Z', 'ill-line ill-shield')}${R(288, 206, 64, 52, 'ill-box', 6)}${DOTS([[220, 110], [260, 126], [300, 104], [340, 124], [384, 106], [420, 128], [240, 150], [320, 152], [400, 150]], 6)}${T(320, 240, 'real incident', 'ill-ink ill-xsmall')}${R(430, 220, 110, 54, 'ill-soft', 6)}${T(485, 252, 'Ticket', 'ill-ink ill-small')}${T(180, 76, 'many alerts', 'ill-muted ill-small')}`,
  'tc360-205-1-1': `${R(62, 104, 184, 150)}${LN(62, 132, 246, 132)}${DOTS([[82, 118], [104, 118], [126, 118]], 5)}${LN(84, 162, 224, 162)}${LN(84, 186, 224, 186)}${LN(84, 210, 180, 210)}${T(154, 92, 'Browser', 'ill-muted ill-small')}${R(400, 104, 164, 150)}${LN(422, 136, 542, 136)}${LN(422, 168, 542, 168)}${LN(422, 200, 542, 200)}${T(482, 92, 'Server', 'ill-muted ill-small')}${P('M250 156 L396 156')}${P('M384 146 L398 156 L384 166')}${T(323, 148, 'request', 'ill-muted ill-xsmall')}${P('M396 206 L250 206')}${P('M262 196 L248 206 L262 216')}${T(323, 198, 'response', 'ill-muted ill-xsmall')}${C(323, 246, 22, 'ill-cookie')}${DOTS([[315, 240], [330, 248], [320, 254]], 3, 'ill-darkfill')}${T(323, 286, 'session cookie', 'ill-muted ill-small')}`,
  'tc360-205-1-2': `${R(64, 88, 172, 86)}${C(104, 120, 13, 'ill-gold')}${LN(116, 128, 142, 152)}${LN(134, 144, 148, 138)}${T(170, 136, 'Access', 'ill-ink ill-small', 'start')}${T(170, 156, 'control', 'ill-muted ill-xsmall', 'start')}${R(242, 88, 172, 86)}${R(266, 116, 44, 30, 'ill-soft', 4)}${LN(288, 146, 288, 160)}${T(326, 136, 'Injection', 'ill-ink ill-small', 'start')}${R(420, 88, 172, 86)}${R(446, 112, 34, 30, 'ill-soft', 4)}${P('M463 112 L470 126 L458 136 L470 142', 'ill-bad')}${T(496, 132, 'Broken', 'ill-ink ill-small', 'start')}${T(496, 152, 'auth', 'ill-muted ill-xsmall', 'start')}${R(64, 196, 172, 86)}${C(102, 239, 17, 'ill-soft')}${LN(102, 222, 102, 256)}${LN(85, 239, 119, 239)}${T(136, 240, 'Misconfig', 'ill-ink ill-small', 'start')}${R(242, 196, 172, 86)}${R(264, 216, 36, 46, 'ill-soft', 4)}${R(272, 226, 20, 8, 'ill-accent', 2)}${T(316, 234, 'Old parts', 'ill-ink ill-small', 'start')}${T(316, 254, 'components', 'ill-muted ill-xsmall', 'start')}${R(420, 196, 172, 86)}${P('M446 222 L502 222 L502 258 L446 258 Z')}${P('M446 236 L502 236')}${T(518, 240, 'Design', 'ill-ink ill-small', 'start')}`,
  'tc360-205-2-1': `${R(82, 86, 476, 204)}${LN(82, 118, 558, 118)}${DOTS([[106, 102], [128, 102], [150, 102]], 5)}${T(320, 152, "db.prepare('SELECT ... WHERE id = ?')", 'ill-good ill-mono')}${C(522, 144, 15, 'ill-good')}${P('M514 144 l6 6 11-13', 'ill-darkline')}${T(320, 176, 'parameterized: data stays data', 'ill-muted ill-xsmall')}${T(320, 222, "'SELECT ...' + userInput", 'ill-bad ill-mono')}${LN(508, 204, 532, 228)}${LN(532, 204, 508, 228, 'ill-bad')}${T(320, 252, 'string building: injection risk', 'ill-muted ill-xsmall')}`,
  'tc360-205-2-2': `${R(232, 64, 176, 240, 'ill-box', 26)}${T(320, 96, 'Permissions', 'ill-ink ill-small')}${T(258, 132, 'Camera', 'ill-muted ill-xsmall', 'start')}${R(344, 118, 44, 20, 'ill-good', 10)}${C(378, 128, 8, 'ill-darkfill')}${T(258, 168, 'Contacts', 'ill-muted ill-xsmall', 'start')}${R(344, 154, 44, 20, 'ill-box', 10)}${C(356, 164, 8, 'ill-accent')}${T(258, 204, 'Location', 'ill-muted ill-xsmall', 'start')}${R(344, 190, 44, 20, 'ill-box', 10)}${C(356, 200, 8, 'ill-accent')}${R(256, 238, 128, 42, 'ill-soft', 8)}${T(320, 264, 'secure storage', 'ill-ink ill-xsmall')}`,
  'tc360-206-1-1': `${R(82, 66, 476, 226, 'ill-dashbox')}${T(130, 92, 'approved scope', 'ill-muted ill-xsmall', 'start')}${P('M120 140 H300 V190 H210')}${P('M120 250 H320 V210 H430 V140')}${P('M380 140 H520')}${LN(320, 120, 320, 196)}${P('M320 120 L362 136 L320 152 Z', 'ill-bad')}${C(320, 210, 10, 'ill-good')}${T(320, 258, 'flag', 'ill-ink ill-small')}${T(320, 314, 'Stay inside the fence', 'ill-muted ill-small')}`,
  'tc360-206-1-2': `${P('M320 93 A92 92 0 0 1 412 185', 'ill-line ill-seg1')}${P('M412 185 A92 92 0 0 1 320 277', 'ill-line ill-seg2')}${P('M320 277 A92 92 0 0 1 228 185', 'ill-line ill-seg3')}${P('M228 185 A92 92 0 0 1 320 93', 'ill-line ill-seg4')}${C(320, 185, 34, 'ill-soft')}${T(320, 191, 'Goal', 'ill-ink ill-small')}${T(448, 128, 'Crypto', 'ill-ink ill-small', 'start')}${T(448, 246, 'Forensics', 'ill-ink ill-small', 'start')}${T(96, 246, 'Web', 'ill-ink ill-small', 'end')}${T(96, 128, 'General', 'ill-ink ill-small', 'end')}`,
  'tc360-206-2-1': `${R(144, 92, 176, 202)}${R(320, 92, 176, 202)}${LN(320, 92, 320, 294)}${CHECK(174, 126)}${LN(200, 122, 296, 122)}${LN(174, 156, 296, 156)}${LN(174, 188, 296, 188)}${CHECK(174, 224)}${LN(200, 220, 296, 220)}${LN(174, 256, 260, 256)}${T(408, 140, 'What failed?', 'ill-warn ill-small')}${LN(348, 168, 472, 168)}${LN(348, 200, 472, 200)}${T(408, 240, 'Hints used', 'ill-muted ill-xsmall')}${T(320, 318, 'Your journal is your portfolio', 'ill-muted ill-small')}`,
  'tc360-206-2-2': `${P('M128 268 H212')}${P('M212 268 V226 H296')}${P('M296 226 V184 H380')}${P('M380 184 V142 H464')}${C(170, 268, 15)}${T(170, 274, '1', 'ill-labeldark ill-small')}${T(170, 300, 'Goal', 'ill-ink ill-small')}${C(254, 226, 15)}${T(254, 232, '2', 'ill-labeldark ill-small')}${T(254, 258, 'Approach', 'ill-ink ill-small')}${C(338, 184, 15)}${T(338, 190, '3', 'ill-labeldark ill-small')}${T(338, 216, 'Result', 'ill-ink ill-small')}${C(422, 142, 15, 'ill-good')}${T(422, 148, '4', 'ill-labeldark ill-small')}${T(422, 174, 'Lesson', 'ill-ink ill-small')}${P('M464 142 L500 106 L512 142', 'ill-good')}`,
  'tc360-207-1-1': `<circle cx="272" cy="172" r="66" class="ill-soft"/><circle cx="368" cy="172" r="66" class="ill-soft2"/><circle cx="320" cy="228" r="66" class="ill-soft3"/>${T(244, 150, 'G', 'ill-accent ill-big')}${T(396, 150, 'R', 'ill-gold ill-big')}${T(320, 262, 'C', 'ill-good ill-big')}${T(176, 120, 'Governance', 'ill-muted ill-small', 'end')}${T(464, 120, 'Risk', 'ill-muted ill-small', 'start')}${T(320, 322, 'Compliance', 'ill-muted ill-small')}`,
  'tc360-207-1-2': `${Array.from({ length: 25 }, (_, i) => { const col = i % 5, row = Math.floor(i / 5); const score = col + (4 - row); const cls = score >= 7 ? 'ill-cell-high' : score >= 4 ? 'ill-cell-med' : 'ill-cell-low'; return R(172 + col * 52, 84 + row * 40, 44, 34, cls, 6) }).join('')}${DOTS([[224, 101], [380, 181], [276, 261]], 5, 'ill-darkfill')}${T(306, 66, 'Impact', 'ill-muted ill-xsmall')}${T(128, 196, 'likelihood', 'ill-muted ill-xsmall')}${T(320, 312, 'Risk = likelihood x impact', 'ill-accent ill-label')}`,
  'tc360-207-2-1': `${P('M262 84 L378 84 L404 124 L236 124 Z', 'ill-soft')}${T(320, 110, 'Policy', 'ill-ink ill-small')}${P('M230 128 L410 128 L436 168 L204 168 Z')}${T(320, 154, 'Standards', 'ill-ink ill-small')}${P('M198 172 L442 172 L468 212 L172 212 Z')}${T(320, 198, 'Procedures', 'ill-ink ill-small')}${P('M166 216 L474 216 L500 256 L140 256 Z')}${T(320, 242, 'Guidelines', 'ill-ink ill-small')}${T(320, 304, 'From rule to step-by-step', 'ill-muted ill-small')}`,
  'tc360-207-2-2': `<rect x="96" y="108" width="170" height="170" rx="12" class="ill-box" transform="rotate(-8 181 193)"/><rect x="232" y="92" width="180" height="186" rx="12" class="ill-soft" transform="rotate(3 322 185)"/><rect x="364" y="112" width="160" height="166" rx="12" class="ill-box" transform="rotate(9 444 195)"/>${T(181, 180, 'NIST CSF', 'ill-ink ill-small')}${T(322, 180, 'ISO 27001', 'ill-ink ill-small')}${T(444, 180, 'CIS Controls', 'ill-ink ill-small')}${R(462, 252, 110, 26, 'ill-gold', 13)}${T(517, 270, 'data laws', 'ill-labeldark ill-xsmall')}`,
  'tc360-208-1-1': `${LN(320, 76, 320, 284, 'ill-line ill-dash')}${T(190, 104, 'Provider secures', 'ill-accent ill-label')}${R(84, 122, 212, 42, 'ill-soft')}${T(190, 149, 'Data centres', 'ill-ink ill-small')}${R(84, 174, 212, 42, 'ill-soft')}${T(190, 201, 'Hardware + network', 'ill-ink ill-small')}${R(84, 226, 212, 42, 'ill-soft')}${T(190, 253, 'The cloud itself', 'ill-ink ill-small')}${T(450, 104, 'You secure', 'ill-gold ill-label')}${R(344, 122, 212, 42)}${T(450, 149, 'Your data', 'ill-ink ill-small')}${R(344, 174, 212, 42)}${T(450, 201, 'Accounts + access', 'ill-ink ill-small')}${R(344, 226, 212, 42)}${T(450, 253, 'Settings', 'ill-ink ill-small')}`,
  'tc360-208-1-2': `<circle cx="196" cy="186" r="74" class="ill-ring"/>${C(150, 238, 15, 'ill-gold')}${LN(160, 250, 186, 278)}${LN(174, 262, 188, 256)}${T(120, 302, 'User key', 'ill-muted ill-xsmall', 'end')}${C(232, 252, 15, 'ill-accent')}${LN(240, 264, 262, 292)}${LN(254, 276, 268, 270)}${T(296, 302, 'Role key', 'ill-muted ill-xsmall', 'start')}${R(392, 104, 168, 176)}${R(414, 126, 124, 132, 'ill-soft', 8)}${C(476, 176, 13, 'ill-gold')}${LN(476, 188, 476, 208)}${LN(476, 198, 492, 198)}${T(476, 242, 'ROOT', 'ill-gold ill-label')}${T(476, 302, 'locked away + MFA', 'ill-muted ill-xsmall')}`,
  'tc360-208-2-1': `${P('M128 128 H292 L272 256 H148 Z', 'ill-soft')}${R(186, 176, 48, 38, 'ill-box', 6)}${P('M196 176 a14 12 0 0 1 28 0')}${C(210, 192, 6, 'ill-gold')}${T(210, 282, 'Private', 'ill-good ill-small')}${P('M368 128 H532 L512 256 H388 Z', 'ill-clearbox')}${P('M450 176 L474 216 L426 216 Z', 'ill-bad')}${T(450, 206, '!', 'ill-stoptext')}${T(450, 282, 'Public = danger', 'ill-bad ill-small')}`,
  'tc360-208-2-2': `${R(64, 104, 232, 180)}${T(180, 132, 'Audit log + alerts', 'ill-ink ill-xsmall')}${P('M88 220 L140 176 L196 196 L272 140', 'ill-good')}${C(272, 140, 8, 'ill-bad')}${T(180, 262, 'Zone A', 'ill-muted ill-xsmall')}${P('M300 194 L376 194')}${P('M364 184 L378 194 L364 204')}${R(384, 104, 192, 180)}${CHECK(432, 150)}${T(480, 156, 'Zone B ready', 'ill-ink ill-small', 'start')}${LN(408, 196, 552, 196)}${LN(408, 224, 516, 224)}${T(480, 262, 'backups tested', 'ill-muted ill-xsmall')}${T(320, 318, 'Budget alerts catch stolen credentials', 'ill-muted ill-small')}`,
}


function illustrationSvg(lesson, slug) {
  const key = slug
  const motif = MOTIFS[key]
  if (!motif) throw new Error(`Missing SVG motif for lesson ${key} (${lesson.illustration_brief})`)
  const brief = escXml(lesson.illustration_brief)
  const caption = escXml(lesson.title.length > 52 ? `${lesson.title.slice(0, 49)}...` : lesson.title)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360" role="img" aria-labelledby="tit-${key}" class="lesson-illustration-svg"><title id="tit-${key}">${brief}</title><defs><linearGradient id="bg-${key}" x1="0" y1="0" x2="1" y2="1"><stop class="ill-stop-a"/><stop offset="1" class="ill-stop-b"/></linearGradient><pattern id="gr-${key}" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" class="ill-grid"/></pattern></defs><rect width="640" height="360" rx="18" fill="url(#bg-${key})"/><rect width="640" height="360" rx="18" fill="url(#gr-${key})"/><g class="ill-motif">${motif}</g><text x="320" y="334" text-anchor="middle" class="ill-caption">${caption}</text></svg>`
}

const THUMBNAILS = {
  'TC360-101': '/assets/courses/intro-cybersecurity.svg',
  'TC360-102': '/assets/courses/intro-networking.svg',
}
const thumbnailFor = (code) => THUMBNAILS[code] || '/assets/courses/cyber-pathways.svg'

function validate(p) {
  let modules = 0, lessons = 0, quizzes = 0, questions = 0
  const seen = new Set()
  for (const course of p.courses) {
    if (seen.has(course.code)) throw new Error(`Duplicate course code ${course.code}`)
    seen.add(course.code)
    for (const mod of course.modules) {
      modules += 1
      if (mod.badge?.points !== 100) throw new Error(`Badge points must be 100 (${course.code} module ${mod.order})`)
      if (mod.quiz.pass_percent !== 70 || mod.quiz.max_attempts !== 3) {
        throw new Error(`Quiz pass/attempts changed (${course.code} module ${mod.order}); update header notes if intentional`)
      }
      quizzes += 1
      questions += mod.quiz.questions.length
      for (const q of mod.quiz.questions) {
        if (q.options.length < 2 || q.options.length > 6 || q.answer_index < 0 || q.answer_index >= q.options.length) {
          throw new Error(`Bad question in ${course.code}: ${q.question}`)
        }
      }
      for (const lesson of mod.lessons) {
        lessons += 1
        if (lesson.illustration_brief.length > 200) throw new Error(`illustration_brief over image_alt limit: ${lesson.title}`)
        const key = `${course.code.toLowerCase()}-${mod.order}-${lesson.order}`
        if (!MOTIFS[key]) throw new Error(`Missing motif ${key}`)
      }
    }
  }
  const expected = { courses: 10, modules: 24, lessons: 48, quizzes: 24, questions: 72 }
  const actual = { courses: p.courses.length, modules, lessons, quizzes, questions }
  for (const [k, v] of Object.entries(expected)) {
    if (actual[k] !== v) throw new Error(`Count mismatch ${k}: expected ${v}, got ${actual[k]}`)
  }
  for (const svg of Object.values(MOTIFS)) {
    if (/<script|https?:|<image|href\s*=|on\w+\s*=|javascript:/i.test(svg)) {
      throw new Error(`Forbidden content in SVG motif: ${svg.slice(0, 80)}`)
    }
  }
  return actual
}

function buildSql(p) {
  const out = []
  out.push(`-- talkcyber360-course-pack seed: TalkCyber360 Academy introductory course pack.
-- Run AFTER schema.sql (and migrations/002_course_plans_enrollments.sql when used) in the
-- Supabase SQL Editor. Regenerate with: node scripts/generate-course-pack-seed.mjs
-- Source pack: talkcyber360-course-pack.json (10 courses, 24 modules, 48 lessons,
-- 24 quizzes, 72 questions).
--
-- IDEMPOTENCY / INSTRUCTOR-EDIT SAFETY
-- Safe to re-run. It INSERTS only rows that are missing and UPDATEs only EMPTY fields:
--   courses  by course_code            lessons  by (module_id, sort_order)
--   modules  by (course_id, sort_order) quizzes  by (module_id, title)
--   questions by (quiz_id, sort_order)
-- Non-empty instructor content (including lessons/quizzes already seeded by
-- seed-courses.sql at the same sort_order) is never overwritten. Pack "order" values
-- are 1-based in JSON; sort_order stores order - 1 so rows align with seed-courses.sql.
-- Where an existing row collides at the same key, the existing row wins; run this seed
-- on a fresh database INSTEAD of seed-courses.sql to apply the pack verbatim.
--
-- FIELD MAPPING (pack -> existing tables/columns; additive columns only, nothing renamed/dropped)
--   code/title/level/guided_hours/summary -> courses.course_code/course_name/level/estimated_hours/description
--   free_reference_links[]                -> courses.reference_links jsonb [{label,url}] ("Further reading")
--   course_certificate.title              -> courses.certificate_title (title only; see unmapped rule below)
--   module.title/summary                  -> course_modules.title/description
--   badge.{name,description,points}       -> course_modules.badge_name/badge_description/badge_points
--   lesson.title/content_markdown         -> course_lessons.title/content (rendered as Markdown in the lesson view)
--   lesson.objectives[]/key_terms[]       -> course_lessons.objectives/key_terms jsonb ("You will learn" box / chips)
--   lesson.illustration_brief             -> course_lessons.image_alt text + original inline SVG in illustration_svg
--   lesson.minutes                        -> course_lessons.estimated_minutes
--   quiz.title/pass_percent/max_attempts  -> course_quizzes.title/pass_percent/max_attempts
--   question.{question,options,answer_index,explanation}
--                                         -> course_quiz_questions.{prompt,choices,correct_index,explanation}
-- New columns are added below with ADD COLUMN IF NOT EXISTS (nullable or defaulted) so
-- existing rows, the instructor API, and earned-badge rows are untouched: module_badges
-- still records per-student awards and evaluate_course_awards still grants 100 points.
--
-- FIELDS THAT COULD NOT BE MAPPED / INTENTIONALLY NOT STORED
--   pricing_key        : not stored. It equals course_code for every pack course and prices
--                        already live in course_plans / client pricing config keyed by course_code.
--   cover_art_brief    : not stored as text. thumbnail_url keeps the existing in-app cover art
--                        (/assets/courses/intro-cybersecurity.svg, intro-networking.svg,
--                        cyber-pathways.svg); briefs for 101/102/208 state the art is already in the app.
--   module.video_hint  : intentionally dropped. No external video is embedded or re-hosted.
--   course_certificate.rule ("Issued for instructor/admin review after every module badge..."):
--                        already enforced by evaluate_course_awards + certificates review flow;
--                        only the certificate title is stored.
--   badge award points : stored on course_modules.badge_points (100) for display/config, but the
--                        award function still hard-codes 100 points and a 70% pass check. All pack
--                        values are 100 points / 70%, so behaviour is identical today; changing a
--                        badge_points/pass_percent value later would also need that function updated.
--   courses.course_name/level/estimated_hours on EXISTING courses: these NOT NULL columns have no
--                        "empty" state (defaults Beginner/4), so an existing course keeps its current
--                        name/level/hours. Notably TC360-201 keeps seed-courses.sql values
--                        ("Ethical Hacking Foundations", 5 hours) over the pack's ("Ethical Hacking", 6).
--   lesson minutes as a gated duration: stored and displayed, but lessons have no timed gating in the app.
--
-- No third-party images or videos are copied or embedded: illustrations are original inline SVG
-- generated from each illustration_brief (cyan/navy, theme-aware via CSS classes), and reference
-- links are plain outbound links labelled in the UI.

alter table public.courses
  add column if not exists reference_links jsonb not null default '[]'::jsonb;
alter table public.courses
  add column if not exists certificate_title text;
alter table public.course_modules
  add column if not exists badge_name text;
alter table public.course_modules
  add column if not exists badge_description text;
alter table public.course_modules
  add column if not exists badge_points smallint not null default 100
  check (badge_points between 0 and 10000);
alter table public.course_lessons
  add column if not exists objectives jsonb not null default '[]'::jsonb;
alter table public.course_lessons
  add column if not exists key_terms jsonb not null default '[]'::jsonb;
alter table public.course_lessons
  add column if not exists illustration_svg text;
alter table public.course_lessons
  add column if not exists estimated_minutes smallint
  check (estimated_minutes is null or estimated_minutes between 1 and 600);
alter table public.course_quizzes
  add column if not exists pass_percent smallint not null default 70
  check (pass_percent between 1 and 100);
`)

  const courseRows = p.courses.map((c) => `    (${sqlText(c.code)}, ${sqlText(c.title)}, ${sqlText(c.summary)}, ${sqlText(c.level)}, ${c.guided_hours}, ${sqlText(thumbnailFor(c.code))}, ${sqlText(c.course_certificate.title)}, ${sqlJson(c.free_reference_links)})`).join(',\n')
  out.push(`-- Courses: insert missing by course_code; fill only empty description/thumbnail/links/certificate title.`)
  out.push(`insert into public.courses (course_code, course_name, description, level, estimated_hours, thumbnail_url, certificate_title, reference_links)
values
${courseRows}
on conflict (course_code) do nothing;

update public.courses course
set description = case when course.description = '' then seed.description else course.description end,
    thumbnail_url = coalesce(course.thumbnail_url, seed.thumbnail_url),
    certificate_title = coalesce(course.certificate_title, seed.certificate_title),
    reference_links = case when course.reference_links = '[]'::jsonb then seed.reference_links else course.reference_links end
from (values
${courseRows}
) as seed(course_code, course_name, description, level, estimated_hours, thumbnail_url, certificate_title, reference_links)
where course.course_code = seed.course_code;
`)

  const moduleRows = []
  for (const c of p.courses) for (const m of c.modules) {
    moduleRows.push(`    (${sqlText(c.code)}, ${m.order - 1}, ${sqlText(m.title)}, ${sqlText(m.summary)}, ${sqlText(m.badge.name)}, ${sqlText(m.badge.description)}, ${m.badge.points})`)
  }
  const moduleValues = moduleRows.join(',\n')
  out.push(`-- Modules (+ badge definitions at 100 points): insert missing by (course, sort_order); fill empty summary/badge fields.`)
  out.push(`with module_seed(course_code, sort_order, title, description, badge_name, badge_description, badge_points) as (
  values
${moduleValues}
)
insert into public.course_modules (course_id, title, description, sort_order, badge_name, badge_description, badge_points)
select course.id, seed.title, seed.description, seed.sort_order, seed.badge_name, seed.badge_description, seed.badge_points
from module_seed seed
join public.courses course on course.course_code = seed.course_code
where not exists (
  select 1 from public.course_modules existing
  where existing.course_id = course.id and existing.sort_order = seed.sort_order
);

with module_seed(course_code, sort_order, title, description, badge_name, badge_description, badge_points) as (
  values
${moduleValues}
)
update public.course_modules module
set description = case when module.description is null or module.description = '' then seed.description else module.description end,
    badge_name = coalesce(module.badge_name, seed.badge_name),
    badge_description = coalesce(module.badge_description, seed.badge_description),
    badge_points = case when module.badge_points is null or module.badge_points = 0 then seed.badge_points else module.badge_points end
from module_seed seed
join public.courses course on course.course_code = seed.course_code
where module.course_id = course.id and module.sort_order = seed.sort_order;
`)

  const lessonRows = []
  for (const c of p.courses) for (const m of c.modules) for (const l of m.lessons) {
    const slug = `${c.code.toLowerCase()}-${m.order}-${l.order}`
    lessonRows.push(`    (${sqlText(c.code)}, ${m.order - 1}, ${l.order - 1}, ${sqlText(l.title)}, ${dollar('lesson', l.content_markdown)}, ${sqlJson(l.objectives)}, ${sqlJson(l.key_terms)}, ${dollar('svg', illustrationSvg(l, slug))}, ${l.minutes}, ${sqlText(l.illustration_brief)})`)
  }
  const lessonValues = lessonRows.join(',\n')
  out.push(`-- Lessons: content_markdown -> content (Markdown notes); objectives/key_terms/illustration/minutes alongside.`)
  out.push(`with lesson_seed(course_code, module_order, sort_order, title, content, objectives, key_terms, illustration_svg, estimated_minutes, image_alt) as (
  values
${lessonValues}
)
insert into public.course_lessons (course_id, module_id, title, content, objectives, key_terms, illustration_svg, estimated_minutes, image_alt, sort_order)
select course.id, module.id, seed.title, seed.content, seed.objectives, seed.key_terms, seed.illustration_svg, seed.estimated_minutes, seed.image_alt, seed.sort_order
from lesson_seed seed
join public.courses course on course.course_code = seed.course_code
join public.course_modules module on module.course_id = course.id and module.sort_order = seed.module_order
where not exists (
  select 1 from public.course_lessons existing
  where existing.module_id = module.id and existing.sort_order = seed.sort_order
);

with lesson_seed(course_code, module_order, sort_order, title, content, objectives, key_terms, illustration_svg, estimated_minutes, image_alt) as (
  values
${lessonValues}
)
update public.course_lessons lesson
set content = case when lesson.content is null or btrim(lesson.content) = '' then seed.content else lesson.content end,
    objectives = case when lesson.objectives is null or lesson.objectives = '[]'::jsonb then seed.objectives else lesson.objectives end,
    key_terms = case when lesson.key_terms is null or lesson.key_terms = '[]'::jsonb then seed.key_terms else lesson.key_terms end,
    illustration_svg = coalesce(lesson.illustration_svg, seed.illustration_svg),
    estimated_minutes = coalesce(lesson.estimated_minutes, seed.estimated_minutes),
    image_alt = coalesce(lesson.image_alt, seed.image_alt)
from lesson_seed seed
join public.courses course on course.course_code = seed.course_code
join public.course_modules module on module.course_id = course.id and module.sort_order = seed.module_order
where lesson.module_id = module.id and lesson.sort_order = seed.sort_order;
`)

  const quizRows = []
  for (const c of p.courses) for (const m of c.modules) {
    quizRows.push(`    (${sqlText(c.code)}, ${m.order - 1}, ${sqlText(m.quiz.title)}, ${m.quiz.pass_percent}, ${m.quiz.max_attempts})`)
  }
  const quizValues = quizRows.join(',\n')
  out.push(`-- Quizzes: insert missing by (module, title) at 70% pass / 3 attempts; existing quizzes keep their settings.`)
  out.push(`with quiz_seed(course_code, module_order, title, pass_percent, max_attempts) as (
  values
${quizValues}
)
insert into public.course_quizzes (module_id, title, is_pop_quiz, pass_percent, max_attempts)
select module.id, seed.title, false, seed.pass_percent, seed.max_attempts
from quiz_seed seed
join public.courses course on course.course_code = seed.course_code
join public.course_modules module on module.course_id = course.id and module.sort_order = seed.module_order
where not exists (
  select 1 from public.course_quizzes existing
  where existing.module_id = module.id and existing.title = seed.title
);
`)

  const questionRows = []
  for (const c of p.courses) for (const m of c.modules) m.quiz.questions.forEach((q, i) => {
    questionRows.push(`    (${sqlText(c.code)}, ${m.order - 1}, ${sqlText(m.quiz.title)}, ${i}, ${sqlText(q.question)}, ${sqlJson(q.options)}, ${q.answer_index}, ${sqlText(q.explanation)})`)
  })
  const questionValues = questionRows.join(',\n')
  out.push(`-- Questions: insert missing by (quiz, sort_order); fill a missing explanation only.`)
  out.push(`with question_seed(course_code, module_order, quiz_title, sort_order, prompt, choices, correct_index, explanation) as (
  values
${questionValues}
)
insert into public.course_quiz_questions (quiz_id, prompt, choices, correct_index, explanation, sort_order)
select quiz.id, seed.prompt, seed.choices, seed.correct_index, seed.explanation, seed.sort_order
from question_seed seed
join public.courses course on course.course_code = seed.course_code
join public.course_modules module on module.course_id = course.id and module.sort_order = seed.module_order
join public.course_quizzes quiz on quiz.module_id = module.id and quiz.title = seed.quiz_title
where not exists (
  select 1 from public.course_quiz_questions existing
  where existing.quiz_id = quiz.id and existing.sort_order = seed.sort_order
);

with question_seed(course_code, module_order, quiz_title, sort_order, prompt, choices, correct_index, explanation) as (
  values
${questionValues}
)
update public.course_quiz_questions question
set explanation = coalesce(question.explanation, seed.explanation)
from question_seed seed
join public.courses course on course.course_code = seed.course_code
join public.course_modules module on module.course_id = course.id and module.sort_order = seed.module_order
join public.course_quizzes quiz on quiz.module_id = module.id and quiz.title = seed.quiz_title
where question.quiz_id = quiz.id and question.sort_order = seed.sort_order and question.explanation is null;
`)
  return out.join('\n')
}

const counts = validate(pack)
const sql = buildSql(pack)
writeFileSync(join(root, 'seed-course-pack.sql'), sql)
console.log(`Wrote seed-course-pack.sql: ${counts.courses} courses, ${counts.modules} modules, ${counts.lessons} lessons, ${counts.quizzes} quizzes, ${counts.questions} questions`)
