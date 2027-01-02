param(
    [string]$ProjectRoot = "C:\Users\x\Desktop\TwoWords"
)

if (-not (Test-Path $ProjectRoot)) {
    Write-Error "Project path not found: $ProjectRoot"
    exit 1
}

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host " TwoWords Map API & Spatial Data Source Scanner" -ForegroundColor Cyan
Write-Host " Root: $ProjectRoot" -ForegroundColor DarkCyan
Write-Host "==========================================================" -ForegroundColor Cyan

$ExcludeDirs = @(
    "Library", "Temp", "Obj", "Build", "Builds", "Logs",
    "node_modules", ".git", ".vs", "__pycache__", "Backup_*"
)

$IncludeExts = @(
    "*.cs", "*.js", "*.jsx", "*.ts", "*.tsx", "*.cjs", "*.mjs",
    "*.py", "*.json", "*.env*", "*.yaml", "*.yml", "*.xml", "*.md"
)

$Signatures = [ordered]@{
    "Google Maps / 3D Tiles / Street View" = "(maps\.googleapis\.com|tile\.googleapis\.com|streetview|Google\.Maps|Google3DTiles|TwoWordsApiKeys|AIza[0-9A-Za-z\-_]{35})"
    "ARCore Geospatial API"                = "(ARCoreExtensions|GeospatialCreator|EarthManager|VpsAvailability|ARGeospatialAnchor)"
    "Cesium for Unity / Cesium Ion"        = "(CesiumForUnity|Cesium3DTileset|CesiumGeoreference|com\.cesium\.unity|api\.cesium\.com|ion\.cesium\.com)"
    "Mapbox SDK & Tiles"                   = "(api\.mapbox\.com|Mapbox\.Unity|mapboxgl|pk\.eyJ[A-Za-z0-9\-_]+|sk\.eyJ[A-Za-z0-9\-_]+)"
    "OpenStreetMap / Overpass / Nominatim" = "(openstreetmap\.org|overpass-api|nominatim\.openstreetmap|tile\.osm\.org)"
    "CARTO Basemaps"                       = "(basemaps\.cartocdn\.com|carto\.com)"
    "Esri / ArcGIS"                        = "(arcgis\.com|ArcGISMapsSDK)"
    "Leaflet / Deck.gl / MapLibre"         = "(leaflet|maplibre|deck\.gl|react-map-gl)"
    "Local / Custom GPS & Tile Endpoints"  = "(calibrate_gps|GeoCoordinateUtils|GeoLocationAnchor|MapTileManager|/api/fleet|/api/world|localhost:[0-9]+)"
}

Write-Host "`n[1/2] Checking Unity Package Manifest..." -ForegroundColor Yellow
$ManifestPath = Join-Path $ProjectRoot "Packages\manifest.json"
if (Test-Path $ManifestPath) {
    $ManifestMatches = Select-String -Path $ManifestPath -Pattern "(cesium|mapbox|arcore|maps|location|spatial|esri)" -AllMatches
    if ($ManifestMatches) {
        foreach ($m in $ManifestMatches) {
            Write-Host "  [MANIFEST] Line $($m.LineNumber): $($m.Line.Trim())" -ForegroundColor Green
        }
    } else {
        Write-Host "  No explicit map packages found in Packages\manifest.json." -ForegroundColor DarkGray
    }
} else {
    Write-Host "  Packages\manifest.json not found at root." -ForegroundColor DarkGray
}

Write-Host "`n[2/2] Scanning Source & Config Files..." -ForegroundColor Yellow

$Files = Get-ChildItem -Path $ProjectRoot -Recurse -File -Include $IncludeExts | Where-Object {
    $fullPath = $_.FullName
    $skip = $false
    foreach ($dir in $ExcludeDirs) {
        if ($fullPath -match "\\$dir(\\|$)") {
            $skip = $true
            break
        }
    }
    -not $skip
}

$Results = @()

foreach ($Provider in $Signatures.Keys) {
    $Pattern = $Signatures[$Provider]
    $MatchesFound = $Files | Select-String -Pattern $Pattern -CaseSensitive:$false

    if ($MatchesFound) {
        $UniqueFiles = $MatchesFound | Select-Object -ExpandProperty Path -Unique
        Write-Host "`n[+] DETECTED: $Provider ($($MatchesFound.Count) hits across $($UniqueFiles.Count) files)" -ForegroundColor Green

        foreach ($Hit in ($MatchesFound | Select-Object -First 8)) {
            $RelPath = $Hit.Path.Replace($ProjectRoot, "").TrimStart("\")
            $Snippet = $Hit.Line.Trim()
            if ($Snippet.Length -gt 110) { $Snippet = $Snippet.Substring(0, 107) + "..." }
            Write-Host "    - $RelPath [L$($Hit.LineNumber)]: $Snippet" -ForegroundColor Gray

            $Results += [PSCustomObject]@{
                Provider   = $Provider
                File       = $RelPath
                Line       = $Hit.LineNumber
                CodeSample = $Snippet
            }
        }
        if ($MatchesFound.Count -gt 8) {
            Write-Host "    ... and $($MatchesFound.Count - 8) more matches." -ForegroundColor DarkGray
        }
    }
}

Write-Host "`n==========================================================" -ForegroundColor Cyan
if ($Results.Count -eq 0) {
    Write-Host " Summary: No active external map APIs or SDK signatures found." -ForegroundColor Yellow
} else {
    $ReportPath = Join-Path $ProjectRoot "map_api_audit_report.csv"
    $Results | Export-Csv -Path $ReportPath -NoTypeInformation -Encoding UTF8
    Write-Host " Summary: Found $($Results.Count) sample references." -ForegroundColor Green
    Write-Host " Full CSV report saved to: $ReportPath" -ForegroundColor Cyan
}
Write-Host "==========================================================" -ForegroundColor Cyan
