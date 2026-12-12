/* ==========================================================================
   TalkCyber360 Academy — Icon library (lucide-style inline SVGs)
   Consistent 20px size, 1.5px stroke, round caps/joins. Replaces ad-hoc
   text glyphs across the shell. lucide-react could not be installed (no
   network), so these inline SVGs mirror lucide's design tokens.
   ========================================================================== */

import { forwardRef } from 'react'

const ICON_SIZE = 20
const ICON_STROKE = 1.5

const SvgIcon = forwardRef(({ name, size = ICON_SIZE, stroke = ICON_STROKE, color = 'currentColor', className = '', ...props }, ref) => {
  const Comp = ICONS[name]
  if (!Comp) return null
  return <Comp size={size} stroke={stroke} color={color} className={className} {...props} ref={ref} />
})
SvgIcon.displayName = 'SvgIcon'

const icon = (displayName, viewBox, paths) => {
  const Comp = forwardRef(({ size = ICON_SIZE, stroke = ICON_STROKE, color = 'currentColor', className = '', ...props }, ref) => (
    <svg
      ref={ref}
      name={displayName}
      viewBox={viewBox}
      width={size}
      height={size}
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`ui-icon ui-icon--${displayName.toLowerCase()} ${className}`}
      aria-hidden="true"
      {...props}
    >
      {paths}
    </svg>
  ))
  Comp.displayName = displayName
  return Comp
}

const ICONS = {
  LayoutDashboard: icon('LayoutDashboard', '0 0 24 24', [
    <rect key="r" width="18" height="18" x="3" y="3" rx="2" ry="2" />,
    <path key="p" d="M3 9a2 2 0 0 1 2-2h.93a2 2 0 0 1 1.664.89l.815 1.22a2 2 0 0 1 0.216 0.284l0.003 0.004c0.008 0.012 0.017 0.023 0.025 0.036l0.004 0.007a2 2 0 0 1 0.053 0.089l0.001 0.001c0.009 0.014 0.018 0.028 0.027 0.043l0.003 0.005a2 2 0 0 1 0.041 0.078l0.001 0.001a2 2 0 0 1 0.035 0.08l0.001 0.001c0.009 0.025 0.017 0.051 0.025 0.077l0.001 0.003c0.004 0.013 0.009 0.026 0.012 0.04l0.001 0.005c0.001 0.005 0.003 0.011 0.004 0.016l0.001 0.004c0.001 0.003 0.003 0.006 0.004 0.009l0.001 0.002c0 0.001 0 0.001 0.001 0.002v0c0 0.001 0 0.001 0.001 0.002l0.001 0.003v0c0 0.001 0 0.001 0.001 0.002l0.001 0.003 0.001 0.002v0.001l0 0.001 0.001 0.002v0c0 0.001 0 0.001 0.001 0.002l0.001 0.003v0c0 0.001 0 0.001 0.001 0.002l0.001 0.002 0.001 0.004v0l0.001 0.002 0 0.001 0 0.001 0 0.001H21a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z" />
  ]),
  Mail: icon('Mail', '0 0 24 24', [
    <path key="p" d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2zm0 0l8 4-8-4-8 4 8-4zm8 12l-8-4 8-4 8 4-8 4z" />
  ]),
  Star: icon('Star', '0 0 24 24', [
    <path key="p" d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z" />
  ]),
  Settings: icon('Settings', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="3" />,
    <path key="p" d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.82l.06.06a1.65 1.65 0 0 1-1.82.33l-.06-.06a2 2 0 0 0-2.82 0l-.06-.06a1.65 1.65 0 0 1-1.82-.33l-.06.06a2 2 0 0 0-2.82 0l-.06-.06a1.65 1.65 0 0 1-3.31 0l-.06-.06a2 2 0 0 0-2.82 0l-.06-.06a1.65 1.65 0 0 1-1.82-.33l-.06-.06a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.82l.06-.06a1.65 1.65 0 0 1 1.82-.33l.06.06a2 2 0 0 0 2.82 0l.06.06a1.65 1.65 0 0 1 1.82.33l.06-.06a2 2 0 0 0 2.82 0l.06.06a1.65 1.65 0 0 1 3.31 0l.06-.06a2 2 0 0 0 2.82 0l.06-.06a1.65 1.65 0 0 1 .33 1.82l.06.06a2 2 0 0 1 0 2.82l-.06.06a1.65 1.65 0 0 1-1.82.33z" />
  ]),
  FileText: icon('FileText', '0 0 24 24', [
    <path key="p" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />,
    <polyline key="pl" points="14 2 14 8 20 8" />,
    <path key="p2" d="M16 13a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2z" />
  ]),
  CheckCircle: icon('CheckCircle', '0 0 24 24', [
    <path key="p" d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />,
    <polyline key="pl" points="22 4 12 14.01 9 11.01" />
  ]),
  Megaphone: icon('Megaphone', '0 0 24 24', [
    <path key="p" d="M11 3H3v4c0 1.1 0 2.33.16 3.45L2 12c0 1.33 0 2.67.16 3.96V21h8v-6c0-1.33 0-2.67.16-3.96L11.16 6.45C11 5.33 11 4.1 11 3z" />
  ]),
  MailOpen: icon('MailOpen', '0 0 24 24', [
    <polyline key="pl" points="22 12 16 12 14 15 10 15 8 12 2 12" />,
    <path key="p" d="M22 12H2" />
  ]),
  LayoutList: icon('LayoutList', '0 0 24 24', [
    <line key="l" x1="8" x2="14" y1="6" y2="6" />,
    <line key="l2" x1="9" x2="15" y1="12" y2="12" />,
    <line key="l3" x1="7" x2="13" y1="18" y2="18" />,
    <line key="l4" x1="16" x2="16" y1="6" y2="18" />
  ]),
  Maximize: icon('Maximize', '0 0 24 24', [
    <path key="p" d="M8 3H5a2 2 0 0 0-2 2v3M21 18V5a2 2 0 0 0-2-2H8M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />
  ]),
  Lock: icon('Lock', '0 0 24 24', [
    <rect key="r" width="10" height="12" x="7" y="7" rx="2" ry="2" />,
    <path key="p" d="M12 12V7" />
  ]),
  LogOut: icon('LogOut', '0 0 24 24', [
    <path key="p" d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />,
    <polyline key="pl" points="16 17 21 12 16 7" />,
    <line key="l" x1="21" x2="9" y1="12" y2="12" />
  ]),
  Globe: icon('Globe', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <line key="l" x1="2" x2="22" y1="12" y2="12" />,
    <path key="p" d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  ]),
  HelpCircle: icon('HelpCircle', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <path key="p" d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />,
    <line key="l" x1="12" x2="12" y1="17" y2="17" />
  ]),
  Sun: icon('Sun', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="5" />,
    <line key="l" x1="12" x2="12" y1="1" y2="3" />,
    <line key="l2" x1="12" x2="12" y1="21" y2="23" />,
    <line key="l3" x1="4.22" x2="5.64" y1="4.22" y2="5.64" />,
    <line key="l4" x1="18.36" x2="19.78" y1="18.36" y2="19.78" />,
    <line key="l5" x1="1" x2="3" y1="12" y2="12" />,
    <line key="l6" x1="21" x2="23" y1="12" y2="12" />,
    <line key="l7" x1="4.22" x2="5.64" y1="19.78" y2="18.36" />,
    <line key="l8" x1="18.36" x2="19.78" y1="5.64" y2="4.22" />
  ]),
  Moon: icon('Moon', '0 0 24 24', [
    <path key="p" d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
  ]),
  User: icon('User', '0 0 24 24', [
    <path key="p" d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />,
    <circle key="c" cx="12" cy="7" r="4" />
  ]),
  Search: icon('Search', '0 0 24 24', [
    <circle key="c" cx="11" cy="11" r="8" />,
    <line key="l" x1="21" x2="17.3" y1="21" y2="17.3" />
  ]),
  Menu: icon('Menu', '0 0 24 24', [
    <line key="l" x1="4" x2="20" y1="12" y2="12" />,
    <line key="l2" x1="4" x2="20" y1="6" y2="6" />,
    <line key="l3" x1="4" x2="20" y1="18" y2="18" />
  ]),
  ChevronLeft: icon('ChevronLeft', '0 0 24 24', [
    <polyline key="pl" points="15 18 9 12 15 6" />
  ]),
  ChevronRight: icon('ChevronRight', '0 0 24 24', [
    <polyline key="pl" points="9 18 15 12 9 6" />
  ]),
  X: icon('X', '0 0 24 24', [
    <line key="l" x1="18" x2="6" y1="6" y2="18" />,
    <line key="l2" x1="6" x2="18" y1="6" y2="18" />
  ]),
  ExternalLink: icon('ExternalLink', '0 0 24 24', [
    <path key="p" d="M21 13v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />,
    <polyline key="pl" points="16 7 21 7 21 12" />
  ]),
  PlayCircle: icon('PlayCircle', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <polygon key="pg" points="10 8 16 12 10 16" />
  ]),
  GraduationCap: icon('GraduationCap', '0 0 24 24', [
    <path key="p" d="M22 10v6M21 3l-2 3H7l-2-3" />,
    <path key="p2" d="M22 18l-6-4 2-6-4 2 6 4z" />
  ]),
  Briefcase: icon('Briefcase', '0 0 24 24', [
    <rect key="r" width="20" height="12" x="2" y="7" rx="2" ry="2" />,
    <path key="p" d="M4 7v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7" />
  ]),
  Target: icon('Target', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <circle key="c2" cx="12" cy="12" r="5" />,
    <circle key="c3" cx="12" cy="12" r="1" />
  ]),
  Compass: icon('Compass', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <polygon key="pg" points="16.24 7.76 14.05 14.05 7.76 16.24 9.94 9.94 16.24 7.76" />
  ]),
  Shield: icon('Shield', '0 0 24 24', [
    <path key="p" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  ]),
  BookOpen: icon('BookOpen', '0 0 24 24', [
    <path key="p" d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />,
    <path key="p2" d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h6z" />
  ]),
  Cpu: icon('Cpu', '0 0 24 24', [
    <rect key="r" width="16" height="16" x="4" y="4" rx="2" ry="2" />,
    <path key="p" d="M9.5 9.5h5l2 2-2 2h-5l-2-2 2-2z" />
  ]),
  ShieldCheck: icon('ShieldCheck', '0 0 24 24', [
    <path key="p" d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    <path key="p2" d="M9 12l2 2 4-4" />
  ]),
  ClipboardList: icon('ClipboardList', '0 0 24 24', [
    <rect key="r" width="8" height="4" x="8" y="2" rx="1" ry="1" />,
    <path key="p" d="M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2H8z" />,
    <line key="l" x1="8" x2="15" y1="8" y2="8" />,
    <line key="l2" x1="8" x2="13" y1="12" y2="12" />,
    <line key="l3" x1="8" x2="14" y1="16" y2="16" />
  ]),
  Clock: icon('Clock', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <polyline key="pl" points="12 6 12 12 16 14" />
  ]),
  Users: icon('Users', '0 0 24 24', [
    <path key="p" d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />,
    <circle key="c" cx="9" cy="7" r="4" />,
    <path key="p2" d="M23 21v-2a4 4 0 0 0-3-3.87" />,
    <path key="p3" d="M16 3.13a4 4 0 0 1 0 7.75" />
  ]),
  Award: icon('Award', '0 0 24 24', [
    <circle key="c" cx="12" cy="8" r="7" />,
    <polyline key="pl" points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
  ]),
  TrendingUp: icon('TrendingUp', '0 0 24 24', [
    <polyline key="pl" points="23 6 13.5 15.5 8.5 10.5 1 18" />
  ]),
  Share2: icon('Share2', '0 0 24 24', [
    <circle key="c" cx="18" cy="5" r="3" />,
    <circle key="c2" cx="6" cy="12" r="3" />,
    <circle key="c3" cx="18" cy="19" r="3" />,
    <line key="l" x1="8.59" x2="15.42" y1="17.38" y2="21.17" />,
    <line key="l2" x1="15.42" x2="8.59" y1="14.62" y2="18.81" />,
    <line key="l3" x1="8.59" x2="15.42" y1="14.62" y2="2.83" />,
    <line key="l4" x1="15.42" x2="8.59" y1="2.83" y2="6.62" />
  ]),
  Link: icon('Link', '0 0 24 24', [
    <path key="p" d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.73" />,
    <path key="p2" d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.72-1.73" />
  ]),
  Book: icon('Book', '0 0 24 24', [
    <path key="p" d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
  ]),
  Waves: icon('Waves', '0 0 24 24', [
    <path key="p" d="M2 12s4-4 10-4 10 4 10-4 4 4 10 4" />
  ]),
  Sparkles: icon('Sparkles', '0 0 24 24', [
    <path key="p" d="M12.05 2.2l-1.58 5.15L2 7.05l5.15 1.58L12 12l4.85-1.58L22 7.05l-4.47-5.15z" />,
    <path key="p2" d="M2 17l4.47 5.15L12 12l1.58-5.15L22 17l-5.15-1.58L12 12l-1.58 5.15z" />
  ]),
  RefreshCw: icon('RefreshCw', '0 0 24 24', [
    <path key="p" d="M1 4v4h4M12 2v4a8 8 0 0 1 8 8h4M23 20v-4h-4" />
  ]),
  TargetLocate: icon('TargetLocate', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <circle key="c2" cx="12" cy="12" r="5" />,
    <line key="l" x1="12" x2="12" y1="2" y2="22" />,
    <line key="l2" x1="2" x2="22" y1="12" y2="12" />
  ]),
  Pill: icon('Pill', '0 0 24 24', [
    <path key="p" d="M3 12a9 9 0 0 1 9-9h0a9 9 0 0 1 9 9h0a9 9 0 0 1-9 9h0a9 9 0 0 1-9-9z" />
  ]),
  Route: icon('Route', '0 0 24 24', [
    <circle key="c" cx="6" cy="19" r="3" />,
    <polyline key="pl" points="3 19 9.8 22.6" />,
    <polyline key="pl2" points="15 19 8.2 22.6" />
  ]),
  Newspaper: icon('Newspaper', '0 0 24 24', [
    <rect key="r" width="18" height="18" x="3" y="3" rx="2" ry="2" />,
    <line key="l" x1="6" x2="6" y1="6" y2="18" />,
    <line key="l2" x1="12" x2="12" y1="6" y2="18" />,
    <line key="l3" x1="18" x2="18" y1="6" y2="18" />
  ]),
  Bell: icon('Bell', '0 0 24 24', [
    <path key="p" d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />,
    <path key="p2" d="M13.73 21a2 2 0 0 1-3.46 0" />
  ]),
  BellDot: icon('BellDot', '0 0 24 24', [
    <path key="p" d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />,
    <circle key="c" cx="18" cy="6" r="1" />
  ]),
  GlobeLang: icon('GlobeLang', '0 0 24 24', [
    <circle key="c" cx="12" cy="12" r="10" />,
    <line key="l" x1="2" x2="22" y1="12" y2="12" />,
    <path key="p" d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  ]),
  QuestionMark: icon('QuestionMark', '0 0 24 24', [
    <path key="p" d="M6.69 13.52a6 6 0 0 1 5.69-5.69 6 6 0 0 1 6 5.69" />,
    <path key="p2" d="M12 14v2M12 16v.01" />
  ]),
}

export { SvgIcon }
export const LayoutDashboard = ICONS.LayoutDashboard
export const Mail = ICONS.Mail
export const Star = ICONS.Star
export const Settings = ICONS.Settings
export const FileText = ICONS.FileText
export const CheckCircle = ICONS.CheckCircle
export const Megaphone = ICONS.Megaphone
export const MailOpen = ICONS.MailOpen
export const LayoutList = ICONS.LayoutList
export const Maximize = ICONS.Maximize
export const Lock = ICONS.Lock
export const LogOut = ICONS.LogOut
export const Globe = ICONS.Globe
export const HelpCircle = ICONS.HelpCircle
export const Sun = ICONS.Sun
export const Moon = ICONS.Moon
export const User = ICONS.User
export const Search = ICONS.Search
export const Menu = ICONS.Menu
export const ChevronLeft = ICONS.ChevronLeft
export const ChevronRight = ICONS.ChevronRight
export const X = ICONS.X
export const ExternalLink = ICONS.ExternalLink
export const PlayCircle = ICONS.PlayCircle
export const GraduationCap = ICONS.GraduationCap
export const Briefcase = ICONS.Briefcase
export const Target = ICONS.Target
export const Compass = ICONS.Compass
export const Shield = ICONS.Shield
export const BookOpen = ICONS.BookOpen
export const Cpu = ICONS.Cpu
export const ShieldCheck = ICONS.ShieldCheck
export const ClipboardList = ICONS.ClipboardList
export const Clock = ICONS.Clock
export const Users = ICONS.Users
export const Award = ICONS.Award
export const TrendingUp = ICONS.TrendingUp
export const Share2 = ICONS.Share2
export const Link = ICONS.Link
export const Book = ICONS.Book
export const Waves = ICONS.Waves
export const Sparkles = ICONS.Sparkles
export const RefreshCw = ICONS.RefreshCw
export const TargetLocate = ICONS.TargetLocate
export const Pill = ICONS.Pill
export const Route = ICONS.Route
export const Newspaper = ICONS.Newspaper
export const Bell = ICONS.Bell
export const BellDot = ICONS.BellDot
export const GlobeLang = ICONS.GlobeLang
export const QuestionMark = ICONS.QuestionMark
export default SvgIcon
