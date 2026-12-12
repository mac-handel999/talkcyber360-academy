function isSafeUrl(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol)
  } catch {
    return false
  }
}

function renderInline(text) {
  const nodes = []
  let cursor = 0
  let key = 0

  while (cursor < text.length) {
    const candidates = []
    const boldAt = text.indexOf('**', cursor)
    if (boldAt >= 0) candidates.push({ at: boldAt, kind: 'bold', width: 2 })
    const codeAt = text.indexOf('`', cursor)
    if (codeAt >= 0) candidates.push({ at: codeAt, kind: 'code', width: 1 })
    const linkAt = text.indexOf('[', cursor)
    if (linkAt >= 0) candidates.push({ at: linkAt, kind: 'link', width: 1 })
    const emphasisAt = text.indexOf('*', cursor)
    if (emphasisAt >= 0) candidates.push({ at: emphasisAt, kind: 'emphasis', width: emphasisAt === boldAt ? 1 : 1 })
    if (!candidates.length) break
    candidates.sort((a, b) => a.at - b.at || b.width - a.width)
    const candidate = candidates[0]

    if (candidate.at > cursor) {
      nodes.push(text.slice(cursor, candidate.at))
      cursor = candidate.at
    }

    if (candidate.kind === 'bold') {
      const close = text.indexOf('**', cursor + 2)
      if (close <= cursor + 2) { nodes.push('*'); cursor += 1; continue }
      nodes.push(<strong key={key++}>{renderInline(text.slice(cursor + 2, close))}</strong>)
      cursor = close + 2
    } else if (candidate.kind === 'emphasis') {
      const close = text.indexOf('*', cursor + 1)
      if (close <= cursor + 1) { nodes.push('*'); cursor += 1; continue }
      nodes.push(<em key={key++}>{renderInline(text.slice(cursor + 1, close))}</em>)
      cursor = close + 1
    } else if (candidate.kind === 'code') {
      const close = text.indexOf('`', cursor + 1)
      if (close <= cursor + 1) { nodes.push('`'); cursor += 1; continue }
      nodes.push(<code key={key++}>{text.slice(cursor + 1, close)}</code>)
      cursor = close + 1
    } else {
      const match = text.slice(cursor).match(/^\[([^\]]+)\]\((https?:[^)\s]+)\)/)
      if (!match || !isSafeUrl(match[2])) { nodes.push('['); cursor += 1; continue }
      nodes.push(
        <a key={key++} href={match[2]} target="_blank" rel="noreferrer">
          {renderInline(match[1])}
        </a>,
      )
      cursor += match[0].length
    }
  }

  if (cursor < text.length) nodes.push(text.slice(cursor))
  return nodes
}

export function renderMarkdown(markdown) {
  if (!markdown || typeof markdown !== 'string') return null
  const blocks = markdown.split(/\n{2,}/).map((block) => block.trim()).filter(Boolean)

  return blocks.map((block, index) => {
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean)
    if (!lines.length) return null

    if (lines.every((line) => /^\d+[.)]\s+/.test(line))) {
      return (
        <ol key={index}>
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{renderInline(line.replace(/^\d+[.)]\s+/, ''))}</li>
          ))}
        </ol>
      )
    }

    if (lines.every((line) => /^[-*]\s+/.test(line))) {
      return (
        <ul key={index}>
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{renderInline(line.replace(/^[-*]\s+/, ''))}</li>
          ))}
        </ul>
      )
    }

    const heading = lines[0].match(/^(#{1,3})\s+(.+)$/)
    if (heading && lines.length === 1) {
      const HeadingTag = heading[1].length === 1 ? 'h2' : 'h3'
      return <HeadingTag key={index}>{renderInline(heading[2])}</HeadingTag>
    }

    if (lines.every((line) => /^>\s?/.test(line))) {
      return (
        <blockquote key={index}>
          <p>{renderInline(lines.map((line) => line.replace(/^>\s?/, '')).join(' '))}</p>
        </blockquote>
      )
    }

    return <p key={index}>{renderInline(lines.join(' '))}</p>
  })
}
