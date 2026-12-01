"""Validate a Revit IFC exporter user-defined property set file (.txt).

Rules mirror Autodesk/revit-ifc PropertyMap.LoadUserDefinedPset():
  - leading spaces/tabs trimmed; empty lines and lines starting with '#' ignored
  - fields split on TAB only (runs of tabs collapse); spaces are NOT separators
  - 'PropertySet:<TAB>Name<TAB>I|T<TAB>IfcEntity[,IfcEntity]' needs >= 4 fields
  - property row: 'IfcName<TAB>DataType[<TAB>RevitParameter]' needs >= 2 fields
  - DataType may be 'Value.Type' or 'PropertyEnumeratedValue.Type/...' ; unknown type -> exported as Text
Usage: py -3 validate_pset_txt.py file.txt [more.txt]
"""
import collections
import sys

VALID_TYPES = set("""Label Text Boolean Integer Real PositiveLength PositiveRatio PlaneAngle Area Identifier Count
ThermodynamicTemperature Length Ratio ThermalTransmittance VolumetricFlowRate Logical Power ClassificationReference
Frequency PositivePlaneAngle ElectricCurrent ElectricVoltage Volume LuminousFlux Force Pressure ColorTemperature Currency
ElectricalEfficacy LuminousIntensity Illuminance NormalisedRatio LinearVelocity MassDensity IfcPerson IfcTimeSeries Torque
IfcMaterial Mass SoundPower Time LocalTime Energy LinearForce PlanarForce Monetary ThermalConductivity IfcMaterialDefinition
RotationalFrequency AreaDensity Date IfcExternalReference MassFlowRate ElectricResistance MassPerLength IfcCalendarDate
IfcOrganization SpecificHeatCapacity MolecularWeight HeatingValue IsothermalMoistureCapacity VaporPermeability
MoistureDiffusivity DynamicViscosity ModulusOfElasticity ThermalExpansionCoefficient IonConcentration PH DateTime
IfcDateAndTime IfcLocalTime IfcClassificationReference NonNegativeLength MomentOfInertia WarpingConstant SectionModulus
Duration ElectricConductance TemperatureRateOfChange RadioActivity SoundPressure HeatFluxDensity ComplexNumber
ThermalResistance Numeric ElectricCapacitance URIReference Acceleration SoundPowerLevel IntegerCountRate
IfcDocumentReference ElectricCharge Inductance AngularVelocity IfcCostValue IfcRelaxation FrictionLoss LinearMoment
LinearStiffness CostPerArea ApparentPowerDensity CostRateEnergy CostRatePower Efficacy Luminance ElectricalPowerDensity
PowerPerLength ElectricalResistivity HeatCapacityPerArea ThermalGradientCoefficientForMoistureCapacity ThermalMass
AirFlowDensity AirFlowDividedByCoolingLoad AirFlowDividedByVolume AreaDividedByCoolingLoad AreaDividedByHeatingLoad
CoolingLoadDividedByArea CoolingLoadDividedByVolume FlowPerPower HvacFriction HeatingLoadDividedByArea
HeatingLoadDividedByVolume PowerPerFlow PipingFriction AreaSpringCoefficient LineSpringCoefficient MassPerUnitArea
ReinforcementAreaPerUnitLength RotationalLineSpringCoefficient RotationalPointSpringCoefficient UnitWeight""".split())
VALID_LOWER = {t.lower(): t for t in VALID_TYPES}


def check(path):
    issues, sets = [], []
    current = None
    with open(path, encoding="utf-8-sig", errors="replace") as fh:
        for no, raw in enumerate(fh, 1):
            line = raw.rstrip("\r\n").lstrip(" \t")
            if not line or line.startswith("#"):
                continue
            f = [x for x in line.split("\t") if x != ""]
            if f[0].lower() == "propertyset:":
                if len(f) < 4:
                    issues.append((no, "ERROR", f"PropertySet line needs 4 tab-separated fields, got {len(f)}"))
                    current = None
                    continue
                if f[2] not in ("I", "T"):
                    issues.append((no, "ERROR", f"3rd field must be I (instance) or T (type), got '{f[2]}'"))
                current = {"name": f[1], "kind": f[2], "entities": f[3], "rows": []}
                sets.append(current)
                continue
            if len(f) == 1 and " " in f[0].strip():
                issues.append((no, "ERROR", "no TAB separators (spaces are not separators) — row is ignored"))
                continue
            if current is None:
                issues.append((no, "ERROR", "property row outside a PropertySet block — ignored"))
                continue
            if len(f) < 2:
                issues.append((no, "ERROR", "property row needs at least name<TAB>type"))
                continue
            name, dtype = f[0].strip(), f[1].strip()
            base = dtype.split(".")[-1].split("/")[0]
            if base.lower() not in VALID_LOWER:
                hint = " (use Mass)" if base.lower() == "weight" else ""
                issues.append((no, "ERROR", f"'{name}': unknown type '{dtype}' — exporter falls back to Text{hint}"))
            src = f[2].strip() if len(f) > 2 else name
            current["rows"].append((no, name, dtype, src))
    for s in sets:
        groups = collections.defaultdict(list)
        for no, name, dtype, src in s["rows"]:
            groups[name].append((no, dtype, src))
        for name, rows in groups.items():
            if len({d.lower() for _, d, _ in rows}) > 1:
                issues.append((rows[0][0], "ERROR", f"'{name}' declared with different types: {[d for _, d, _ in rows]}"))
            if len(rows) > 1:
                issues.append((rows[0][0], "info", f"'{name}' has {len(rows)} source rows; last non-empty wins: "
                               + " -> ".join(s_ for _, _, s_ in rows)))
    return sets, issues


def main(paths):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    bad = 0
    for p in paths:
        sets, issues = check(p)
        print(f"== {p}")
        for s in sets:
            uniq = len({r[1] for r in s["rows"]})
            print(f"  PropertySet '{s['name']}' {s['kind']} {s['entities']}: {len(s['rows'])} rows, {uniq} IFC properties")
        for no, level, msg in sorted(issues):
            print(f"  line {no}: {level}: {msg}")
        bad += sum(1 for _, lv, _ in issues if lv == "ERROR")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main(sys.argv[1:])
