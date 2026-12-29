import { Component, type ReactNode } from "react";
import { useI18n } from "./context";
import { Button, EmptyState } from "./ui";

function Fallback() {
  const { t } = useI18n();
  // Reloading also fetches the new files after a deploy replaced the old ones.
  return <EmptyState message={t("common.error")} action={<Button onClick={() => location.reload()}>{t("common.retry")}</Button>} />;
}

/** A crash or a missing page file shows a retry button instead of a blank screen. */
export class ErrorBoundary extends Component<{ resetKey: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  // Moving to another page clears the error without rebuilding healthy pages.
  componentDidUpdate(previous: { resetKey: string }) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }
  render() { return this.state.failed ? <Fallback /> : this.props.children; }
}
