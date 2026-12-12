import { useMemo } from 'react'
import { renderMarkdown } from '../lib/markdown'

function sanitizeIllustrationSvg(svg) {
  if (typeof svg !== 'string' || !/<svg[\s>]/i.test(svg)) return null
  if (/<script|<iframe|<video|<image|javascript:/i.test(svg)) return null
  try {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
    if (doc.querySelector('parsererror')) return null
    const root = doc.documentElement
    if (!root || root.tagName.toLowerCase() !== 'svg') return null
    root.querySelectorAll('script, foreignObject, iframe, video, audio, a, style, image, use').forEach((node) => node.remove())
    root.querySelectorAll('*').forEach((element) => {
      ;[...element.attributes].forEach((attribute) => {
        const name = attribute.name.toLowerCase()
        if (name.startsWith('on') || name === 'href' || name === 'xlink:href' || name === 'style') {
          element.removeAttribute(attribute.name)
        }
      })
    })
    return new XMLSerializer().serializeToString(root)
  } catch {
    return null
  }
}

function normalizedLinks(referenceLinks, lesson) {
  const candidates = Array.isArray(referenceLinks) ? referenceLinks : []
  const links = candidates
    .map((link) => (typeof link === 'string' ? { label: link, url: link } : link))
    .filter((link) => link && typeof link.url === 'string')
    .map((link) => ({ label: String(link.label || link.url), url: link.url.trim() }))
    .filter((link) => {
      try {
        return ['http:', 'https:'].includes(new URL(link.url).protocol)
      } catch {
        return false
      }
    })
  if (links.length || !lesson.resource_url) return links
  return [{ label: 'Open learning resource', url: lesson.resource_url }]
}

export default function LessonBody({ lesson, referenceLinks }) {
  const illustrationSvg = useMemo(
    () => sanitizeIllustrationSvg(lesson.illustration_svg),
    [lesson.illustration_svg],
  )
  const objectives = (Array.isArray(lesson.objectives) ? lesson.objectives : [])
    .filter((objective) => typeof objective === 'string' && objective.trim())
  const keyTerms = (Array.isArray(lesson.key_terms) ? lesson.key_terms : [])
    .filter((term) => typeof term === 'string' && term.trim())
  const links = normalizedLinks(referenceLinks, lesson)

  return (
    <div className="lesson-body">
      {objectives.length > 0 && (
        <section className="lesson-objectives" aria-label="Learning objectives">
          <h4>You will learn</h4>
          <ul>
            {objectives.map((objective) => (
              <li key={objective}>{objective}</li>
            ))}
          </ul>
        </section>
      )}

      {illustrationSvg ? (
        <figure
          className="lesson-illustration"
          aria-label={lesson.image_alt || lesson.title}
          dangerouslySetInnerHTML={{ __html: illustrationSvg }}
        />
      ) : lesson.image_url ? (
        <img className="lesson-image" src={lesson.image_url} alt={lesson.image_alt || lesson.title} />
      ) : null}

      {lesson.content && (
        <div className="lesson-content-body lesson-md">{renderMarkdown(lesson.content)}</div>
      )}

      {keyTerms.length > 0 && (
        <div className="lesson-keyterms">
          <h4>Key terms</h4>
          <ul className="lesson-keyterms-list">
            {keyTerms.map((term) => (
              <li key={term}><span className="key-term-chip">{term}</span></li>
            ))}
          </ul>
        </div>
      )}

      {links.length > 0 && (
        <section className="lesson-further-reading" aria-label="Further reading">
          <h4>Further reading</h4>
          <ul className="further-reading-list">
            {links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noreferrer">
                  {link.label} <span aria-hidden="true">↗</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
