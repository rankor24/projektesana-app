# The screen helper of the Revit popup handling (src/revit/screen.ts starts it, one call per action; never an agent's shell).
# It only ever looks at and acts on windows of Revit.exe processes: the list of Revit's modal popups, a picture of a screen area, one mouse click (or double click)
# anywhere in a popup, one key (Escape, Enter, Space, Tab, arrows, Alt+letter, ...), text typed into a popup's field, one button press by name. Whether an action is allowed is decided by the app (src/revit/dialog-policy.ts) before it calls this; the checks here are the second lock
# (the target window must belong to a Revit process and must be a popup of it).
#
#   revit-screen.ps1 -Op windows
#   revit-screen.ps1 -Op shot   -Left L -Top T -Width W -Height H        (PNG, base64, on stdout)
#   revit-screen.ps1 -Op click  -X x -Y y [-Double] -Hwnd h [-ExpectWhere popup|dropdown -ExpectType T -ExpectName64 N -ExpectList 0|1]
#                                (h = the popup the point is in; the Expect* values are what the app checked with `probe`: right before each click the point is probed
#                                 again here, and nothing is clicked when it no longer matches)
#   revit-screen.ps1 -Op key    -Key Escape|Enter|Space|Tab|Shift+Tab|Up|Down|Left|Right|Home|End|PageUp|PageDown|Backspace|Delete|Alt+X -Hwnd h [-ExpectList 0|1]
#                                (-ExpectList: whether a drop-down list was open when the app decided; no key is sent when that changed)
#   revit-screen.ps1 -Op type   -Text64 <base64 of UTF-8 text> -Hwnd h   (Unicode text into the popup's focused field)
#   revit-screen.ps1 -Op press  -Name "OK" -Hwnd h                       (UI Automation Invoke of the button with that name)
#   revit-screen.ps1 -Op probe  -X x -Y y -Hwnd h                       (what lies under a point: this popup, its open drop-down list, or something else; the control there; is a list open)
#   revit-screen.ps1 -Op listopen -Hwnd h                                (is a drop-down list of this popup open right now?)
#   revit-screen.ps1 -Op cursor
param(
	[Parameter(Mandatory = $true)][ValidateSet('windows', 'shot', 'click', 'key', 'type', 'press', 'probe', 'listopen', 'cursor')][string]$Op,
	[int]$Left = 0, [int]$Top = 0, [int]$Width = 0, [int]$Height = 0,
	[int]$X = 0, [int]$Y = 0, [switch]$Double, [long]$Hwnd = 0,
	[string]$Key = '', [string]$Name = '', [string]$Text64 = '',
	[string]$ExpectWhere = '', [string]$ExpectType = '', [string]$ExpectName64 = '', [string]$ExpectList = '',
	# the program whose popups are handled: always Revit; another name only for a manual test of this script (the app never passes it)
	[string]$Process = 'Revit'
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, UIAutomationClientsideProviders, WindowsBase, System.Drawing, System.Windows.Forms
# Without this, Windows PowerShell's UI Automation reads a plain Win32 popup (a message box) as unnamed panes: no text, no buttons, nothing to press.
# The desktop element is read first: registering before any UI Automation call fails in PowerShell (a NullReferenceException inside the .NET client).
[void][System.Windows.Automation.AutomationElement]::RootElement.Current.Name
[System.Windows.Automation.ClientSettings]::RegisterClientSideProviders([UIAutomationClientsideProviders.UIAutomationClientSideProviders]::ClientSideProviderDescriptionTable)
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
public static class RevitScreenNative {
	public delegate bool EnumProc(IntPtr h, IntPtr l);
	[DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc p, IntPtr l);
	[DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
	[DllImport("user32.dll")] public static extern bool IsWindowEnabled(IntPtr h);
	[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
	[DllImport("user32.dll")] public static extern IntPtr GetWindow(IntPtr h, uint cmd);
	[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
	[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern int GetClassName(IntPtr h, StringBuilder s, int n);
	[DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h, out RECT r);
	[DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
	[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
	[DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT p);
	[DllImport("user32.dll")] public static extern IntPtr GetAncestor(IntPtr h, uint flags);
	[DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int index);
	[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
	[DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT p);
	[DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, UIntPtr e);
	[DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, UIntPtr e);
	[DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
	[StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
	[StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
	[StructLayout(LayoutKind.Sequential)] public struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
	[StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
	[StructLayout(LayoutKind.Explicit)] public struct InputUnion { [FieldOffset(0)] public MOUSEINPUT mi; [FieldOffset(0)] public KEYBDINPUT ki; }
	[StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public InputUnion u; }
	[DllImport("user32.dll", SetLastError = true)] public static extern uint SendInput(uint n, INPUT[] inputs, int size);
	// Unicode text, one character at a time (KEYEVENTF_UNICODE): what is typed does not depend on the keyboard layout (Latvian letters included)
	public static void TypeText(string s) {
		foreach (char c in s) {
			var down = new INPUT { type = 1 }; down.u.ki = new KEYBDINPUT { wScan = c, dwFlags = 0x0004 };
			var up = new INPUT { type = 1 }; up.u.ki = new KEYBDINPUT { wScan = c, dwFlags = 0x0004 | 0x0002 };
			SendInput(2, new[] { down, up }, Marshal.SizeOf(typeof(INPUT)));
			System.Threading.Thread.Sleep(8);
		}
	}
	public static List<IntPtr> TopLevel() {
		var l = new List<IntPtr>();
		EnumWindows((h, p) => { l.Add(h); return true; }, IntPtr.Zero);
		return l;
	}
}
'@
[void][RevitScreenNative]::SetProcessDPIAware()

function Win-Pid([IntPtr]$h) { $p = [uint32]0; [void][RevitScreenNative]::GetWindowThreadProcessId($h, [ref]$p); return [int]$p }
function Win-Text([IntPtr]$h) { $b = New-Object System.Text.StringBuilder 512; [void][RevitScreenNative]::GetWindowText($h, $b, 512); return $b.ToString() }
function Win-Class([IntPtr]$h) { $b = New-Object System.Text.StringBuilder 256; [void][RevitScreenNative]::GetClassName($h, $b, 256); return $b.ToString() }
function Win-Rect([IntPtr]$h) { $r = New-Object RevitScreenNative+RECT; [void][RevitScreenNative]::GetWindowRect($h, [ref]$r); return @{ left = $r.Left; top = $r.Top; right = $r.Right; bottom = $r.Bottom } }
# A window with a title bar (WS_CAPTION): a dialog has one, an open drop-down list does not
function Has-Caption([IntPtr]$h) { return (([RevitScreenNative]::GetWindowLong($h, -16)) -band 0x00C00000) -eq 0x00C00000 }
function Revit-Pids { return @(Get-Process -Name $Process -ErrorAction SilentlyContinue | ForEach-Object { $_.Id }) }
function Rect-Of($el) { try { $b = $el.Current.BoundingRectangle; if ($b.IsEmpty) { return $null }; return @{ left = [int]$b.Left; top = [int]$b.Top; right = [int]$b.Right; bottom = [int]$b.Bottom } } catch { return $null } }

# The popups of every Revit process: a top-level window of that process that is enabled and visible while the process's main window is disabled
# (that is what "modal" is: the owner is switched off while the popup is up).
function Get-Popups {
	$pids = Revit-Pids
	$out = @()
	foreach ($rp in $pids) {
		$mainHwnd = [IntPtr]::Zero
		try { $mainHwnd = (Get-Process -Id $rp).MainWindowHandle } catch { }
		$wins = @()
		foreach ($h in [RevitScreenNative]::TopLevel()) {
			if ((Win-Pid $h) -ne $rp) { continue }
			if (-not [RevitScreenNative]::IsWindowVisible($h)) { continue }
			$wins += $h
		}
		$mainEnabled = $true
		if ($mainHwnd -ne [IntPtr]::Zero) { $mainEnabled = [RevitScreenNative]::IsWindowEnabled($mainHwnd) }
		if ($mainEnabled) { continue }
		$captioned = @($wins | Where-Object { $_ -ne $mainHwnd -and [RevitScreenNative]::IsWindowEnabled($_) -and (Has-Caption $_) }).Count
		foreach ($h in $wins) {
			if ($h -eq $mainHwnd) { continue }
			if (-not [RevitScreenNative]::IsWindowEnabled($h)) { continue }
			# an open drop-down list (no title bar) of a popup that is up: part of that popup, not a popup of its own
			if ($captioned -gt 0 -and -not (Has-Caption $h)) { continue }
			if ((Win-Class $h) -eq 'ComboLBox') { continue }
			$title = Win-Text $h
			$rect = Win-Rect $h
			if (($rect.right - $rect.left) -lt 120 -or ($rect.bottom - $rect.top) -lt 60) { continue }
			$texts = @(); $buttons = @(); $boxes = @(); $edits = 0
			try {
				$root = [System.Windows.Automation.AutomationElement]::FromHandle($h)
				$all = $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, [System.Windows.Automation.Condition]::TrueCondition)
				foreach ($el in $all) {
					$t = $el.Current.ControlType
					$n = $el.Current.Name
					if ($t -eq [System.Windows.Automation.ControlType]::Button) {
						if ($n) { $en = $true; try { $en = [bool]$el.Current.IsEnabled } catch { }; $buttons += @{ name = $n; id = $el.Current.AutomationId; rect = (Rect-Of $el); enabled = $en } }
					} elseif ($t -eq [System.Windows.Automation.ControlType]::CheckBox -or $t -eq [System.Windows.Automation.ControlType]::RadioButton) {
						if ($n) { $boxes += $n }
					} elseif ($t -eq [System.Windows.Automation.ControlType]::Edit -or $t -eq [System.Windows.Automation.ControlType]::Document) {
						# Revit's warnings window shows its message in a read-only text box: that is text to read, not a field to fill in. Only a box that can be typed in
						# (enabled and not read-only) counts as one; a box whose state cannot be read counts too (the safe side).
						$ro = $false; $val = ''
						try {
							$vp = $null
							if ($el.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$vp)) { $ro = $vp.Current.IsReadOnly; $val = $vp.Current.Value }
							elseif ($t -eq [System.Windows.Automation.ControlType]::Document) {
								$tp = $null
								if ($el.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$tp)) { $ro = $true; $val = $tp.DocumentRange.GetText(2000) }
							}
						} catch { }
						if ($ro -or -not $el.Current.IsEnabled) {
							if (-not $val) { $val = $n }
							if ($val) { $texts += $val.Trim() }
						} else { $edits++ }
					} elseif ($t -eq [System.Windows.Automation.ControlType]::ComboBox) {
						$edits++
					} elseif ($t -eq [System.Windows.Automation.ControlType]::Text -or $t -eq [System.Windows.Automation.ControlType]::Hyperlink) {
						if ($n) { $texts += $n }
					}
				}
			} catch { }
			$out += @{ hwnd = [long]$h; pid = $rp; title = $title; className = (Win-Class $h); rect = $rect; text = ($texts -join "`n"); buttons = $buttons; checkboxes = $boxes; edits = $edits }
		}
	}
	return $out
}

# Is a drop-down list of popup $ptr open now? Asked of the popup's own combo boxes (UI Automation ExpandCollapse state, Win32 and WPF alike), not guessed from the
# windows on the screen: a tooltip or another captionless window of Revit near the popup is no open list.
function List-Open([IntPtr]$ptr) {
	try {
		$root = [System.Windows.Automation.AutomationElement]::FromHandle($ptr)
		$cond = New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::ComboBox)
		foreach ($c in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $cond)) {
			$pat = $null
			if ($c.TryGetCurrentPattern([System.Windows.Automation.ExpandCollapsePattern]::Pattern, [ref]$pat)) {
				if ($pat.Current.ExpandCollapseState -eq [System.Windows.Automation.ExpandCollapseState]::Expanded) { return $true }
			}
		}
	} catch { }
	return $false
}

# Is window $h the open drop-down list of popup $ptr? Only while one of the popup's combo boxes is expanded ($expanded, List-Open), and only a window that belongs to the
# popup: a Win32 list (class ComboLBox) or a pop-up window the popup owns (WPF's drop-down), of the same Revit, visible, enabled, with no title bar, not a tooltip, at
# the popup.
function Is-List([IntPtr]$h, [IntPtr]$ptr, [bool]$expanded) {
	if (-not $expanded) { return $false }
	if ($h -eq [IntPtr]::Zero -or $h -eq $ptr) { return $false }
	$rp = Win-Pid $ptr
	if ((Win-Pid $h) -ne $rp) { return $false }
	$main = [IntPtr]::Zero
	try { $main = (Get-Process -Id $rp).MainWindowHandle } catch { }
	if ($h -eq $main) { return $false }
	if (-not ([RevitScreenNative]::IsWindowVisible($h) -and [RevitScreenNative]::IsWindowEnabled($h))) { return $false }
	if (Has-Caption $h) { return $false }
	$cls = Win-Class $h
	if ($cls -match '^tooltips_class|ToolTip') { return $false }
	# GW_OWNER = 4, GA_ROOTOWNER = 3
	$owned = ([RevitScreenNative]::GetWindow($h, 4) -eq $ptr) -or ([RevitScreenNative]::GetAncestor($h, 3) -eq $ptr)
	if ($cls -ne 'ComboLBox' -and -not $owned) { return $false }
	$a = Win-Rect $h; $b = Win-Rect $ptr
	return ($a.left -lt $b.right + 40) -and ($a.right -gt $b.left - 40) -and ($a.top -lt $b.bottom + 40) -and ($a.bottom -gt $b.top - 40)
}

# What lies at a screen point for popup $ptr: 'popup' (the popup itself), 'dropdown' (its open drop-down list, Is-List), or 'other' (another window, Revit's main
# window, another program).
function Where-Point([IntPtr]$ptr, [int]$px, [int]$py, [bool]$expanded) {
	$pt = New-Object RevitScreenNative+POINT; $pt.X = $px; $pt.Y = $py
	$root = [RevitScreenNative]::GetAncestor([RevitScreenNative]::WindowFromPoint($pt), 2)
	if ($root -eq $ptr) { return 'popup' }
	if (Is-List $root $ptr $expanded) { return 'dropdown' }
	return 'other'
}

# The point as the app's rules see it: where it is, the control there (UI Automation), whether a list is open. `probe` answers with it, and `click` asks it again right
# before clicking. $withList = $false skips the list question (the second click of a double click, which must follow the first within the double-click time).
function Probe-Point([IntPtr]$ptr, [int]$px, [int]$py, [bool]$withList) {
	$expanded = $false
	if ($withList) { $expanded = List-Open $ptr }
	$where = Where-Point $ptr $px $py $expanded
	$type = ''; $name = ''; $en = $false
	if ($where -ne 'other') {
		try {
			$el = [System.Windows.Automation.AutomationElement]::FromPoint((New-Object System.Windows.Point($px, $py)))
			$type = $el.Current.ControlType.ProgrammaticName -replace '^ControlType\.', ''
			$name = [string]$el.Current.Name
			$en = [bool]$el.Current.IsEnabled
		} catch { $type = '' }
	}
	return @{ where = $where; controlType = $type; name = $name; enabled = $en; listOpen = $expanded }
}

# Before a click: the point must still be what the app approved (-Expect*). Throws, and nothing is clicked, when it is not.
function Assert-Expected([IntPtr]$ptr, [int]$px, [int]$py, [bool]$withList, [string]$when) {
	if (-not $ExpectWhere) { throw 'the click carries no checked point (-ExpectWhere): not clicking' }
	# the app sends "t:<type>" and "b:<base64 of the name>" (never an empty argument)
	$wantType = $ExpectType -replace '^t:', ''
	$want = ''
	try { $want = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String(($ExpectName64 -replace '^b:', ''))) } catch { throw 'the expected name is not base64' }
	$now = Probe-Point $ptr $px $py $withList
	if ($now.where -ne $ExpectWhere -or $now.controlType -ne $wantType -or $now.name -ne $want -or -not $now.enabled) {
		throw "$when, what lies under the point changed since the app checked it (now: $($now.where) $($now.controlType) '$($now.name)'): not clicking"
	}
	if ($withList -and $ExpectList -ne '' -and ([bool]$now.listOpen) -ne ($ExpectList -eq '1')) { throw "$when, a drop-down list opened or closed since the app checked the point: not clicking" }
}

function Assert-Popup([long]$h) {
	if ($h -eq 0) { throw 'no window given' }
	$ptr = [IntPtr]$h
	if ((Revit-Pids) -notcontains (Win-Pid $ptr)) { throw 'the window does not belong to Revit' }
	$found = $false
	foreach ($p in (Get-Popups)) { if ($p.hwnd -eq $h) { $found = $true } }
	if (-not $found) { throw 'the window is not a popup of Revit (any more)' }
	return $ptr
}

switch ($Op) {
	'windows' {
		# @(...): with no popup the answer is an empty list, not {} (which the app would read as one popup)
		$list = @(Get-Popups)
		@{ ok = $true; popups = $list } | ConvertTo-Json -Depth 8 -Compress
	}
	'cursor' {
		$p = New-Object RevitScreenNative+POINT; [void][RevitScreenNative]::GetCursorPos([ref]$p)
		@{ ok = $true; x = $p.X; y = $p.Y } | ConvertTo-Json -Compress
	}
	'shot' {
		if ($Width -lt 1 -or $Height -lt 1) { throw 'empty area' }
		$bmp = New-Object System.Drawing.Bitmap $Width, $Height
		$g = [System.Drawing.Graphics]::FromImage($bmp)
		$g.CopyFromScreen($Left, $Top, 0, 0, (New-Object System.Drawing.Size $Width, $Height))
		$g.Dispose()
		$ms = New-Object System.IO.MemoryStream
		$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
		$bmp.Dispose()
		@{ ok = $true; width = $Width; height = $Height; png = [Convert]::ToBase64String($ms.ToArray()) } | ConvertTo-Json -Compress
	}
	'click' {
		$ptr = Assert-Popup $Hwnd
		[void][RevitScreenNative]::SetForegroundWindow($ptr)
		Start-Sleep -Milliseconds 120
		[void][RevitScreenNative]::SetCursorPos($X, $Y)
		Start-Sleep -Milliseconds 80
		$n = 1; if ($Double) { $n = 2 }
		for ($i = 0; $i -lt $n; $i++) {
			# a mouse click goes to whatever lies on top at that point, whoever it belongs to: before each click the point is probed again, and it must still be the
			# control the app approved (the first click of a double click may close a list or the popup, so the second is checked too)
			if ($i -eq 0) { Assert-Expected $ptr $X $Y $true 'before the click' } else { Assert-Expected $ptr $X $Y $false 'after the first click of the double click' }
			[RevitScreenNative]::mouse_event(0x0002, 0, 0, 0, [UIntPtr]::Zero)
			[RevitScreenNative]::mouse_event(0x0004, 0, 0, 0, [UIntPtr]::Zero)
			Start-Sleep -Milliseconds 60
		}
		@{ ok = $true; x = $X; y = $Y } | ConvertTo-Json -Compress
	}
	'probe' {
		$ptr = Assert-Popup $Hwnd
		$r = Probe-Point $ptr $X $Y $true
		$r.ok = $true
		$r | ConvertTo-Json -Compress
	}
	'listopen' {
		$ptr = Assert-Popup $Hwnd
		@{ ok = $true; listOpen = (List-Open $ptr) } | ConvertTo-Json -Compress
	}
	'key' {
		$ptr = Assert-Popup $Hwnd
		# the keys the app may send (src/revit/dialog-policy.ts decides which one a popup may take); anything else is refused here too
		$vk = @{ 'escape' = 0x1B; 'enter' = 0x0D; 'space' = 0x20; 'tab' = 0x09; 'up' = 0x26; 'down' = 0x28; 'left' = 0x25; 'right' = 0x27; 'home' = 0x24; 'end' = 0x23; 'pageup' = 0x21; 'pagedown' = 0x22; 'backspace' = 0x08; 'delete' = 0x2E; 'f4' = 0x73 }
		$k = ($Key -replace '\s', '').ToLowerInvariant()
		$mod = 0
		if ($k -match '^shift\+tab$') { $mod = 0x10; $code = 0x09 }
		elseif ($k -match '^alt\+(down|up)$') { $mod = 0x12; $code = $vk[$Matches[1]] }
		elseif ($k -match '^alt\+([a-z0-9])$') { $mod = 0x12; $code = [int][char]$Matches[1].ToUpperInvariant() }
		elseif ($vk.ContainsKey($k)) { $code = $vk[$k] }
		else { throw "the key '$Key' is not allowed" }
		[void][RevitScreenNative]::SetForegroundWindow($ptr)
		Start-Sleep -Milliseconds 120
		# a key goes to the active window; Windows may refuse to make the popup active (the user is working in another program): then no key is sent
		if ([RevitScreenNative]::GetForegroundWindow() -ne $ptr) { throw 'the popup is not the active window: no key sent' }
		# Enter, Escape and Space mean another thing with a drop-down list open: the list must be as the app saw it when it decided
		if ($ExpectList -ne '' -and (List-Open $ptr) -ne ($ExpectList -eq '1')) { throw 'a drop-down list opened or closed since the app decided: no key sent' }
		if ($mod) { [RevitScreenNative]::keybd_event([byte]$mod, 0, 0, [UIntPtr]::Zero) }
		[RevitScreenNative]::keybd_event([byte]$code, 0, 0, [UIntPtr]::Zero)
		[RevitScreenNative]::keybd_event([byte]$code, 0, 0x0002, [UIntPtr]::Zero)
		if ($mod) { [RevitScreenNative]::keybd_event([byte]$mod, 0, 0x0002, [UIntPtr]::Zero) }
		@{ ok = $true; key = $k } | ConvertTo-Json -Compress
	}
	'type' {
		$ptr = Assert-Popup $Hwnd
		$Text = ''
		try { $Text = [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($Text64)) } catch { throw 'the text is not base64' }
		if (-not $Text) { throw 'no text' }
		if ($Text -match "[\r\n]") { throw 'no line breaks' }
		[void][RevitScreenNative]::SetForegroundWindow($ptr)
		Start-Sleep -Milliseconds 120
		if ([RevitScreenNative]::GetForegroundWindow() -ne $ptr) { throw 'the popup is not the active window: nothing typed' }
		[RevitScreenNative]::TypeText($Text)
		@{ ok = $true; chars = $Text.Length } | ConvertTo-Json -Compress
	}
	'press' {
		$ptr = Assert-Popup $Hwnd
		$root = [System.Windows.Automation.AutomationElement]::FromHandle($ptr)
		$cond = New-Object System.Windows.Automation.AndCondition((New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)), (New-Object System.Windows.Automation.PropertyCondition([System.Windows.Automation.AutomationElement]::NameProperty, $Name)))
		$btn = $root.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $cond)
		if ($null -eq $btn) { throw "no button named '$Name'" }
		if (-not $btn.Current.IsEnabled) { throw "the button '$Name' is greyed out" }
		$pat = $null
		if ($btn.TryGetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern, [ref]$pat)) { $pat.Invoke(); @{ ok = $true; how = 'invoke' } | ConvertTo-Json -Compress }
		else { throw 'the button cannot be invoked' }
	}
}
