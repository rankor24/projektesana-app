---
name: ifc-property-set-txt
description: Use when writing, fixing, splitting or checking a Revit IFC export user-defined property set file (.txt "PropertySet:" mapping), mapping client-required attributes to Revit/shared/MagiCAD parameters for IFC export, or when exported IFC properties come out empty, as text instead of numbers, or missing.
---

# Revit IFC user-defined property set files

One `.txt` per export setup (IFC Export → Property Sets → "Export user defined property sets"). Attributes come from the client's information requirements; the file only maps them to Revit parameter names.

## Format (exporter source: `Autodesk/revit-ifc` `PropertyMap.LoadUserDefinedPset`)

```
#
PropertySet:	<PsetName>	I	IfcElement
	<IfcPropertyName>	<DataType>	<RevitParameterName>
	<IfcPropertyName>	<DataType>	<OtherRevitParameter>

PropertySet:	<PsetName>	I	IfcSpace
	...
#
```

- **TAB-separated only.** Spaces are not separators — a space-separated file is silently ignored. Leading whitespace is trimmed; `#` lines are comments.
- `I` = read from instances, `T` = from types. Entities comma-separated. `IfcSpace` is not an `IfcElement`: rooms need their own block (same pset name is fine).
- Third column omitted → Revit parameter = IFC name. Revit parameter lookup ignores case, spaces and underscores (`NamingUtil.IFCStringKey`), but not wording (`…Nr` ≠ `…numurs`).
- **Several rows with the same IFC name = fallbacks: the last row that has a value wins.** Put the generic Revit parameter first, the project parameter last, so a filled project value always overrides.
- Data types: see `VALID_TYPES` in the validator. `Weight` does not exist → becomes Text. Use `Mass`. Typos (`Lenght`) also become Text.
- Text → `Length`/`Area`: only a bare number string converts; `2.3 mm` exports empty. Fix the parameter type in the model, not the txt.

## Files

- `validate_pset_txt.py <files>` — parses exactly like the exporter: tab errors, rows outside blocks, unknown types, conflicting types, fallback chains. Run after every edit; exit code 1 on errors.

## Workflow

1. Read the requirement source (client attribute table, BIP software/IFC section) and any existing txt + shared-parameter file. Requirement doc is authoritative; note where documents disagree and ask.
2. Master file: every required attribute, correct type, exact required names. Then per-discipline files filtered by the requirement categories each discipline models (architecture, structure, MEP networks, equipment, rooms, as-built/asset data). Ask which categories go to which discipline; don't assume.
3. Read-only Revit scan of the open models: which shared/project/built-in/plugin (e.g. MagiCAD `MC …`) parameters exist and how full they are → propose fallback rows. MEP specifics: pipes/ducts/trays use `Reference Level`, not `Level`; `Size` is Text; `System Type` is the system name, not a discipline code.
4. Back up the existing txts, write, run the validator, give Boris the result. Only he exports; verify in the IFC afterwards.
5. Non-Revit authors (Tekla, CADMATIC, Civil 3D) can't load the txt — their file is a name/type reference for their own property-set setup.

## Boris's preferences

- No extra comment lines (`# source`, `# category`) in delivered files unless asked; keep his layout.
- Don't add attributes nobody asked for; dropped/renamed items get one line of reason in the reply, not in the file.
- File names follow the project's document naming code.
