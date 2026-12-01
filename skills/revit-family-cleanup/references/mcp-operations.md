# MCP execution, reloads, and diagnostic exports

## Keep requests small and identifiable

Use the `revit-api` skill for session selection and transaction semantics. Keep each call focused on one document/component; approximately 3,000 C# characters is a practical target rather than a transport limit. Do not hide a large batch behind a file or a helper.

Add a unique `marker` string to returned reports, especially after timeouts. A timed-out call may finish later. In a live session, a subsequent request received the earlier export's result instead of its own read-only result. Accept a response only when its marker and shape match the requested operation. Continue with narrowly scoped reads until routing/state is reconciled; do not repeat writes on the strength of a stale response. Revit journals and diagnostic output files can corroborate completed work without desktop control.

Persist small diagnostic reports before returning from lengthy checks when useful. This records successful committed operations even if the transport times out. Diagnostic JSON/CSV/IFC/image files are separate from saving project/family documents; obtain export authority as appropriate and never infer model-save authority from an export request.

## Failure handling without destructive dialogs

For uncertain profile/constraint pilots, use an `IFailuresPreprocessor` in explicit transactions. Inspect `GetFailureMessages()`, record descriptions/severity/affected IDs, and return `ProceedWithRollBack` on failures that invalidate the pilot. Use `SetClearAfterRollback(true)` for that transaction. Preserve unrelated warnings rather than suppressing them to manufacture a pass.

**A preprocessor can run with zero failure messages. Return `Continue` when the list is empty.** Always returning `ProceedWithRollBack` caused valid transactions to roll back with an empty error list in a live test. Read `Commit()`'s returned `TransactionStatus`, then verify the actual document state.

Use an existing supported callback implementation where available. If the method-body-only execution host requires an in-memory .NET adapter, a small `Reflection.Emit` implementation was verified in Revit 2026. A reusable failure adapter can expose a static `Func<FailuresAccessor, FailureProcessingResult>` field and forward `PreprocessFailures` to its `Invoke` method. Set or replace the delegate deliberately for each pilot and clear captured per-run state when finished. Do not send a large dynamic helper library to Revit.

If generating IL, preserve argument types: an `out bool` is written with `stind.i1`; an enum with an `Int32` backing type uses `stind.i4`. A successful type definition does not prove correct callback behavior. Verify actual callback results and the subsequent model state.

## Reloading existing nested families

Run `EditFamily` and `sourceFamilyDocument.LoadFamily(targetDocument, options)` outside the active-document wrapper transaction with `transactionMode: "none"`. Each ordinary edit to a non-active family document needs its own explicit `Transaction`.

Use `IFamilyLoadOptions` to accept a deliberate reload. Preserve target parameter values by setting the overwrite-parameter-values output to false, unless the requested repair needs replacements. For a shared-family callback, deliberately choose the edited family as the source when its geometry must replace the target version. Returning true only accepts the load; it does not by itself select shared-family source or parameter overwrite behavior.

An in-memory `Reflection.Emit` adapter implementing the two interface callbacks was verified where no suitable callback class was available. Reuse it within the process, derive interface parameter types through reflection, and apply the correct out-argument IL types above. Re-resolve the adapter and all documents after a Revit restart. Do not depend on obfuscated classes from unrelated installed add-ins.

Reload one edge of the dependency chain per call and verify the destination geometry/warnings before proceeding. Re-resolve IDs by document plus family/type identity after a reload; successful reloads can replace IDs. Compare all relevant type values against the original signature.

## Temporary IFC samples in an empty template

Discover the required level, wall/host type, family symbol, and 3D view type from the live document. Do not reuse IDs or host dimensions from a past project. Choose a suitable host for the tested type and a location clear of existing geometry. Do not alter a family's export classification just to make the sample succeed.

In a focused explicit transaction:

1. Activate the symbol, create an appropriate host and representative instance, then regenerate.
2. Create an isolated 3D view with the required detail level. Include the host and instance; account for required subcomponents and opening behavior.
3. Convert temporary isolate to permanent visibility when needed by the exporter. Record all options explicitly, including schema, view, tessellation, properties, and inclusion rules.
4. Export to a distinct diagnostic path, then roll back the transaction. After exceptions or timeouts, verify that no samples/views remain before continuing.

Use identical host geometry, type, placement, schema, options, and scope for the before/after pair. Count door/window/product classes appropriate to the task, hosts, openings, solids/representations, and materials. Inspect differing identities and representations rather than assuming matching counts establish equivalence. Benchmark alternate geometry branches separately.

## Native preview without Computer Use

`Document.ExportImage(ImageExportOptions)` can produce a diagnostic PNG through the API without capturing or taking control of the desktop. A verified pattern is a `TransactionGroup`: create a suitable temporary instance and isolated 3D view in an inner transaction, commit it, export a `SetOfViews` image outside that inner transaction, then roll back the group. Keep the entire group within one MCP call and guarantee rollback in error handling.

Set view detail/display style and section/crop extents to reveal the changed geometry. `ImageExportOptions` can set PNG file type, pixel size, fit direction, `FitToPage`, and explicit view IDs. Discover the actual exported filename, inspect it with a local image tool, and verify that the temporary model/view content was removed. Label this as a native Revit preview, not an independently rendered IFC check.
