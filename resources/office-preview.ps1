# A copy of an old Office file in a format the app's viewer draws, through the installed Office (COM):
#   -Kind pdf  : .doc / .rtf (Word) -> PDF, page for page as Word prints it
#   -Kind xlsx : .xls (Excel)       -> .xlsx, read by the spreadsheet view
# Opens read-only, macros force-disabled, alerts off, never saves the original, quits the Office application it started.
# Output: one line of JSON on stdout: {"ok":true} or {"ok":false,"reason":"..."}.
#   powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File office-preview.ps1 -Path <file> -Kind pdf|xlsx -Out <file>
param(
	[Parameter(Mandatory = $true)][string]$Path,
	[Parameter(Mandatory = $true)][string]$Kind,
	[Parameter(Mandatory = $true)][string]$Out
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Out-Result($obj) { [Console]::Out.WriteLine(($obj | ConvertTo-Json -Compress -Depth 3)) }

if (-not (Test-Path -LiteralPath $Path -PathType Leaf)) { Out-Result @{ ok = $false; reason = "fails nav atrasts" }; exit 0 }
$full = (Resolve-Path -LiteralPath $Path).ProviderPath
$outFull = [System.IO.Path]::GetFullPath($Out)

$app = $null
try {
	switch ($Kind) {
		'pdf' {
			$app = New-Object -ComObject Word.Application
			$app.Visible = $false
			$app.DisplayAlerts = 0
			$app.AutomationSecurity = 3
			# Open(FileName, ConfirmConversions, ReadOnly, AddToRecentFiles, PasswordDocument): a password-protected file fails at once
			$doc = $app.Documents.Open($full, $false, $true, $false, 'x-no-password')
			# ExportAsFixedFormat(OutputFileName, wdExportFormatPDF, OpenAfterExport, wdExportOptimizeForPrint, wdExportAllDocument,
			#   From, To, wdExportDocumentContent, IncludeDocProps, KeepIRM, wdExportCreateHeadingBookmarks)
			$doc.ExportAsFixedFormat($outFull, 17, $false, 0, 0, 1, 1, 0, $true, $true, 1)
			$doc.Close(0)
			Out-Result @{ ok = $true }
		}
		'xlsx' {
			$app = New-Object -ComObject Excel.Application
			$app.Visible = $false
			$app.DisplayAlerts = $false
			$app.AutomationSecurity = 3
			# Open(FileName, UpdateLinks, ReadOnly, Format, Password)
			$wb = $app.Workbooks.Open($full, 0, $true, 5, 'x-no-password')
			# SaveAs(FileName, xlOpenXMLWorkbook): a new file; the original is never written
			$wb.SaveAs($outFull, 51)
			$wb.Close($false)
			Out-Result @{ ok = $true }
		}
		default { Out-Result @{ ok = $false; reason = "nezināms veids: $Kind" } }
	}
} catch {
	Out-Result @{ ok = $false; reason = $_.Exception.Message }
} finally {
	if ($app -ne $null) { try { $app.Quit() } catch {} ; [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($app) }
	[GC]::Collect()
}
