<#
.SYNOPSIS
Streams STEP IFC files and reports class counts and size-comparison metrics.
.DESCRIPTION
Supports conventional STEP text with entity declarations at the start of a
line, including multiline entities. Packed multiple declarations on one line
are rejected. Content-byte totals use UTF-8 without line endings; physical file
bytes are reported separately. Counts do not attribute shared geometry to products.
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string[]]$Path,
    [string]$OutputJson
)

$ErrorActionPreference = 'Stop'
$encoding = [System.Text.UTF8Encoding]::new($false)
$declaration = [regex]::new('^\s*#\d+\s*=\s*(IFC[A-Z0-9_]+)\s*\(', 'IgnoreCase')
$scopeClasses = @(
    'IFCDOOR', 'IFCWINDOW', 'IFCWALL', 'IFCWALLSTANDARDCASE',
    'IFCOPENINGELEMENT', 'IFCBUILDINGELEMENTPROXY', 'IFCFURNISHINGELEMENT',
    'IFCMEMBER', 'IFCPLATE', 'IFCBEAM', 'IFCCOLUMN', 'IFCROOF', 'IFCSLAB'
)
$representationClasses = @(
    'IFCFACE', 'IFCFACETEDBREP', 'IFCCLOSEDSHELL', 'IFCMAPPEDITEM',
    'IFCREPRESENTATIONMAP', 'IFCEXTRUDEDAREASOLID', 'IFCTRIANGULATEDFACESET',
    'IFCPOLYGONALFACESET', 'IFCMATERIAL'
)
$reports = @()
foreach ($inputPath in $Path) {
    $item = Get-Item -LiteralPath $inputPath
    if ($item.PSIsContainer) { throw "Expected an IFC file: $inputPath" }
    $entities = @{}
    $header = [System.Collections.Generic.List[string]]::new()
    $inData = $false
    $sawData = $false
    $currentClass = $null
    $reader = [System.IO.StreamReader]::new($item.FullName, $encoding, $true)
    try {
        while ($null -ne ($line = $reader.ReadLine())) {
            $trimmed = $line.Trim()
            if (-not $inData) {
                if ($trimmed -match '^DATA\s*;') {
                    $inData = $true
                    $sawData = $true
                } elseif ($header.Count -lt 32 -and -not $sawData) {
                    $header.Add($line.Substring(0, [Math]::Min(500, $line.Length)))
                }
                continue
            }
            if ($trimmed -match '^ENDSEC\s*;') {
                $inData = $false
                $currentClass = $null
                continue
            }
            $match = $declaration.Match($line)
            if ($match.Success) {
                # Conventional exports use one declaration per line or multiline records.
                # This guard prevents silently undercounting minified STEP exports.
                if ([regex]::IsMatch($line, ';\s*#\d+\s*=\s*IFC', 'IgnoreCase')) {
                    throw "Packed STEP declarations are unsupported: $($item.FullName)"
                }
                $currentClass = $match.Groups[1].Value.ToUpperInvariant()
                if (-not $entities.ContainsKey($currentClass)) {
                    $entities[$currentClass] = @{ Count = [long]0; ContentBytes = [long]0 }
                }
                $entities[$currentClass].Count++
            }
            if ($null -ne $currentClass) {
                $entities[$currentClass].ContentBytes += $encoding.GetByteCount($line)
                if ($trimmed.EndsWith(';')) { $currentClass = $null }
            }
        }
    } finally {
        $reader.Dispose()
    }
    if (-not $sawData -or $entities.Count -eq 0) {
        throw "No STEP IFC DATA entities found: $($item.FullName)"
    }
    $scope = [ordered]@{}
    foreach ($class in $scopeClasses) { $scope[$class] = [long]$entities[$class].Count }
    $representations = [ordered]@{}
    foreach ($class in $representationClasses) {
        $representations[$class] = [long]$entities[$class].Count
    }
    $classes = @($entities.GetEnumerator() | ForEach-Object {
        [pscustomobject]@{
            Class = $_.Key
            Count = $_.Value.Count
            Utf8ContentBytes = $_.Value.ContentBytes
        }
    } | Sort-Object Utf8ContentBytes -Descending)
    $reports += [pscustomobject]@{
        Path = $item.FullName
        FileBytes = $item.Length
        Header = @($header)
        ListedScopeCounts = [pscustomobject]$scope
        RepresentationCounts = [pscustomobject]$representations
        Entities = $classes
    }
}

$comparison = $null
if ($reports.Count -eq 2) {
    $sameScope = $true
    foreach ($class in $scopeClasses) {
        if ($reports[0].ListedScopeCounts.$class -ne $reports[1].ListedScopeCounts.$class) {
            $sameScope = $false
        }
    }
    $reduction = $null
    if ($reports[0].FileBytes -gt 0) {
        $reduction = [Math]::Round((1 - $reports[1].FileBytes / $reports[0].FileBytes) * 100, 3)
    }
    $comparison = [pscustomobject]@{
        Before = $reports[0].Path
        After = $reports[1].Path
        FileReductionPercent = $reduction
        FaceCountBefore = $reports[0].RepresentationCounts.IFCFACE
        FaceCountAfter = $reports[1].RepresentationCounts.IFCFACE
        ListedScopeCountsMatch = $sameScope
        ScopeNote = 'Matching listed counts do not prove equivalent products or geometry.'
    }
}
$result = [pscustomobject]@{
    ByteAccounting = 'FileBytes are physical bytes; Utf8ContentBytes exclude line endings and are not product byte attribution.'
    Reports = @($reports)
    Comparison = $comparison
}
$json = $result | ConvertTo-Json -Depth 8
if ($OutputJson) {
    $outputPath = [System.IO.Path]::GetFullPath($OutputJson)
    if (@($reports.Path) -contains $outputPath) { throw 'OutputJson must not overwrite an input IFC.' }
    [System.IO.File]::WriteAllText($outputPath, $json, $encoding)
}
$json
