# AccessBridge AI — Automated Test Runner (Windows PowerShell)
# Runs backend pytest tests and frontend vitest tests.

[CmdletBinding()]
param()

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir
$BackendDir = Join-Path $ProjectRoot "backend"
$FrontendDir = Join-Path $ProjectRoot "frontend"

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "         AccessBridge AI — Test Runner                    " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# 1. Run Backend Tests
Write-Host "`n[1/2] Running Backend Tests (pytest)..." -ForegroundColor Yellow
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"
$PyCmd = if (Test-Path $VenvPython) { $VenvPython } else { "python" }

Push-Location $BackendDir
try {
    & $PyCmd -m pytest -v
    Write-Host "[OK] Backend tests passed successfully." -ForegroundColor Green
} catch {
    Write-Error "[FAIL] Backend tests encountered an error."
} finally {
    Pop-Location
}

# 2. Run Frontend Tests
Write-Host "`n[2/2] Running Frontend Tests (vitest)..." -ForegroundColor Yellow
Push-Location $FrontendDir
try {
    npm run test
    Write-Host "[OK] Frontend tests passed successfully." -ForegroundColor Green
} catch {
    Write-Error "[FAIL] Frontend tests encountered an error."
} finally {
    Pop-Location
}

Write-Host "`nAll test suites completed." -ForegroundColor Cyan
