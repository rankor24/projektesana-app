// What the document views get from the main process for files a browser cannot draw by itself: a workbook (xlsx, and xls
// through Excel) as cells with Excel's formatting, and an Outlook message (.msg) as its header, body and attachments.

/** One cell as Excel shows it: the formatted text (number formats applied), its style, and whether it is a number. */
export interface WbCell {
	/** the text Excel shows (12 345,60 · 03.12.2026 · 15%) */
	t: string;
	/** index into WorkbookView.styles */
	s: number;
	/** a number, a date or a boolean: right-aligned unless the style says otherwise */
	n?: 1;
}

export interface WbRow {
	/** row number in the sheet (1-based); hidden rows are left out */
	r: number;
	/** height in pixels */
	h: number;
	/** by column position in `cols` (null = empty) */
	cells: (WbCell | null)[];
}

export interface WbSheet {
	name: string;
	hidden: boolean;
	/** column numbers (1-based) shown, in order; hidden columns are left out */
	colNos: number[];
	/** width in pixels of each shown column */
	cols: number[];
	rows: WbRow[];
	/** merged areas by position in `rows` / `cols`: top-left and size */
	merges: { r: number; c: number; rs: number; cs: number }[];
	/** frozen rows / columns (Excel's Freeze Panes), counted in shown rows / columns */
	frozen: { rows: number; cols: number };
	gridlines: boolean;
	/** the sheet had more than the view carries */
	cut?: { rows: number; cols: number };
}

export interface WorkbookView {
	sheets: WbSheet[];
	/** CSS per cell style (cellXfs index): font, fill, borders, alignment */
	styles: string[];
	/** the index of the sheet Excel opens on */
	active: number;
	/** converted from .xls by Excel */
	converted?: boolean;
}

export interface MailPerson {
	name: string;
	email?: string;
}

export interface MailView {
	subject: string;
	from: MailPerson | null;
	to: MailPerson[];
	cc: MailPerson[];
	/** ISO time it was sent (or received / created when the message has no send time) */
	date?: string;
	/** the body as HTML (the message's own HTML, or the HTML Outlook keeps inside its RTF body); inline pictures are data: URLs */
	html?: string;
	/** the body as plain text when the message has no HTML */
	text?: string;
	attachments: { name: string; size: number; inline: boolean }[];
}
