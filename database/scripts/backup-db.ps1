[CmdletBinding()]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$OutputFile
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($env:DATABASE_URL)) {
    throw 'Set DATABASE_URL to the database connection string before running this backup.'
}

if (-not (Get-Command pg_dump -ErrorAction SilentlyContinue)) {
    throw 'pg_dump was not found on PATH. Install PostgreSQL client tools first.'
}

$fullOutputPath = [System.IO.Path]::GetFullPath($OutputFile)
$outputDirectory = Split-Path -Parent $fullOutputPath
if (-not (Test-Path -LiteralPath $outputDirectory -PathType Container)) {
    throw "Backup directory does not exist: $outputDirectory"
}
if (Test-Path -LiteralPath $fullOutputPath) {
    throw "Backup file already exists; choose a new path: $fullOutputPath"
}

& pg_dump --format=custom --no-owner --file $fullOutputPath $env:DATABASE_URL
if ($LASTEXITCODE -ne 0) {
    throw "pg_dump failed with exit code $LASTEXITCODE."
}

Write-Output "Database backup created: $fullOutputPath"
