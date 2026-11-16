# AccessBridge AI — Local Development Runner (Windows PowerShell)
# Starts FastAPI backend (port 8000) and Vite frontend (port 5173) concurrently.

[CmdletBinding()]
param(
    [string]$BackendPort = "8000",
    [string]$FrontendPort = "5173"
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent $ScriptDir

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "       AccessBridge AI — Local Development Runner         " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "Project Root: $ProjectRoot"

# 1. Check Python
$PythonCmd = $null
if (Get-Command python -ErrorAction SilentlyContinue) {
    $PythonCmd = "python"
} elseif (Get-Command py -ErrorAction SilentlyContinue) {
    $PythonCmd = "py -3"
} else {
    Write-Error "Python 3.10+ was not found in PATH. Please install Python from https://www.python.org/"
    exit 1
}

$PythonVersion = & $PythonCmd --version
Write-Host "[OK] Detected Python: $PythonVersion" -ForegroundColor Green

# 2. Check Node.js
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Error "Node.js 18+ was not found in PATH. Please install Node.js from https://nodejs.org/"
    exit 1
}

$NodeVersion = & node --version
Write-Host "[OK] Detected Node.js: $NodeVersion" -ForegroundColor Green

# 3. Check / Select Python Environment for Backend
$BackendDir = Join-Path $ProjectRoot "backend"
$VenvPython = Join-Path $BackendDir ".venv\Scripts\python.exe"

if (Test-Path $VenvPython) {
    $ActivePython = $VenvPython
    Write-Host "[OK] Using backend virtual environment: $VenvPython" -ForegroundColor Green
} else {
    $ActivePython = $PythonCmd
    Write-Host "[!] No .venv found in backend. Using system Python: $PythonCmd" -ForegroundColor Yellow
    Write-Host "    Tip: Create a virtual environment using: cd backend; python -m venv .venv; .venv\Scripts\pip install -r requirements.txt"
}

# 4. Check Frontend Dependencies
$FrontendDir = Join-Path $ProjectRoot "frontend"
$NodeModules = Join-Path $FrontendDir "node_modules"

if (-not (Test-Path $NodeModules)) {
    Write-Host "[!] node_modules missing in frontend. Installing dependencies..." -ForegroundColor Yellow
    Push-Location $FrontendDir
    npm install
    Pop-Location
}

# 5. Launch Backend and Frontend Concurrently
Write-Host "`nStarting services..." -ForegroundColor Cyan
Write-Host "Backend API: http://127.0.0.1:$BackendPort (Docs: http://127.0.0.1:$BackendPort/docs)" -ForegroundColor Yellow
Write-Host "Frontend UI: http://127.0.0.1:$FrontendPort" -ForegroundColor Yellow
Write-Host "Press Ctrl+C to stop both processes cleanly.`n" -ForegroundColor DarkGray

$BackendJob = Start-Job -ScriptBlock {
    param($Dir, $Py, $Port)
    Set-Location $Dir
    & $Py -m uvicorn app.main:app --reload --host 127.0.0.1 --port $Port
} -ArgumentList $BackendDir, $ActivePython, $BackendPort

$FrontendJob = Start-Job -ScriptBlock {
    param($Dir, $Port)
    Set-Location $Dir
    npm run dev -- --port $Port --host 127.0.0.1
} -ArgumentList $FrontendDir, $FrontendPort

try {
    while ($true) {
        # Receive and display backend job logs
        $BackendLogs = Receive-Job -Job $BackendJob
        if ($BackendLogs) {
            foreach ($line in $BackendLogs) {
                Write-Host "[backend] $line" -ForegroundColor DarkCyan
            }
        }

        # Receive and display frontend job logs
        $FrontendLogs = Receive-Job -Job $FrontendJob
        if ($FrontendLogs) {
            foreach ($line in $FrontendLogs) {
                Write-Host "[frontend] $line" -ForegroundColor DarkGreen
            }
        }

        # Check if either job failed unexpectedly
        if ($BackendJob.State -eq "Failed") {
            Write-Error "[backend] Process failed unexpectedly."
            break
        }
        if ($FrontendJob.State -eq "Failed") {
            Write-Error "[frontend] Process failed unexpectedly."
            break
        }

        Start-Sleep -Milliseconds 500
    }
} finally {
    Write-Host "`nStopping services..." -ForegroundColor Yellow
    Stop-Job -Job $BackendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $BackendJob -ErrorAction SilentlyContinue
    Stop-Job -Job $FrontendJob -ErrorAction SilentlyContinue
    Remove-Job -Job $FrontendJob -ErrorAction SilentlyContinue
    Write-Host "All processes cleanly stopped." -ForegroundColor Green
}
