// "@" tags drawn in a sent message and behind the message box (OpenMausBot (Apache-2.0) src/components/MentionText.tsx and MentionTextarea.tsx).
import { Fragment, useLayoutEffect, useRef, type RefObject } from "react";
import type { AgentSpec } from "../../shared/agent-types";
import type { Department } from "../../shared/departments";
import type { MentionRange } from "../../shared/mention";
import { agentCode, agentColor } from "./agent-mark";
import { agentName } from "./useThreads";

/** An "@" tag of an agent in a message, drawn as the conversation list marks the agent (2.45.0): "@AR" in its department's colour, the full name as the
 *  tooltip, so an agent is never read as a sadaļa ("AR" in plain text stays the marka). */
export function AgentTag({ id, specs, departments }: { id: string; specs: readonly AgentSpec[]; departments: readonly Department[] }) {
	const name = agentName(id, specs);
	return (
		<span className="agent-tag" style={{ color: agentColor(id, specs, departments) }} title={name}>
			@{agentCode(id, name)}
		</span>
	);
}

/** The text with each tag in its own span. `team`: a sent message, where an agent's tag is drawn as its coloured code; without it (the mirror behind the
 *  message box, which must keep every character where the box has it) the tag keeps its letters. */
export function MentionText({ text, ranges, team }: { text: string; ranges: readonly MentionRange[]; team?: { specs: readonly AgentSpec[]; departments: readonly Department[] } }) {
	let end = 0;
	const parts = ranges.map((r) => {
		const before = text.slice(end, r.start);
		end = r.end;
		return (
			<Fragment key={r.start}>
				{before}
				{team && r.kind === "agent" ? <AgentTag id={r.id} specs={team.specs} departments={team.departments} /> : <span className="mention-tag">{text.slice(r.start, r.end)}</span>}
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
