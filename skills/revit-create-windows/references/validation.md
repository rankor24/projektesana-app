# Constraint validation and recovery

## Transactions and target identity

The MCP wrapper owns a transaction on the active document. For a target family already modifiable under that wrapper, use a `SubTransaction`. For a different open family that is not modifiable, open and commit your own `Transaction` on that family. Resolve the family by verified identity, including its path when titles are ambiguous, on every call.

Check `Commit()`'s returned `TransactionStatus`. A string returned by the code saying "committed" is insufficient: a wrapper failure, modal dialog, or rollback can leave another state. Confirm parameter values, created/removed elements, and bounds in a new read-only call.

Keep geometry trials separate from flex trials. A rolled-back trial can prove the intended shape without proving transaction commit compatibility. Conversely, a successful commit alone does not prove resize behavior.

## Flex the relevant controls

- Record the current family type and original values before a trial.
- Change enough to exercise the new constraints: width, overall height, subdivision height, and strip drop when applicable. Use valid sizes for the family.
- Commit the trial, inspect geometry, and restore the original state. For an inactive family outside the wrapper transaction, a `TransactionGroup` around the trial transaction can roll back the successful trial. Do not start that group while the target document is already modifiable under the MCP wrapper.
- For an active family, use a reversible `SubTransaction` geometry trial, and perform committed flex/restore calls only when needed to establish constraint validity. Return the original values so recovery does not depend on an in-memory variable in a later call.
- Confirm restoration in a fresh call, including the current type if it was switched.

Useful geometric checks: overall frame width and head elevation match the changed dimensions; lower sash height follows its formula; upper glass clear height equals upper height minus profile insets; the bar remains on the exterior and follows its drop parameter; the opening remains full height.

## Roll back errors instead of opening a modal dialog

When you own the trial `Transaction`, a failure preprocessor can collect errors and return `ProceedWithRollBack`. Do not suppress constraint errors, delete their elements, or force commit to make a test pass.

The preprocessor can be called with **zero** failures. Return `Continue` in that case; returning `ProceedWithRollBack` unconditionally produces a false failed test. Warnings should be recorded and evaluated, not silently counted as constraint errors.

The following factory was exercised in this session. It provides an `IFailuresPreprocessor` from a local delegate when MCP compiles snippets inside a method body and a helper class cannot be declared there. Prefer an available, inspected equivalent preprocessor if the add-in already provides one. Do not assume an add-in helper with unknown flags preserves the same behavior.

```csharp
IFailuresPreprocessor MakeRollbackProbe(List<string> failures)
{
    var callback = new Func<FailuresAccessor, FailureProcessingResult>(accessor => {
        var messages = accessor.GetFailureMessages();
        foreach (var failure in messages)
            failures.Add(failure.GetSeverity() + ": "
                + failure.GetDescriptionText() + " IDs="
                + string.Join(",", failure.GetFailingElementIds().Select(id => id.Value)));
        return messages.Any(f => f.GetSeverity() == FailureSeverity.Error
                || f.GetSeverity() == FailureSeverity.DocumentCorruption)
            ? FailureProcessingResult.ProceedWithRollBack
            : FailureProcessingResult.Continue;
    });
    var name = new System.Reflection.AssemblyName(
        "WindowFailureProbe" + Guid.NewGuid().ToString("N"));
    var assembly = System.Reflection.Emit.AssemblyBuilder.DefineDynamicAssembly(
        name, System.Reflection.Emit.AssemblyBuilderAccess.Run);
    var module = assembly.DefineDynamicModule(name.Name);
    var builder = module.DefineType("Probe", System.Reflection.TypeAttributes.Public);
    builder.AddInterfaceImplementation(typeof(IFailuresPreprocessor));
    var field = builder.DefineField("Callback", callback.GetType(),
        System.Reflection.FieldAttributes.Public | System.Reflection.FieldAttributes.Static);
    var method = builder.DefineMethod("PreprocessFailures",
        System.Reflection.MethodAttributes.Public | System.Reflection.MethodAttributes.Virtual,
        typeof(FailureProcessingResult), new[] { typeof(FailuresAccessor) });
    var il = method.GetILGenerator();
    il.Emit(System.Reflection.Emit.OpCodes.Ldsfld, field);
    il.Emit(System.Reflection.Emit.OpCodes.Ldarg_1);
    il.Emit(System.Reflection.Emit.OpCodes.Callvirt, callback.GetType().GetMethod("Invoke"));
    il.Emit(System.Reflection.Emit.OpCodes.Ret);
    builder.DefineMethodOverride(method,
        typeof(IFailuresPreprocessor).GetMethod("PreprocessFailures"));
    var type = builder.CreateType();
    type.GetField("Callback").SetValue(null, callback);
    return (IFailuresPreprocessor)Activator.CreateInstance(type);
}

// Apply after Start() on a Transaction YOU own on the target family.
var failureMessages = new List<string>();
var options = trialTransaction.GetFailureHandlingOptions();
options.SetFailuresPreprocessor(MakeRollbackProbe(failureMessages));
options.SetClearAfterRollback(true);
trialTransaction.SetFailureHandlingOptions(options);
```

The factory makes no model changes. The trial caller must preserve and restore the type's parameters, check transaction status, and return `failureMessages`. If runtime type generation is unavailable, use an inspected supported handler or the normal Revit failure workflow.

## Timeout or constraint dialog

Do not replay the write. Code can continue in Revit after a transport timeout. Read the intended family's state after the event loop is available, then decide whether the edit committed, rolled back, or is incomplete. Caller timeout values vary; the session saw a 120-second tool-call timeout, so do not infer execution completion from a fixed duration.

If the user reports a modal constraint/error dialog, ask them to click **Cancel** and report its text, then reconcile in a fresh read. Do not tell them to delete constrained elements or accept a destructive repair. Correct the identified conflict or roll back the candidate; repeated failure of the same candidate is a reason to inspect its dependencies, not keep retrying it.

## Visual and final checks

Check the correct family elevation and a 3D view. API `ExportImage` on an inactive family can produce a preview inconsistent with updated visibility or containing stale selection overlays. If that happens, refresh/show the correct family view before relying on the preview. Do not present an ambiguous export as verified geometry.

Report precisely: opening sections, continuous versus divided fixed panes, exterior strips, restored overall size, flex outcome, relevant IDs, and saved/loaded state. Successful API flex checks do not establish manufacturer fabrication limits or compliance, and those checks are outside this modeling workflow unless requested.
