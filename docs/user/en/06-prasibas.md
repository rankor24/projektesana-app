# Requirements

## What it is for

One list of everything the project has to meet: law by project profile, PU, BIP, TN, the building permit and the office standard. The checks' findings and the expert review's remarks are here too. The page has three tabs: Requirements, Findings, Expert review.

## What you do here

**Requirements**
1. Press *Update from the profile and documents* to rebuild the list. Confirm the profile in the Projects panel first.
2. Narrow the list with the filters (source, stage, section, status) or search the text.
3. Click a row to see its citation: a law point with a link to likumi.lv and the version date, or a document page that opens in the preview.
4. For proposals press *Confirm* or *Reject*. A rejected one can be put back with *Update*.

**Findings**
1. *Run all checks*, then look at the open, accepted and resolved findings.
2. A finding that may stay is accepted with *Accept with justification* (the justification is required). If the agent has offered one, press *Accept this justification*. An accepted finding can be reopened with *Reopen*.
3. *→ agent* adds the finding to Focus; *open* shows the place in the document.
4. *BCF export* saves the open and accepted findings as BCF 2.1 (Solibri, Navisworks, BimCraft); the folder opens by itself. *BCF import* reads the topics of a .bcf or .bcfzip file as findings, sorted by discipline.

**Expert review**
1. Pick the document that is the expert review and press *Read the review*. In Sources the document gets the role "Ekspertīzes atzinums".
2. The remarks are grouped by part, critical ones first. For each press *Done* or *Not relevant* (with a reason); you can correct the part and the responsible person.
3. The *list* button of a part gives a fix list that you can *Copy*.

## What the agent does here

- Tools: list_requirements, add_requirement (a proposal only, with a verified citation), list_findings, run_check, propose_justification; for the review expert_import, expert_add, expert_remarks, expert_fix_list.
- Skills: /checks-run (checks, findings, pins at the places) and /expert-start (answers to the review).
- The agent can neither accept a finding nor close a remark: only you do that.

## Good to know

- A finding with severity "error" stops a delivery; "info" does not.
- The check itself is never changed: if a situation is acceptable, you accept it with a justification, and the decision stays on the finding with your name, date and reason.
- If the code finds no remark in a review (an unfamiliar layout), ask the agent to read it and add the remarks. Open expert remarks are also findings, so they go into the BCF export.
- Nothing here changes a model or a document.
