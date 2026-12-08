// "@" tags drawn in a sent message and behind the message box (OpenMausBot (Apache-2.0) src/components/MentionText.tsx and MentionTextarea.tsx).
import { Fragment, useLayoutEffect, useRef, type RefObject } from "react";
import type { MentionRange } from "../../shared/mention";

/** The text with each tag in its own span. */
export function MentionText({ text, ranges }: { text: string; ranges: readonly MentionRange[] }) {
	let end = 0;
	const parts = ranges.map((r) => {
		const before = text.slice(end, r.start);
		end = r.end;
		return (
			<Fragment key={r.start}>
				{before}
				<span className="mention-tag">{text.slice(r.start, r.end)}</span>
			</Fragment>
		);
	});
	return (
		<>
			{parts}
			{text.slice(end)}
		</>
	);
}

/** A copy of the message box's text behind it, invisible but for the tint under each tag. Same font and padding (styles.css); width and scroll are taken from the box. */
export function MentionMirror({ text, ranges, inputRef }: { text: string; ranges: readonly MentionRange[]; inputRef: RefObject<HTMLTextAreaElement | null> }) {
	const mirror = useRef<HTMLDivElement>(null);
	const shown = ranges.length > 0;
	useLayoutEffect(() => {
		const box = inputRef.current;
		if (!box || !shown) return;
		const follow = () => {
			const m = mirror.current;
			if (!m) return;
			// the box's own width, without its scrollbar: the lines must break where the box breaks them
			m.style.width = `${box.clientWidth}px`;
			m.scrollTop = box.scrollTop;
		};
		follow();
		box.addEventListener("scroll", follow);
		const resized = new ResizeObserver(follow);
		resized.observe(box);
		return () => {
			box.removeEventListener("scroll", follow);
			resized.disconnect();
		};
	}, [text, shown, inputRef]);
	if (!shown) return null;
	return (
		<div ref={mirror} className="mention-mirror" aria-hidden="true">
			<MentionText text={text} ranges={ranges} />
			{"\n"}
		</div>
	);
}
