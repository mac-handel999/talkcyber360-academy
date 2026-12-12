import { Button, Card, CardBody } from './ui'

export default function LoadError({ title = 'Could not load this page', message, onRetry }) {
  return (
    <Card className="load-error" role="alert">
      <CardBody>
        <p className="load-error__icon" aria-hidden="true">⚠</p>
        <h2>{title}</h2>
        <p className="load-error__message">
          {message || 'We could not load this content. Check your connection and try again.'}
        </p>
        {typeof onRetry === 'function' && (
          <Button type="button" variant="primary" size="md" onClick={onRetry}>
            Try again
          </Button>
        )}
      </CardBody>
    </Card>
  )
}
