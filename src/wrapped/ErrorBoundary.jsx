import { Component } from 'react'
import PropTypes from 'prop-types'

// If a slide hits data it can't render, show a way out instead of a blank page.
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[wrapped] render error', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="wr-loading" role="alert">
        <p className="wr-loading-label">Something in your data tripped us up.</p>
        <p className="wr-lede">{String(this.state.error.message || this.state.error)}</p>
        <button
          type="button"
          className="wr-btn is-primary"
          onClick={() => {
            this.setState({ error: null })
            this.props.onReset()
          }}
        >
          Go back
        </button>
      </div>
    )
  }
}

ErrorBoundary.propTypes = { children: PropTypes.node, onReset: PropTypes.func.isRequired }
