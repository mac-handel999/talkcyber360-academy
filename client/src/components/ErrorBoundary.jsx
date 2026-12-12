import { Component } from 'react'
import LoadError from './LoadError'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error) {
    console.error('Page render failed.', error)
  }

  handleRetry = () => {
    this.setState({ hasError: false })
    if (typeof this.props.onRetry === 'function') this.props.onRetry()
  }

  render() {
    if (this.state.hasError) {
      return (
        <LoadError
          title="Something went wrong"
          message="This page could not be displayed. Your progress is saved — try loading it again."
          onRetry={this.handleRetry}
        />
      )
    }
    return this.props.children
  }
}
