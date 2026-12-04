import { Component, type ReactNode } from "react";
import { tr } from "../i18n";

/**
 * A window's body that fails to draw shows its error where it is, with a button to try again; the other windows go on. Without it
 * one panel's render error reached the App-level boundary in main.tsx, which replaces the whole window and reloads it, and a
 * reload loses the chat's live run. That boundary stays as the last resort.
 *
 * `resetKey`: when it changes (another window in this place) the error is let go without a click.
 */
export class PaneBoundary extends Component<{ children: ReactNode; label?: string; resetKey?: string }, { error: Error | null }> {
	state = { error: null as Error | null };
	static getDerivedStateFromError(error: Error) {
		return { error };
	}
	// the stack and the component path go to the app log through the console (main logs renderer errors)
	componentDidCatch(error: Error, info: { componentStack?: string | null }) {
		console.error(`render error in ${this.props.label ?? "window"}: ${error.stack ?? error.message}
${info.componentStack ?? ""}`);
	}
	componentDidUpdate(prev: { resetKey?: string }) {
		if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
	}
	render() {
		const { error } = this.state;
		if (!error) return this.props.children;
		return (
			<div className="pane-error" role="alert">
				<b>{tr("Logs “{name}” neizdevās attēlot.", { name: this.props.label ?? "—" })}</b>
				<span className="dim small">{tr("Pārējie logi turpina darboties.")}</span>
				<pre>{error.stack ?? error.message}</pre>
				<button onClick={() => this.setState({ error: null })}>{tr("Mēģināt vēlreiz")}</button>
			</div>
		);
	}
}
