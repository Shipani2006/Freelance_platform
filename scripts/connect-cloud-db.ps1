# Connects the Vercel deployment to a cloud MySQL database (e.g. Aiven), loads the demo data, and redeploys.
# Run from the repository root:   powershell -ExecutionPolicy Bypass -File scripts\connect-cloud-db.ps1
# You type the connection details here; nothing is written to disk and nothing is printed back.
# Order: check answers -> load data into the cloud DB (proves the details work) -> save them to Vercel -> redeploy.

# 'Continue': Windows PowerShell turns any stderr output of npx/vercel/npm into an error record, and
# with 'Stop' even normal progress messages would abort the script. Failures are checked explicitly.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)

function Read-Checked($prompt, $pattern, $hint, $default) {
  while ($true) {
    $v = (Read-Host $prompt).Trim().Trim('"')
    if (-not $v -and $default) { return $default }
    if ($v -match $pattern) { return $v }
    Write-Host "  That doesn't look right: $hint" -ForegroundColor Yellow
  }
}

Write-Host ''
Write-Host 'Cloud MySQL connection details (from the Aiven service overview page)' -ForegroundColor Cyan
Write-Host 'Type each value and press Enter.' -ForegroundColor Cyan
$dbHost = Read-Checked '1/5 Host (e.g. mysql-xxxx.aivencloud.com)' '^[A-Za-z0-9.-]+\.[A-Za-z]{2,}$' 'the host name, like mysql-51d883b-xxxx.aivencloud.com (no C:\ path)'
$dbPort = Read-Checked '2/5 Port (e.g. 12416)' '^\d{2,5}$' 'a number, like 12416'
$dbUser = Read-Checked '3/5 User [press Enter for avnadmin]' '^[A-Za-z_][A-Za-z0-9_.-]*$' 'a user name, like avnadmin (not a number)' 'avnadmin'
while ($true) {
  $secure = Read-Host '4/5 Password (hidden while you type)' -AsSecureString
  $dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  if ($dbPassword.Length -ge 8) { break }
  Write-Host '  That is too short for an Aiven password. Copy it from the Aiven page (eye icon) and paste it here (right-click pastes).' -ForegroundColor Yellow
}
while ($true) {
  $caPath = Read-Checked '5/5 Path to the CA certificate (e.g. C:\Users\Hp\Downloads\ca.pem)' '\.(pem|crt)$' 'the full path of the downloaded ca.pem file'
  if (Test-Path $caPath) { break }
  Write-Host "  File not found: $caPath. Check the name in your Downloads folder (it may be 'ca (1).pem')." -ForegroundColor Yellow
}
$ca = Get-Content $caPath -Raw
if ($ca -notmatch 'BEGIN CERTIFICATE') { throw "$caPath is not a certificate file. Download the CA certificate again from Aiven." }

# 1. Create the tables and load the demo data into the cloud database (also proves the details work)
Write-Host ''
Write-Host 'Loading schema and demo data into the cloud database (takes a minute or two)...' -ForegroundColor Cyan
$env:DB_HOST = $dbHost; $env:DB_PORT = $dbPort; $env:DB_USER = $dbUser; $env:DB_PASSWORD = $dbPassword
$env:DB_SSL = 'true'; $env:DB_SSL_CA = $ca
try {
  npm run db:setup 2>&1 | ForEach-Object { "$_" } | Where-Object { $_ -notmatch '^npm (error|warn)' } | Out-Host
  $setupFailed = $LASTEXITCODE -ne 0
} finally {
  foreach ($n in 'DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_SSL', 'DB_SSL_CA') { Remove-Item "env:$n" -ErrorAction SilentlyContinue }
}
if ($setupFailed) {
  Write-Host ''
  Write-Host 'Could not load the database (see the message above). Nothing was changed in Vercel.' -ForegroundColor Red
  Write-Host 'Common causes: wrong password, or the Aiven service is not Running yet.' -ForegroundColor Red
  exit 1
}

# 2. Vercel login (the CLI prints a link to approve in the browser if needed)
Write-Host ''
Write-Host 'Checking Vercel login...' -ForegroundColor Cyan
$who = (npx --yes vercel@latest whoami 2>&1 | Out-String)
if ($who -notmatch 'shipani2006') {
  if ($who -notmatch 'Logged out|not logged') {
    Write-Host 'Logged in as a different Vercel account; logging out first.' -ForegroundColor Yellow
    npx --yes vercel@latest logout 2>&1 | Out-Null
  }
  Write-Host 'Open the link below and approve the login with the shipani2006 Vercel account.' -ForegroundColor Yellow
  npx --yes vercel@latest login 2>&1 | ForEach-Object { "$_" } | Where-Object { $_ -match 'http|Logged|code' } | Out-Host
  $who = (npx --yes vercel@latest whoami 2>&1 | Out-String)
  if ($who -notmatch 'shipani2006') { throw 'Vercel login did not complete as shipani2006. Run the script again.' }
}

# 3. Save the database settings to the Vercel project (Production), overwriting old values
function Set-VercelEnv($name, $value) {
  Write-Host "  setting $name"
  $out = ($value | npx --yes vercel@latest env add $name --environment production --force --sensitive --yes 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0 -or $out -match '"status": "error"|Error:') {
    Write-Host ($out -split "`n" | Where-Object { $_ -match 'message|Error' } | Select-Object -First 3 | Out-String) -ForegroundColor Red
    throw "Could not set $name in Vercel (see the message above)."
  }
}
Write-Host ''
Write-Host 'Saving database settings to Vercel...' -ForegroundColor Cyan
Set-VercelEnv 'DB_HOST' $dbHost
Set-VercelEnv 'DB_PORT' $dbPort
Set-VercelEnv 'DB_USER' $dbUser
Set-VercelEnv 'DB_PASSWORD' $dbPassword
Set-VercelEnv 'DB_SSL_CA' $ca
Set-VercelEnv 'DB_SSL' 'true'
Set-VercelEnv 'DB_NAME' 'freelance_marketplace'
$dbPassword = $null

# 4. Redeploy so the new settings take effect
Write-Host ''
Write-Host 'Redeploying to Vercel (about a minute)...' -ForegroundColor Cyan
$deploy = (npx --yes vercel@latest deploy --prod --yes 2>&1 | Out-String)
if ($deploy -match 'Production URL: (\S+)') { Write-Host "  Live at $($Matches[1].TrimEnd('",'))" }
elseif ($LASTEXITCODE -ne 0) { Write-Host ($deploy -split "`n" | Select-Object -Last 15 | Out-String) -ForegroundColor Red; throw 'Redeploy failed (see above).' }

Write-Host ''
Write-Host 'Done. Open https://freelancehub-tan-five.vercel.app and use the demo buttons on the login page.' -ForegroundColor Green
