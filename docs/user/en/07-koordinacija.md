# Coordination

## What it is for

Checks that the IFC models of all project parts agree on shared coordinates: the cube on the base point, the project, site and building names, the IFC schema, storey names and heights. The models are read from the folders under 1.2_Projekta dalas (the first read can take a while).

## What you do here

1. In the top strip, next to "Models in the 3D view", tick the models to show together in one 3D scene. Nothing opens by itself: a model can be hundreds of megabytes.
2. Press *Matrix*. Rows are models; columns are Novietne, Hierarhija, Stāvi and Still to decide. A cell shows a tick or a number of fixes; a dash means there is nothing to measure (no IFC).
3. Click a cell: the *Cell fixes* window lists the lines "now → what it should be", and the scene shows only that model. Clicking a model name only isolates the model. *→ agent* hands the cell's fixes to the agent.
4. Press *Reference*. If there is no reference yet, enter the BIP values (base point X, Y, Z in mm, IFC schema) if you know them, and press *Create reference from the models*.
5. In the reference you can edit the base point, tolerance, cube names, IFC hierarchy, file prefix and storey schemes (one storey per line: name | height mm). Press *Save reference*. *Rebuild from the models* overwrites your edits.
6. Also there: *Revit instructions* gives the shared-coordinates steps with this project's values and saves them in Memory; *HTML report* saves an overview; with a deliverable draft, pick it at "to a deliverable…" and press *Put in*.
7. The tick "with the open Revit document's levels" also measures the open Revit model, but its storeys only.

## What the agent does here

- The tool coordinates_guide gives the project's shared-coordinates guide; the skill revit-shared-coordinates-z goes with it.
- The agent reads the coordination findings with list_findings and refreshes them with run_check; saving or rebuilding the reference needs your confirmation. It does not fix models.

## Good to know

- Nothing here is written into a model: you make the fixes in Revit yourself.
- The page builds the reference from what the models agree on. A BIP value you enter outranks that, unless all models with a cube agree on something else; the app does not read BIP tables yet.
- The remarks are also findings in the Findings tab (Requirements), and a deliverable's checklist has a row for shared coordinates that shows when the model has some.
