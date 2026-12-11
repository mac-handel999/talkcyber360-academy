import PDFDocument from 'pdfkit'

export function createCredentialPdf({ kind, student, course, module, publicId, issuedAt, verificationUrl }) {
  const document = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 52 })
  const chunks = []
  const result = new Promise((resolve, reject) => {
    document.on('data', (chunk) => chunks.push(chunk))
    document.on('end', () => resolve(Buffer.concat(chunks)))
    document.on('error', reject)
  })

  const title = kind === 'certificate' ? 'CERTIFICATE OF COMPLETION' : 'MODULE ACHIEVEMENT'
  const achievement = kind === 'certificate' ? course : module
  const learner = student.username ? `@${student.username}` : student.full_name || 'Academy learner'
  const date = new Date(issuedAt).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })

  document.rect(0, 0, document.page.width, document.page.height).fill('#07111f')
  document.lineWidth(3).strokeColor('#00dce8').roundedRect(24, 24, document.page.width - 48, document.page.height - 48, 16).stroke()
  document.fillColor('#00dce8').fontSize(13).font('Helvetica-Bold').text('TALKCYBER360 ACADEMY', 52, 74, { align: 'center', characterSpacing: 2 })
  document.fillColor('#f2f8ff').fontSize(27).font('Helvetica-Bold').text(title, 56, 122, { align: 'center' })
  document.fillColor('#aab9ca').fontSize(14).font('Helvetica').text('This achievement is proudly awarded to', 56, 180, { align: 'center' })
  document.fillColor('#ffffff').fontSize(32).font('Helvetica-Bold').text(learner, 56, 216, { align: 'center' })
  document.fillColor('#aab9ca').fontSize(14).font('Helvetica').text(kind === 'certificate' ? 'for successfully completing the programme' : 'for completing the module', 56, 272, { align: 'center' })
  document.fillColor('#00dce8').fontSize(23).font('Helvetica-Bold').text(achievement, 70, 310, { align: 'center', width: document.page.width - 140 })
  document.fillColor('#aab9ca').fontSize(11).font('Helvetica').text(`Issued ${date} · Credential ID ${publicId}`, 56, 384, { align: 'center' })
  document.fillColor('#f2f8ff').fontSize(10).text(`Verify this credential: ${verificationUrl}`, 56, 414, { align: 'center' })
  document.end()

  return result
}
