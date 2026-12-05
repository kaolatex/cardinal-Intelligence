<#
.SYNOPSIS
    Setup script for Raphael (RC-1) BROCA-BRIDGE model on Ollama (Windows PowerShell).

.DESCRIPTION
    1. Checks if Ollama CLI is installed.
    2. Checks/configures OLLAMA_MODELS storage path (recommends Drive D to protect Drive C space).
    3. Downloads the .gguf file from Hugging Face if missing from models/.
    4. Builds the custom Ollama model `raphael-broca` from `models/Modelfile.raphael`.

.EXAMPLE
    .\scripts\setup_ollama.ps1 -HfRepoId "kaolatex/raphael-broca-openthaigpt-7b-gguf" -OllamaModelsDir "D:\OllamaModels"
#>

[CmdletBinding()]
param(
    [string]$HfRepoId = $env:HF_REPO_ID,
    [string]$GgufFilename = $(if ($env:GGUF_FILENAME) { $env:GGUF_FILENAME } else { "raphael-broca-openthaigpt-7b-q4_k_m.gguf" }),
    [string]$ModelName = $(if ($env:OLLAMA_MODEL) { $env:OLLAMA_MODEL } else { "raphael-broca" }),
    [string]$OllamaModelsDir = $env:OLLAMA_MODELS,
    [switch]$SkipDownload
)

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ModelsDir = Join-Path $ProjectRoot "models"
$ModelfilePath = Join-Path $ModelsDir "Modelfile.raphael"
$GgufPath = Join-Path $ModelsDir $GgufFilename
$VenvPython = Join-Path $ProjectRoot ".venv\Scripts\python.exe"

Write-Host ""
Write-Host "============================================================" -ForegroundColor White
Write-Host "  RAPHAEL (RC-1) // BROCA-BRIDGE OLLAMA SETUP (WINDOWS)" -ForegroundColor White
Write-Host "============================================================" -ForegroundColor White
Write-Host "Project Root : $ProjectRoot" -ForegroundColor Gray
Write-Host "Modelfile    : $ModelfilePath" -ForegroundColor Gray
Write-Host "Target GGUF  : $GgufPath" -ForegroundColor Gray
Write-Host "Target Model : $ModelName" -ForegroundColor Gray
Write-Host ""

# ------------------------------------------------------------------------------
# 1. Check Ollama installation
# ------------------------------------------------------------------------------
Write-Host "[1/4] Checking Ollama installation..." -ForegroundColor Cyan
$ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
if (-not $ollamaCmd) {
    Write-Host "[ERROR] Ollama is not installed or not in PATH." -ForegroundColor Red
    Write-Host "Install Ollama for Windows via one of these methods:" -ForegroundColor Yellow
    Write-Host "  1) winget install Ollama.Ollama"
    Write-Host "  2) Download installer: https://ollama.com/download/windows"
    Write-Host "After installing, restart PowerShell and re-run this script."
    exit 1
}

$ollamaVersion = (& ollama --version 2>&1) -join " "
Write-Host "[OK] Found Ollama: $ollamaVersion" -ForegroundColor Green

# ------------------------------------------------------------------------------
# 2. Check / Configure OLLAMA_MODELS (Drive C vs Drive D warning)
# ------------------------------------------------------------------------------
Write-Host ""
Write-Host "[2/4] Checking OLLAMA_MODELS storage location..." -ForegroundColor Cyan
if ($OllamaModelsDir) {
    if (-not (Test-Path $OllamaModelsDir)) {
        New-Item -ItemType Directory -Path $OllamaModelsDir -Force | Out-Null
    }
    $env:OLLAMA_MODELS = $OllamaModelsDir
    Write-Host "[OK] OLLAMA_MODELS for this session set to: $OllamaModelsDir" -ForegroundColor Green
    Write-Host "     To make this permanent for the Ollama Windows app, run:" -ForegroundColor DarkGray
    Write-Host "     [Environment]::SetEnvironmentVariable('OLLAMA_MODELS', '$OllamaModelsDir', 'User')" -ForegroundColor Gray
    Write-Host "     (Then quit & relaunch Ollama from the system tray so the daemon picks it up.)" -ForegroundColor DarkGray
} else {
    $cDrive = Get-PSDrive C -ErrorAction SilentlyContinue
    $dDrive = Get-PSDrive D -ErrorAction SilentlyContinue
    if ($cDrive) {
        $cFreeGB = [math]::Round($cDrive.Free / 1GB, 1)
        Write-Host "[INFO] OLLAMA_MODELS is not set (defaults to C:\Users\$env:USERNAME\.ollama\models)." -ForegroundColor Yellow
        Write-Host "       Drive C free space: $cFreeGB GB" -ForegroundColor Yellow
        if ($dDrive) {
            $dFreeGB = [math]::Round($dDrive.Free / 1GB, 1)
            Write-Host "       Drive D free space: $dFreeGB GB" -ForegroundColor Gray
            Write-Host "       Tip: To store models on Drive D (avoid filling Drive C), run:" -ForegroundColor Gray
            Write-Host "       [Environment]::SetEnvironmentVariable('OLLAMA_MODELS', 'D:\OllamaModels', 'User')" -ForegroundColor White
            Write-Host "       Then restart Ollama before running this script with -OllamaModelsDir 'D:\OllamaModels'." -ForegroundColor Gray
        }
    }
}

# ------------------------------------------------------------------------------
# 3. Ensure GGUF model file exists in models/
# ------------------------------------------------------------------------------
Write-Host ""
Write-Host "[3/4] Checking GGUF weights file..." -ForegroundColor Cyan
if (-not (Test-Path $ModelsDir)) {
    New-Item -ItemType Directory -Path $ModelsDir -Force | Out-Null
}

if (-not (Test-Path $ModelfilePath)) {
    Write-Host "[ERROR] Missing Modelfile at: $ModelfilePath" -ForegroundColor Red
    exit 1
}

if (Test-Path $GgufPath) {
    $sizeGB = [math]::Round((Get-Item $GgufPath).Length / 1GB, 2)
    Write-Host "[OK] Found GGUF file: $GgufPath ($sizeGB GB)" -ForegroundColor Green
} elseif ($SkipDownload) {
    Write-Host "[ERROR] GGUF file not found at $GgufPath and -SkipDownload was set." -ForegroundColor Red
    exit 1
} elseif ([string]::IsNullOrWhiteSpace($HfRepoId)) {
    Write-Host "[ERROR] GGUF file not found at: $GgufPath" -ForegroundColor Red
    Write-Host "Either:" -ForegroundColor Yellow
    Write-Host "  A) Copy '$GgufFilename' manually into '$ModelsDir'"
    Write-Host "  B) Re-run with Hugging Face repo ID:"
    Write-Host "     .\scripts\setup_ollama.ps1 -HfRepoId 'username/repo-name' -GgufFilename '$GgufFilename'"
    Write-Host "     (Or set `$env:HF_REPO_ID and `$env:GGUF_FILENAME before running.)"
    exit 1
} else {
    Write-Host "[INFO] Downloading '$GgufFilename' from Hugging Face repo '$HfRepoId'..." -ForegroundColor Cyan
    if (Test-Path $VenvPython) {
        & $VenvPython -c "
from huggingface_hub import hf_hub_download
path = hf_hub_download(
    repo_id=r'''$HfRepoId''',
    filename=r'''$GgufFilename''',
    local_dir=r'''$ModelsDir''',
)
print('Downloaded to:', path)
"
        if ($LASTEXITCODE -ne 0) {
            Write-Host "[ERROR] Failed to download from Hugging Face via huggingface_hub." -ForegroundColor Red
            exit 1
        }
    } else {
        $hfUrl = "https://huggingface.co/$HfRepoId/resolve/main/$GgufFilename?download=true"
        Write-Host "[INFO] .venv Python not found; falling back to direct HTTP download: $hfUrl" -ForegroundColor Yellow
        Invoke-WebRequest -Uri $hfUrl -OutFile $GgufPath
    }

    if (-not (Test-Path $GgufPath)) {
        Write-Host "[ERROR] Download finished but '$GgufPath' was not found." -ForegroundColor Red
        exit 1
    }
    $sizeGB = [math]::Round((Get-Item $GgufPath).Length / 1GB, 2)
    Write-Host "[OK] Downloaded GGUF successfully ($sizeGB GB)" -ForegroundColor Green
}

# ------------------------------------------------------------------------------
# 4. Create Ollama model from models/Modelfile.raphael
# ------------------------------------------------------------------------------
Write-Host ""
Write-Host "[4/4] Creating Ollama model '$ModelName'..." -ForegroundColor Cyan

# Verify Ollama daemon is reachable
$ollamaBase = if ($env:OLLAMA_BASE_URL) { $env:OLLAMA_BASE_URL.TrimEnd("/") } else { "http://localhost:11434" }
try {
    $null = Invoke-RestMethod -Uri "$ollamaBase/api/tags" -Method Get -TimeoutSec 5
} catch {
    Write-Host "[WARN] Ollama daemon does not appear to be running at $ollamaBase." -ForegroundColor Yellow
    Write-Host "       Please launch the Ollama app (or run 'ollama serve' in another terminal) and retry." -ForegroundColor Yellow
    exit 1
}

Push-Location $ProjectRoot
try {
    & ollama create $ModelName -f "models/Modelfile.raphael"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[ERROR] 'ollama create $ModelName' failed with exit code $LASTEXITCODE." -ForegroundColor Red
        exit $LASTEXITCODE
    }
} finally {
    Pop-Location
}

Write-Host ""
Write-Host "[SUCCESS] Model '$ModelName' is ready in Ollama!" -ForegroundColor Green
Write-Host "Next steps:" -ForegroundColor White
Write-Host "  1) Start Raphael Server : .\.venv\Scripts\python.exe -m uvicorn rc1.server:app --host 0.0.0.0 --port 8000 --reload"
Write-Host "  2) Run Thai stream test : .\.venv\Scripts\python.exe scripts\test_broca.py"
Write-Host ""
