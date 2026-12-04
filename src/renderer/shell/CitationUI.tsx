// "Citēt" (2.37.1): cite chat text and answer it, one answer per citation. Ported from OpenMausBot src/components/CitationUI.tsx (Apache-2.0):
// the Cite button under the selection (Tab focuses it, Ctrl+L opens the card), the card with the quote and a field for the user's answer to that quote
// (OpenMausBot's comment; Enter saves, Ctrl+Enter saves and sends), the pill in the message box (click: the quote, the answer, Labot atbildi, Uz avotu),
// and the pairs under a sent message. Plain CSS (styles.css .cite-*) in place of Tailwind; texts through tr().
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CITATION_MAX_COMMENT_LENGTH, CITATION_MAX_QUOTE_LENGTH, citationAttachment, withCitationComment, type CitationAttachment } from "../../shared/citations";
import { captureCitationSelection, citationTabShortcut, isCitationShortcut } from "../citations-dom";
import { Icon } from "../icons";
import { tr } from "../i18n";

type Point = { left: number; top: number };

/** Keeps a floating card inside the window. */
function place(element: HTMLElement, point: Point): void {
	const rect = element.getBoundingClientRect();
	element.style.left = `${Math.max(8, Math.min(point.left, window.innerWidth - rect.width - 8))}px`;
	element.style.top = `${Math.max(8, Math.min(point.top, window.innerHeight - rect.height - 8))}px`;
}

function CitationQuote({ quote, tall }: { quote: string; tall?: boolean }) {
	return (
		<>
			<div className="cite-pop-label">{tr("Citāts")}</div>
			<div className={`cite-pop-quote${tall ? " tall" : ""}`} data-citation-quote="">
				{quote}
			</div>
		</>
	);
}

/** The card: the quote and the user's answer to it. Opens at the selection, or over the message box when an answer in a pill is edited. */
function CitationEditor({ citation, point, composer, onSave, onSend, onCancel }: { citation: CitationAttachment; point?: Point; composer?: () => HTMLElement | null; onSave: (c: CitationAttachment) => void; onSend?: (c: CitationAttachment) => void; onCancel: () => void }) {
	const ref = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLTextAreaElement>(null);
	const [comment, setComment] = useState(citation.comment ?? "");
	const tooLong = comment.length > CITATION_MAX_COMMENT_LENGTH;
	useLayoutEffect(() => {
		const update = () => {
			const editor = ref.current;
			if (!editor) return;
			const rect = point ? null : composer?.()?.getBoundingClientRect();
			place(editor, point ?? { left: rect ? rect.left + (rect.width - editor.offsetWidth) / 2 : 8, top: rect ? rect.top - editor.offsetHeight - 8 : 8 });
		};
		update();
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, [point]);
	useEffect(() => inputRef.current?.focus(), []);
	return createPortal(
		<div
			ref={ref}
			role="dialog"
			aria-label={tr("Atbilde uz citātu")}
			className="cite-pop"
			style={point}
			onKeyDown={(e) => {
				e.stopPropagation();
				if (e.key === "Escape" && !e.nativeEvent.isComposing) {
					e.preventDefault();
					onCancel();
				}
			}}
		>
			<CitationQuote quote={citation.quote} />
			<textarea
				ref={inputRef}
				value={comment}
				rows={3}
				aria-label={tr("Tava atbilde uz šo citātu")}
				aria-invalid={tooLong || undefined}
				placeholder={tr("Tava atbilde uz šo citātu… (Enter saglabā, Ctrl+Enter sūta)")}
				onChange={(e) => setComment(e.target.value)}
				onKeyDown={(e) => {
					if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
					e.preventDefault();
					if (tooLong) return;
					const saved = withCitationComment(citation, comment);
					if (onSend && (e.ctrlKey || e.metaKey)) onSend(saved);
					else onSave(saved);
				}}
			/>
			{tooLong && <p className="cite-warn">{tr("Atbildē var būt līdz {count} rakstzīmēm.", { count: CITATION_MAX_COMMENT_LENGTH.toLocaleString("lv") })}</p>}
			<div className="cite-pop-actions">
				<button type="button" className="ghost" onClick={onCancel}>
					{tr("Atcelt")}
				</button>
				<button type="button" className="primary" disabled={tooLong} onClick={() => onSave(withCitationComment(citation, comment))}>
					{tr("Saglabāt")}
				</button>
			</div>
		</div>,
		document.body,
	);
}

/** The Citēt button under selected chat text, and the card it opens. `onAdd(citation, send)`: `send` when the card was closed with Ctrl+Enter. */
export function CitationSelectionToolbar({ viewport, threadId, composer, onAdd }: { viewport: HTMLElement | null; threadId: string | null; composer: () => HTMLElement | null; onAdd: (c: CitationAttachment, send: boolean) => void }) {
	const buttonRef = useRef<HTMLButtonElement>(null);
	const tabShortcut = useRef(citationTabShortcut()).current;
	const [captured, setCaptured] = useState<{ citation: CitationAttachment; point: Point } | null>(null);
	const [editing, setEditing] = useState(false);
	const focusComposer = () => requestAnimationFrame(() => composer()?.focus());

	useEffect(() => {
		if (!captured) tabShortcut.reset();
		const update = () => {
			if (editing) return;
			const selection = viewport ? captureCitationSelection(viewport, window.getSelection()) : null;
			if (!selection) return setCaptured(null);
			const messageId = selection.source.dataset.citationSource;
			const thread = selection.source.dataset.citationThread || threadId;
			if (!messageId || !thread) return setCaptured(null);
			const rects = selection.range.getClientRects();
			const rect = rects.item(rects.length - 1) ?? selection.range.getBoundingClientRect();
			setCaptured({
				citation:
					selection.selector.text.length <= CITATION_MAX_QUOTE_LENGTH
						? citationAttachment({ threadId: thread, messageId }, selection.selector)
						: { kind: "citation", version: 1, id: "selection-too-long", quote: selection.selector.text, source: { threadId: thread, messageId, ...selection.selector }, size: selection.selector.text.length },
				point: { left: rect.left, top: rect.bottom + 8 },
			});
		};
		const focusAction = (e: KeyboardEvent) => {
			if (!captured) return;
			if (editing) {
				// holding the shortcut repeats it after the card opens: those repeats do not reach the window
				if (e.repeat && isCitationShortcut(e)) e.preventDefault();
				return;
			}
			if (isCitationShortcut(e)) {
				if (captured.citation.quote.length > CITATION_MAX_QUOTE_LENGTH) return;
				e.preventDefault();
				e.stopPropagation();
				setEditing(true);
				return;
			}
			tabShortcut.handle(e, buttonRef.current);
		};
		const hide = () => !editing && setCaptured(null);
		document.addEventListener("selectionchange", update);
		viewport?.addEventListener("pointerup", update);
		viewport?.addEventListener("keyup", update);
		viewport?.addEventListener("scroll", hide, { passive: true });
		document.addEventListener("keydown", focusAction, true);
		return () => {
			document.removeEventListener("selectionchange", update);
			viewport?.removeEventListener("pointerup", update);
			viewport?.removeEventListener("keyup", update);
			viewport?.removeEventListener("scroll", hide);
			document.removeEventListener("keydown", focusAction, true);
		};
	}, [captured, editing, tabShortcut, viewport, threadId]);

	useLayoutEffect(() => {
		if (!captured || editing) return;
		const update = () => {
			if (buttonRef.current) place(buttonRef.current, captured.point);
		};
		update();
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, [captured, editing]);

	if (!captured) return null;
	if (editing) {
		const add = (c: CitationAttachment, send: boolean) => {
			onAdd(c, send);
			window.getSelection()?.removeAllRanges();
			setEditing(false);
			setCaptured(null);
			focusComposer();
		};
		return (
			<CitationEditor
				citation={captured.citation}
				point={captured.point}
				onCancel={() => {
					setEditing(false);
					setCaptured(null);
					focusComposer();
				}}
				onSave={(c) => add(c, false)}
				onSend={(c) => add(c, true)}
			/>
		);
	}
	const tooLong = captured.citation.quote.length > CITATION_MAX_QUOTE_LENGTH;
	return createPortal(
		<button
			ref={buttonRef}
			type="button"
			className="cite-btn"
			disabled={tooLong}
			aria-label={tooLong ? tr("Iezīmējums ir par garu citātam") : tr("Citēt un atbildēt uz iezīmēto")}
			aria-keyshortcuts={tooLong ? undefined : "Control+L"}
			title={tooLong ? undefined : `${tr("Citēt un atbildēt uz iezīmēto")} (Ctrl+L)`}
			style={captured.point}
			// pointerdown keeps the selection: the click would clear it first
			onPointerDown={(e) => e.preventDefault()}
			onClick={() => setEditing(true)}
			onKeyDown={(e) => {
				if (e.key === "Escape") {
					e.preventDefault();
					setCaptured(null);
				}
			}}
		>
			<Icon name="quote" size={13} /> {tooLong ? tr("Saīsini iezīmējumu") : tr("Citēt")}
			{!tooLong && <kbd>Ctrl+L</kbd>}
		</button>,
		document.body,
	);
}

/** One citation as a pill: the quote, and in the message box the answer after an arrow. A click opens the quote and answer in full,
 *  with Uz avotu (the cited words in the chat) and Labot atbildi (in the message box). */
export function CitationBadge({ citation, onChange, onRemove, onNavigate, composer, withAnswer = false }: { citation: CitationAttachment; onChange?: (c: CitationAttachment) => void; onRemove?: () => void; onNavigate?: () => Promise<boolean>; composer?: () => HTMLElement | null; withAnswer?: boolean }) {
	const triggerRef = useRef<HTMLButtonElement>(null);
	const detailsRef = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(false);
	const [editing, setEditing] = useState(false);
	const [unavailable, setUnavailable] = useState(false);
	const rect = triggerRef.current?.getBoundingClientRect();
	const point = { left: rect?.left ?? 8, top: (rect?.bottom ?? 8) + 6 };
	const restoreFocus = () => requestAnimationFrame(() => triggerRef.current?.focus());
	useEffect(() => {
		if (open) requestAnimationFrame(() => detailsRef.current?.querySelector<HTMLButtonElement>("button")?.focus());
	}, [open]);
	useEffect(() => {
		if (!open) return;
		// a click outside the card closes it
		const down = (e: PointerEvent) => {
			const t = e.target as Node;
			if (!detailsRef.current?.contains(t) && !triggerRef.current?.contains(t)) setOpen(false);
		};
		document.addEventListener("pointerdown", down);
		return () => document.removeEventListener("pointerdown", down);
	}, [open]);
	if (editing && onChange)
		return (
			<CitationEditor
				citation={citation}
				composer={composer}
				onCancel={() => {
					setEditing(false);
					restoreFocus();
				}}
				onSave={(next) => {
					onChange(next);
					setEditing(false);
					restoreFocus();
				}}
			/>
		);
	return (
		<span className="cite-badge">
			<button
				ref={triggerRef}
				type="button"
				className="cite-pill"
				onClick={() => {
					setUnavailable(false);
					setOpen((v) => !v);
				}}
				aria-expanded={open}
				aria-label={tr("Atvērt citātu: {quote}", { quote: citation.quote.slice(0, 80) })}
				title={citation.quote.slice(0, 400)}
			>
				<Icon name="quote" size={11} />
				<span className="q">{citation.quote.replace(/\s+/g, " ")}</span>
				{withAnswer && (citation.comment ? <span className="a">→ {citation.comment.replace(/\s+/g, " ")}</span> : <span className="a none">{tr("→ bez atbildes")}</span>)}
			</button>
			{onRemove && (
				<button type="button" className="cite-x" onClick={onRemove} aria-label={tr("Noņemt citātu")} title={tr("Noņemt citātu")}>
					<Icon name="x" size={11} />
				</button>
			)}
			{open &&
				createPortal(
					<div
						role="dialog"
						aria-label={tr("Citāts un atbilde")}
						className="cite-pop wide"
						style={point}
						ref={(el) => {
							detailsRef.current = el;
							if (el) place(el, point);
						}}
						onKeyDown={(e) => {
							if (e.key === "Escape") {
								e.preventDefault();
								setOpen(false);
								restoreFocus();
							}
						}}
					>
						<CitationQuote quote={citation.quote} tall />
						{citation.comment ? (
							<div className="cite-pop-answer">
								<span className="cite-pop-label">{tr("Atbilde")}</span>
								<div>{citation.comment}</div>
							</div>
						) : (
							<div className="cite-pop-label">{tr("Bez atbildes")}</div>
						)}
						{unavailable && <p className="cite-warn">{tr("Avots nav pieejams vai ir mainījies. Saglabātais citāts paliek.")}</p>}
						<div className="cite-pop-actions">
							{onNavigate && (
								<button type="button" onClick={() => void onNavigate().then((found) => (setUnavailable(!found), found && setOpen(false)))}>
									{tr("Uz avotu")}
								</button>
							)}
							{onChange && (
								<button
									type="button"
									onClick={() => {
										setOpen(false);
										setEditing(true);
									}}
								>
									{citation.comment ? tr("Labot atbildi") : tr("Pievienot atbildi")}
								</button>
							)}
							<button
								type="button"
								className="ghost"
								onClick={() => {
									setOpen(false);
									restoreFocus();
								}}
							>
								{tr("Aizvērt")}
							</button>
						</div>
					</div>,
					document.body,
				)}
		</span>
	);
}

/** Under a sent message: each citation with the user's answer to it, in the order they were cited. */
export function SentCitations({ citations, onNavigate }: { citations: CitationAttachment[]; onNavigate?: (c: CitationAttachment) => Promise<boolean> }) {
	if (!citations.length) return null;
	return (
		<div className="sent-cites">
			{citations.map((c) => (
				<div key={c.id} className="sent-cite">
					<CitationBadge citation={c} {...(onNavigate ? { onNavigate: () => onNavigate(c) } : {})} />
					{c.comment && <div className="sent-cite-answer">{c.comment}</div>}
				</div>
			))}
		</div>
	);
}

/** The composer's pairs: each citation and its answer, editable and removable. */
export function ComposerCitations({ citations, composer, onChange, onRemove }: { citations: CitationAttachment[]; composer: () => HTMLElement | null; onChange: (c: CitationAttachment) => void; onRemove: (id: string) => void }) {
	if (!citations.length) return null;
	return (
		<div className="cite-strip">
			{citations.map((c) => (
				<CitationBadge key={c.id} citation={c} withAnswer composer={composer} onChange={onChange} onRemove={() => onRemove(c.id)} />
			))}
		</div>
	);
}
