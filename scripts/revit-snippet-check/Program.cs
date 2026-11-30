// Usage: dotnet run --project scripts/revit-snippet-check -- <snippets.json> [revitDir]
// snippets.json: [{ "name": "...", "code": "<the code exactly as sent to send_code_to_revit>" }]
// Wraps each the way ExecuteCodeEventHandler.CompileAndExecuteCode does (revit-mcp commandset) and compiles it with Roslyn against
// the Revit API of revitDir (default: Revit 2026). Prints one line per snippet; exit code 1 when any fails.
using System.Text.Json;
using Microsoft.CodeAnalysis;
using Microsoft.CodeAnalysis.CSharp;

var file = args.Length > 0 ? args[0] : throw new ArgumentException("snippets.json path");
var revitDir = args.Length > 1 ? args[1] : @"C:\Program Files\Autodesk\Revit 2026";
var snippets = JsonSerializer.Deserialize<List<Snip>>(File.ReadAllText(file), new JsonSerializerOptions { PropertyNameCaseInsensitive = true })!;

var refs = ((string)AppContext.GetData("TRUSTED_PLATFORM_ASSEMBLIES")!).Split(Path.PathSeparator)
	.Concat(new[] { "RevitAPI.dll", "RevitAPIUI.dll" }.Select(n => Path.Combine(revitDir, n)))
	.Where(File.Exists)
	.Select(p => (MetadataReference)MetadataReference.CreateFromFile(p))
	.ToList();

int bad = 0;
foreach (var s in snippets)
{
	// the add-in's wrapper, verbatim (ExecuteCodeEventHandler.cs)
	var wrapped = $@"
using System;
using System.Linq;
using Autodesk.Revit.DB;
using Autodesk.Revit.UI;
using System.Collections.Generic;

namespace AIGeneratedCode
{{
    public static class CodeExecutor
    {{
        public static object Execute(Document document, object[] parameters)
        {{
            // 用户代码入口
            {s.Code}
        }}
    }}
}}";
	var comp = CSharpCompilation.Create("AIGeneratedCode", new[] { CSharpSyntaxTree.ParseText(wrapped) }, refs, new CSharpCompilationOptions(OutputKind.DynamicallyLinkedLibrary));
	using var ms = new MemoryStream();
	var r = comp.Emit(ms);
	var errors = r.Diagnostics.Where(d => d.Severity == DiagnosticSeverity.Error).ToList();
	if (errors.Count == 0) { Console.WriteLine($"ok    {s.Name}"); continue; }
	bad++;
	Console.WriteLine($"FAIL  {s.Name}");
	var lines = wrapped.Split('\n');
	foreach (var d in errors.Take(8))
	{
		var ln = d.Location.GetLineSpan().StartLinePosition.Line;
		Console.WriteLine($"      line {ln}: {d.GetMessage()}");
		if (ln < lines.Length) Console.WriteLine($"        > {lines[ln].Trim()}");
	}
}
Console.WriteLine($"{snippets.Count - bad} of {snippets.Count} compile");
return bad == 0 ? 0 : 1;

record Snip(string Name, string Code);
