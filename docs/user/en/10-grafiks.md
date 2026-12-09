# Schedule

## What it is for

The project's dates and your tasks on one time axis: BIM stages, planned and sent deliverables, TN and approval deadlines, tasks and routines. Apart from tasks and stage dates, everything is read from the project's own data, so it cannot disagree with Deliverables.

## What you do here

Tabs: Schedule, Month, Week, Tasks, Routines (the agent's recurring jobs) and Asana (tasks given to the bot and your own). A switch at the top: your project or *All projects*.

**Schedule (the Gantt chart)**
1. Six BIM stages as bars; the stage the project is in is outlined ("now"), a stage outside the contract is dim. Deliverables on a bar: ◇ planned, ◆ sent, red is overdue. TN and approvals are thin bars (a click opens Deliverables); the red line is today.
2. Drag empty space or press the middle mouse button to pan. Ctrl + wheel (or the wheel over the date ruler) zooms at the pointer. The plain wheel scrolls the rows, or pans sideways when there is nothing to scroll; Shift + wheel pans sideways.
3. Buttons: *Whole project*, *Year*, *Quarter*, *Month*, *Week*, zoom in and out, *Today*. The page remembers the scale you chose.
4. A click on empty space in a task row adds a task on that day; a click on a bar opens it for editing (Name, Date, Until (if it lasts), Priority, Assignee, State, Notes, Checklist). Drag a bar to move it, or drag its edge to change the start or end; the dates show beside the pointer.
5. Click a stage bar without dates to enter its Start and End; *Remove the dates* returns the bar to the deliverables. The "finished" tick also shows finished tasks.

**Month and Week**: ‹ › flip the period, a click on a day creates a task, a click on a deliverable or deadline opens its page.

**Tasks**: add with a date, tick the finished ones. Tasks the agent proposes wait for *Accept* or *Reject*.

## What the agent does here

- Tools: list_tasks, create_task (proposes only), update_task, get_schedule, set_stage_dates, plan_delivery, routine_list, routine_create, routine_change.
- Skills: /schedule-start (stage bars from the contract, PU and procurement dates) and /deliveries-plan.
- The agent can neither accept nor finish a task: you do.

## Good to know

- Tasks without a date are not on the axis; you find them in the Tasks tab.
- Routines run only while the app is open; a missed routine runs once at start.
- Delivery dates come from the BIP schedule or from you; the app does not read the contracts folder.
- The tools set_stage_dates and plan_delivery belong only to agents of certain roles.
