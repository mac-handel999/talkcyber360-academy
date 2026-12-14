import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiFetch } from '../lib/api'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Button,
  Badge,
  EmptyState,
  Skeleton,
  Tag,
  ToastContainer,
  useToast,
} from '../components/ui'
import { getPricing, getCoursePlans, formatPrice, isFreeCourse } from '../config/pricing'
import LoadError from '../components/LoadError'

const LEVELS = ['Beginner', 'Intermediate', 'Advanced']

export default function CourseCatalogue() {
  const { push: pushToast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [courses, setCourses] = useState([])
  const [modules, setModules] = useState([])
  const [enrollments, setEnrollments] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')

  // Filters
  const [filterType, setFilterType] = useState('all') // all | free | paid
  const [filterLevel, setFilterLevel] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all') // all | in_progress | completed
  const [search, setSearch] = useState(searchParams.get('search') || '')
  const [sort, setSort] = useState('newest') // newest | price | level

  const loadCatalogue = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const [courseList, moduleList, enrollmentList] = await Promise.all([
        apiFetch('/courses'),
        apiFetch('/courses/modules'),
        apiFetch('/enrollments/mine').catch(() => []),
      ])
      setCourses(courseList)
      setModules(moduleList)
      setEnrollments(enrollmentList || [])
      setLoadError('')
    } catch (err) {
      setError(err.message || 'Unable to load course catalogue.')
      setLoadError(err.message || 'Unable to load course catalogue.')
      pushToast('error', 'Could not load courses')
    } finally {
      setLoading(false)
    }
  }, [pushToast])

  useEffect(() => {
    const id = setTimeout(() => void loadCatalogue(), 0)
    return () => clearTimeout(id)
  }, [loadCatalogue])

  // Sync local search state when URL search params change externally (e.g. from header search)
  useEffect(() => {
    const urlSearch = searchParams.get('search') || ''
    if (urlSearch !== search) {
      const id = setTimeout(() => setSearch(urlSearch), 0)
      return () => clearTimeout(id)
    }
  }, [searchParams, search])

  // Module count per course
  const moduleCountByCourse = useMemo(() => {
    const map = new Map()
    modules.forEach((m) => {
      map.set(m.course_id, (map.get(m.course_id) || 0) + 1)
    })
    return map
  }, [modules])

  // Enrollment status per course
  const enrollmentByCourse = useMemo(() => {
    const map = new Map()
    enrollments.forEach((e) => {
      map.set(e.course_id, e)
    })
    return map
  }, [enrollments])

  const filteredCourses = useMemo(() => {
    let list = courses.filter((course) => {
      const pricing = getPricing(course.course_code)
      const isFree = Boolean(pricing.free)
      const enrollment = enrollmentByCourse.get(course.id)

      // Type filter
      if (filterType === 'free' && !isFree) return false
      if (filterType === 'paid' && isFree) return false

      // Level filter
      if (filterLevel !== 'all' && course.level !== filterLevel) return false

      // Status filter (based on enrollment + lesson progress)
      if (filterStatus === 'in_progress') {
        if (!enrollment || enrollment.status !== 'active') return false
      }
      if (filterStatus === 'completed') {
        if (!enrollment || enrollment.status !== 'active') return false
      }

      // Search
      const q = search.toLowerCase()
      if (q &&
        !course.course_code.toLowerCase().includes(q) &&
        !course.course_name.toLowerCase().includes(q) &&
        !course.level.toLowerCase().includes(q)
      ) {
        return false
      }

      return true
    })

    list.sort((a, b) => {
      // Free courses first by default
      const aFree = isFreeCourse(a.course_code)
      const bFree = isFreeCourse(b.course_code)
      if (aFree !== bFree) return aFree ? -1 : 1

      if (sort === 'newest') {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0)
      }
      if (sort === 'price') {
        const pa = getPricing(a.course_code)
        const pb = getPricing(b.course_code)
        const minA = pa.free ? 0 : Math.min(...pa.plans.map((p) => p.price))
        const minB = pb.free ? 0 : Math.min(...pb.plans.map((p) => p.price))
        return minA - minB
      }
      if (sort === 'level') {
        const order = { Beginner: 0, Intermediate: 1, Advanced: 2 }
        return (order[a.level] || 0) - (order[b.level] || 0)
      }
      return 0
    })

    return list
  }, [courses, filterType, filterLevel, filterStatus, search, sort, enrollmentByCourse])

  const activeEnrollmentCount = useMemo(() =>
    enrollments.filter((e) => e.status === 'active').length, [enrollments])

  if (loading) {
    return (
      <div className="catalogue-loading" style={{ display: 'grid', placeItems: 'center', height: '60vh', gap: 16 }}>
        <Skeleton circle avatar />
        <p style={{ color: 'var(--text-secondary)' }}>Loading course catalogue…</p>
      </div>
    )
  }

  if (loadError) {
    return (
      <LoadError
        title="Could not load the course catalogue"
        message={loadError}
        onRetry={() => { void loadCatalogue() }}
      />
    )
  }

  return (
    <div className="catalogue-page">
      <ToastContainer />
      {error && <div className="notice error" role="alert">{error}</div>}

      <section className="catalogue-header">
        <div>
          <h1>Course Catalogue</h1>
          <p>Browse available courses and start learning.</p>
        </div>
        <div className="catalogue-meta">
          <span className="catalogue-count">{courses.length} courses</span>
          {activeEnrollmentCount > 0 && (
            <span className="catalogue-active">{activeEnrollmentCount} active enrollment{activeEnrollmentCount !== 1 ? 's' : ''}</span>
          )}
        </div>
      </section>

      <section className="catalogue-controls">
        <div className="filter-group">
          <span className="filter-label">Type</span>
          <div className="filter-pills">
            {['all', 'free', 'paid'].map((value) => (
              <Button
                key={value}
                type="button"
                variant={filterType === value ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setFilterType(value)}
              >
                {value === 'all' ? 'All' : value === 'free' ? 'Free' : 'Paid'}
              </Button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-label">Level</span>
          <div className="filter-pills">
            {['all', ...LEVELS].map((value) => (
              <Button
                key={value}
                type="button"
                variant={filterLevel === value ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setFilterLevel(value)}
              >
                {value === 'all' ? 'All' : value}
              </Button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-label">Status</span>
          <div className="filter-pills">
            {['all', 'in_progress', 'completed'].map((value) => (
              <Button
                key={value}
                type="button"
                variant={filterStatus === value ? 'primary' : 'ghost'}
                size="sm"
                onClick={() => setFilterStatus(value)}
              >
                {value === 'all' ? 'All' : value === 'in_progress' ? 'In progress' : 'Completed'}
              </Button>
            ))}
          </div>
        </div>
        <div className="search-sort">
          <div className="search-field">
            <input
              type="search"
              placeholder="Search courses…"
              value={search}
              onChange={(e) => {
                const val = e.target.value
                setSearch(val)
                setSearchParams((prev) => {
                  const next = new URLSearchParams(prev)
                  if (val) next.set('search', val)
                  else next.delete('search')
                  return next
                })
              }}
              className="search-input"
            />
          </div>
          <div className="sort-field">
            <label className="sort-label">Sort by</label>
            <select value={sort} onChange={(e) => setSort(e.target.value)} className="select-input">
              <option value="newest">Newest</option>
              <option value="price">Price</option>
              <option value="level">Level</option>
            </select>
          </div>
        </div>
      </section>

      <section className="course-grid">
        {filteredCourses.length === 0 ? (
          <EmptyState icon="◈" title="No courses match" description="Try adjusting your filters or search." />
        ) : (
          filteredCourses.map((course) => (
            <CourseCard key={course.id} course={course} moduleCount={moduleCountByCourse.get(course.id) || 0} enrollment={enrollmentByCourse.get(course.id) || null} />
          ))
        )}
      </section>
    </div>
  )
}

function CourseCard({ course, moduleCount, enrollment }) {
  const navigate = useNavigate()
  const pricing = getPricing(course.course_code)
  const isFree = Boolean(pricing.free)
  const plans = getCoursePlans(course.course_code)
  const active = enrollment && enrollment.status === 'active'
  const pending = enrollment && enrollment.status === 'pending_payment'
  const expired = enrollment && enrollment.status === 'expired'

  const daysLeft = enrollment?.expires_at
    ? Math.max(0, Math.ceil((new Date(enrollment.expires_at) - new Date()) / (1000 * 60 * 60 * 24)))
    : null

  const examBadge = plans.length === 1 && plans[0].includesExam
    ? <Badge variant="info" size="sm">Includes {plans[0].includesExam}</Badge>
    : null

  let priceElement
  if (isFree) {
    priceElement = <Tag className="price-tag free">Free</Tag>
  } else if (pending) {
    priceElement = <Tag className="price-tag pending">Payment pending</Tag>
  } else if (expired) {
    priceElement = <Tag className="price-tag expired">Expired</Tag>
  } else if (plans.length === 1) {
    priceElement = (
      <div className="price-single-wrapper">
        <Tag className="price-tag single">
          {formatPrice(plans[0].price)} · {plans[0].months} months
        </Tag>
        {examBadge}
      </div>
    )
  } else {
    priceElement = (
      <div className="price-choice-wrapper">
        <Tag className="price-tag from">From {formatPrice(Math.min(...plans.map((p) => p.price)))}</Tag>
        <Tag className="price-chip">3 or 6 months</Tag>
      </div>
    )
  }

  return (
    <article className="course-card">
      <div className="course-card__body">
        <div className="course-card__header">
          <div className="course-badge">{course.level || 'Beginner'}</div>
          {isFree && <Badge variant="success">FREE</Badge>}
        </div>
        <div className="course-card__cover">
          {course.thumbnail_url ? (
            <img src={course.thumbnail_url} alt={`${course.course_name} cover`} className="course-cover-img" />
          ) : (
            <div className="course-cover-placeholder">◈</div>
          )}
        </div>
        <div className="course-card__content">
          <div className="course-card__code">{course.course_code}</div>
          <h3 className="course-card__title">{course.course_name}</h3>
          <p className="course-card__desc">{course.description || 'No description available.'}</p>
          <div className="course-card__meta">
            <span>{moduleCount} module{moduleCount !== 1 ? 's' : ''}</span>
            <span>{course.estimated_hours || 4} guided hours</span>
          </div>
          <div className="course-card__price">
            {priceElement}
          </div>
        </div>
        <div className="course-card__actions">
          {isFree ? (
            <Button variant="primary" size="sm" fullWidth onClick={() => navigate(`/courses/${course.id}`)}>
              Start learning, free
            </Button>
          ) : active ? (
            <Button variant="primary" size="sm" fullWidth onClick={() => navigate(`/courses/${course.id}`)}>
              {daysLeft !== null && daysLeft <= 14 ? 'Renew / Extend' : 'Continue'}
            </Button>
          ) : pending ? (
            <Button variant="ghost" size="sm" fullWidth disabled>
              Awaiting payment
            </Button>
          ) : expired ? (
            <Button variant="primary" size="sm" fullWidth onClick={() => navigate(`/courses/${course.id}`)}>
              Renew / Extend
            </Button>
          ) : (
            <Button variant="primary" size="sm" fullWidth onClick={() => navigate(`/courses/${course.id}`)}>
              Choose plan
            </Button>
          )}
        </div>
      </div>
    </article>
  )
}
