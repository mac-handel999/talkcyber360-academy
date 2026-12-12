/* ==========================================================================
   TalkCyber360 Academy — Announcement banner config
   Simple config source of truth for the top announcement banner.
   Dismissal is persisted per-message-id in localStorage.
   ========================================================================== */

export const ANNOUNCEMENTS = [
  {
    id: 'welcome-2026',
    title: 'Welcome to TalkCyber360 Academy',
    body: 'New labs, tracks and certifications are now live. Start your first module today.',
    linkText: 'Read more',
    linkHref: '/courses',
  },
  {
    id: 'tracks-live',
    title: 'Ten learning tracks launched',
    body: 'From Foundations to Job-Ready, pick a track and level up your cybersecurity skills.',
    linkText: 'Read more',
    linkHref: '/courses',
  },
  {
    id: 'badge-program',
    title: 'Badge program update',
    body: 'Complete a course with 70%+ to earn a verifiable badge and certificate.',
    linkText: 'Read more',
    linkHref: '/credentials',
  },
]

export default ANNOUNCEMENTS
