# Connects the Vercel deployment to a cloud MySQL database (e.g. Aiven), loads the demo data, and redeploys.
# Run from the repository root:   powershell -ExecutionPolicy Bypass -File scripts\connect-cloud-db.ps1
# You type the connection details here; nothing is written to disk and nothing is printed back.

# 'Continue': Windows PowerShell turns any stderr output of npx/vercel/npm into an error record, and
# with 'Stop' even normal progress messages would abort the script. Failures are checked explicitly.
$ErrorActionPreference = 'Continue'
Set-Location (Split-Path $PSScriptRoot -Parent)

Write-Host ''
Write-Host 'Cloud MySQL connection details (from the Aiven service overview page)' -ForegroundColor Cyan
$dbHost = Read-Host 'Host (e.g. mysql-xxxx.aivencloud.com)'
$dbPort = Read-Host 'Port'
$dbUser = Read-Host 'User [avnadmin]'
if (-not $dbUser) { $dbUser = 'avnadmin' }
$secure = Read-Host 'Password' -AsSecureString
$dbPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
$caPath = Read-Host 'Path to the downloaded CA certificate (ca.pem)'
$caPath = $caPath.Trim('"')
if (-not (Test-Path $caPath)) { throw "CA certificate not found: $caPath" }
$ca = Get-Content $caPath -Raw

# 1. Vercel login (the CLI prints a link to approve in the browser if needed)
Write-Host ''
Write-Host 'Checking Vercel login...' -ForegroundColor Cyan
$who = (npx --yes vercel@latest whoami 2>&1 | Out-String)
if ($who -match 'Logged out|not logged|Error') {
  Write-Host 'Open the link below and approve the login with the shipani2006 Vercel account.' -ForegroundColor Yellow
  npx --yes vercel@latest login 2>&1 | Out-Host
}

# 2. Save the database settings to the Vercel project (Production)
function Set-VercelEnv($name, $value) {
  Write-Host "  setting $name"
  npx --yes vercel@latest env rm $name production --yes 2>&1 | Out-Null
  $out = ($value | npx --yes vercel@latest env add $name production 2>&1 | Out-String)
  if ($LASTEXITCODE -ne 0 -or $out -match '"status": "error"|Error:') {
    Write-Host ($out -split "`n" | Where-Object { $_ -match 'message|Error' } | Select-Object -First 3 | Out-String) -ForegroundColor Red
    throw "Could not set $name in Vercel (see the message above)."
  }
}
$who = (npx --yes vercel@latest whoami 2>&1 | Out-String)
if ($who -notmatch 'shipani2006') {
  throw "The Vercel CLI here is logged in as a different account. Run: npx vercel logout, then run this script again and approve the login with the shipani2006 account."
}
Write-Host ''
Write-Host 'Saving database settings to Vercel...' -ForegroundColor Cyan
Set-VercelEnv 'DB_HOST' $dbHost
Set-VercelEnv 'DB_PORT' $dbPort
Set-VercelEnv 'DB_USER' $dbUser
Set-VercelEnv 'DB_PASSWORD' $dbPassword
Set-VercelEnv 'DB_SSL_CA' $ca

# 3. Create the tables and load the demo data into the cloud database
Write-Host ''
Write-Host 'Loading schema and demo data into the cloud database (takes a minute)...' -ForegroundColor Cyan
$env:DB_HOST = $dbHost; $env:DB_PORT = $dbPort; $env:DB_USER = $dbUser; $env:DB_PASSWORD = $dbPassword
$env:DB_SSL = 'true'; $env:DB_SSL_CA = $ca
try {
  npm run db:setup
  if ($LASTEXITCODE -ne 0) { throw 'Database setup failed (see the message above).' }
} finally {
  foreach ($n in 'DB_HOST', 'DB_PORT', 'DB_USER', 'DB_PASSWORD', 'DB_SSL', 'DB_SSL_CA') { Remove-Item "env:$n" -ErrorAction SilentlyContinue }
  $dbPassword = $null
}

# 4. Redeploy so the new settings take effect
Write-Host ''
Write-Host 'Redeploying to Vercel...' -ForegroundColor Cyan
npx --yes vercel@latest deploy --prod --yes 2>&1 | Select-String -Pattern 'Production URL|Error' | Out-Host

Write-Host ''
Write-Host 'Done. Open https://freelancehub-tan-five.vercel.app and use the demo buttons on the login page.' -ForegroundColor Green
