// The notice on the first start after an update: "Atjaunināts uz 2.47.0. Skatīt, kas jauns", once per version, with a button that opens
// Iestatījumi → Lietotne → Kas jauns. Mounted once in App.tsx. A version without notes is marked seen without a notice.
import { useEffect, useState } from "react";
import { call } from "../../bridge";
import { tr } from "../../i18n";
import { windows } from "../../windows";
import { notesFor } from "../../../shared/whats-new";
import { requestSettings } from "./settings-jump";
import { markSeen, seenVersion } from "./whats-new-seen";

export function WhatsNewNotice() {
	const [version, setVersion] = useState<string | null>(null);
	useEffect(() => {
		let live = true;
		call("app.info")
			.then((i) => {
				if (!live) return;
				if (seenVersion() === i.version) return;
				if (notesFor(i.version)) setVersion(i.version);
				else markSeen(i.version);
			})
			.catch(() => undefined); // no version, no notice: nothing to report to the user here
		return () => {
			live = false;
		};
	}, []);
	if (!version) return null;
	const close = () => (markSeen(version), setVersion(null));
	return (
		<div className="st-toasts wn-toasts" role="status" aria-live="polite">
			<div className="st-toast">
				<div>
					<b>{tr("Atjaunināts līdz versijai {v}", { v: version })}</b>
					<div className="dim small">{tr("Skaties, ko jaunā versija maina tavā darbā.")}</div>
				</div>
				<div className="row">
					<button
						className="small primary"
						onClick={() => {
							// not markSeen here: the page reads what was seen first (to badge this very version), then marks it itself
							setVersion(null);
							requestSettings({ page: "whatsNew", anchor: "whats-new" });
							windows.go("iestatijumi");
						}}
					>
						{tr("Kas jauns")}
					</button>
					<button className="small ghost" aria-label={tr("Aizvērt")} onClick={close}>
						×
					</button>
				</div>
			</div>
		</div>
	);
}
