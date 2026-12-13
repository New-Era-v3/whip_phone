# Turn Sollumz's clip dictionary XML (out\<Name>.ycd.xml) into the binary out\<Name>.ycd: nerp_duo_prop (the fold
# clip, build_prop.py) by default, or -Name nerp_duo_anims (the ped's phone clips, export_anims.py).
#
# Sollumz 2.9.1 writes clip dictionaries only as CodeWalker XML (its native writer has drawables, archetypes and
# textures, not animations), so this uses CodeWalker's own XML importer, the same one its "Import XML" button runs.
# Windows PowerShell 5.1 (CodeWalker.Core is .NET Framework 4.7.2):
#
#   powershell -NoProfile -File "resources\[whip]\whip_phone\tools\prop\ycd_to_bin.ps1" [-Name <dict>] [-CodeWalker <folder>]
param(
    [string]$Name = 'nerp_duo_prop',
    [string]$CodeWalker = "$env:USERPROFILE\Downloads\1cfcd8-CodeWalker30_dev46\CodeWalker30_dev46"
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$xmlPath = Join-Path $here "out\$Name.ycd.xml"
$outPath = Join-Path $here "out\$Name.ycd"

# UnsafeLoadFrom: a CodeWalker unzipped from a download keeps the internet zone mark, which LoadFrom refuses.
$asm = [Reflection.Assembly]::UnsafeLoadFrom((Join-Path $CodeWalker 'CodeWalker.Core.dll'))
$xmlMeta = $asm.GetType('CodeWalker.GameFiles.XmlMeta')
$doc = New-Object System.Xml.XmlDocument
$doc.Load($xmlPath)
$args1 = [object[]]::new(1)
$args1[0] = $doc.PSObject.BaseObject   # the bare XmlDocument: reflection does not unwrap PowerShell's wrapper
[byte[]]$bytes = $xmlMeta.GetMethod('GetYcdData').Invoke($null, $args1)
if (-not $bytes -or $bytes.Length -lt 16) { throw "CodeWalker returned no data for $xmlPath" }
[IO.File]::WriteAllBytes($outPath, $bytes)
$magic = [Text.Encoding]::ASCII.GetString($bytes, 0, 4)
$version = [BitConverter]::ToUInt32($bytes, 4)
Write-Output ("ycd_to_bin: wrote {0} ({1} bytes, {2} version {3})" -f $outPath, $bytes.Length, $magic, $version)
