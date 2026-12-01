// The skills the app carries (2026-12-01, the user's ruling: "better to have own copies in repo"). Their committed copies live in
// skills/<name>/ at the repository root; scripts/pull-skills.mjs refreshes them from ~/.claude/skills, scripts/sync-skills.mjs packs
// them into resources/skills at build time. Which agent gets which skill: src/shared/fleet-defaults.ts.
// revit-modeling, revit-drafting and revit-dimensioning were written on the work PC (C:\Users\B30.PROJECT\.claude\skills) and are not
// on this PC yet: they stay listed and are reported missing until their folders are copied in.
export const SKILLS = [
	"revit-modeling", "revit-drafting", "revit-dimensioning", "revit-api",
	"revit-room-dimension-chains", "revit-demolition-plan", "revit-grids", "revit-inventory-plan", "revit-create-windows", "revit-facade-detail",
	"revit-family-cleanup", "revit-door-height-point-cloud", "revit-ifc-export-classes", "revit-shared-coordinates-z", "ifc-property-set-txt",
	"foto-fiksacija-plan", "bis-project-upload", "bim-aec-documentation-writer",
];

/** A file that never belongs in a skill copy. */
export const skip = (p) => p.includes("__pycache__");
