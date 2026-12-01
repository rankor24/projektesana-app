---
name: revit-ifc-export-classes
description: Use when a Revit model exports too many IfcBuildingElementProxy elements, when families need "Export Type to IFC As" / IfcExportAs and predefined type set, when classes fall back to proxy in IFC2x3, or when helper elements (Mass, placeholders, entourage) must not export.
---

# Revit → IFC entity classes (fix proxies)

Set the IFC class on **family types**, not instances, so new instances inherit it. Work from evidence: which families actually came out as proxy in the latest export.

**In the Projektesana app:** `set_ifc_export_as.cs` picks its document through `Application.Documents`, which the app's code sandbox refuses. In the app make the target model active and set `IFC_EXPORT_ELEMENT_TYPE_AS` / predefined type with `revit_set_parameter` on the family types (or run the script with its document lookup replaced by `document`).

## Files

- `count_ifc_proxies.py <ifc|folder>` — proxies per family in exported IFCs (before and after).
- `set_ifc_export_as.cs` — `send_code_to_revit` script: MAP family → class/predefined, clears instance overrides, DontExport categories, per-element map for DirectShapes, flags leftover IFC4-only classes.

## Workflow

1. Find the project's latest IFC exports; run `count_ifc_proxies.py` → proxy families per model.
2. Read the **IFC schema version** the project requires (BIP / export setup). IFC2x3 vs IFC4 changes the valid class list.
3. Read-only Revit scan of those families: category, current `IFC_EXPORT_ELEMENT_TYPE_AS`, instance overrides, connectors. List open docs and each document's central access, ownership, permissions, and detached state; worksharing alone does not prevent writes.
4. Propose a mapping table (family → class / predefined) and ask about anything ambiguous. The mapping is per project — never reuse another project's family list.
5. Inspect the script and apply only the requested mappings in small focused calls per document, with separate readback. A whole-document collector or mapping is not guaranteed to finish within the timeout.
6. Verify: leftover check in the script output; save and re-export only if authorized, then re-run the counter. Otherwise report the live changes as unsaved and the export verification as pending. Expected remainder = families deliberately left as proxy.

## IFC2x3 traps

| Class used in IFC4 | Not in IFC2x3 → use |
|---|---|
| `IfcMedicalDeviceType` | `IfcElectricApplianceType` (powered devices) or `IfcFurnitureType` (arms, carts, benches) |
| `IfcShadingDeviceType` | `IfcCoveringType` |
| `IfcGeographicElementType` (trees, planting) | `IfcFurnishingElementType` (trees); lawn/planting toposolids `IfcSlabType` |
| `IfcAudioVisualApplianceType` | `IfcElectricApplianceType` |

- An IFC4-only name in an IFC2x3 export silently falls back to proxy — that is the usual cause of "I assigned it but it's still proxy".
- `IfcSpaceHeaterType`/`CONVECTOR`, `IfcUnitaryEquipmentType`, `IfcAirTerminalType`, `IfcChillerType`, `IfcCompressorType`, `IfcGasTerminalType`/`GASAPPLIANCE`, `IfcTransportElementType`, `IfcCoveringType`/`CEILING`, `IfcWallType`/`ELEMENTEDWALL` exist in 2x3.
- Mass, entourage, placeholder cubes: `DontExport` (instance parameter). Model Text / signage / unidentified families: ask, don't guess.

Defaults Boris chose before (confirm per project): medical equipment → appliance, medical arms/carts → furniture, trees → furnishing element, lawns → slab, Mass → DontExport, MEP connection-node placeholders → `IfcAirTerminalType`.

## Revit traps

- **Instance "Export to IFC As" beats the type** — the script clears it; report what it cleared.
- **DirectShape / in-place** elements have no loadable type → `INSTANCE_MAP` by element ID.
- **Workshared model:** check the actual access/ownership failure. Detaching is not a normal prerequisite and requires explicit authorization.
- A write that triggers a Revit error dialog blocks MCP until Boris clicks **Cancel**; the dialog names the element. Nothing commits from that call.
- A detached copy may need Save As; preserve existing save authorization and do not require or perform an unrequested save.
- Export only exports what is visible in the export view; per-discipline exports need per-discipline views (`revit-api/recipe-mep-view-split.md`).
