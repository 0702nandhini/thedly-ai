import { RotateCcw, TriangleAlert } from 'lucide-react';
import { Component } from 'react';
import { Button, Empty, Page } from './ui';

/**
 * If a page crashes, or its files were replaced by a newer release, show a way out instead of a
 * blank screen. Changing `resetKey` (the current path) clears the error.
 */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidUpdate(previous) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Page>
        <Empty icon={TriangleAlert} title="This page didn’t load" action={<Button onClick={() => window.location.reload()}><RotateCcw className="size-4" /> Reload</Button>}>
          Something went wrong on our side. Reloading usually fixes it.
        </Empty>
      </Page>
    );
  }
}
