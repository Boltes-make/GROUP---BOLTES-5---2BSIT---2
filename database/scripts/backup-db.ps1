[CmdletBinding()]
param(
    [string]$DatabaseUrl = $env:DATABASE_URL,
    [string]$BackupDirectory = (Join-Path $PSScriptRoot '..\backups')
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$OutputFile
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
    throw 'Set DATABASE_URL before creating a database backup.'
}

$pgDump = Get-Command pg_dump -ErrorAction Stop
$pgRestore = Get-Command pg_restore -ErrorAction Stop

if (-not (Test-Path -LiteralPath $BackupDirectory -PathType Container)) {
    New-Item -ItemType Directory -Path $BackupDirectory -Force | Out-Null
}

$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupPath = Join-Path $BackupDirectory "hope-db-$timestamp.dump"
if (Test-Path -LiteralPath $backupPath) {
    throw "Backup already exists and will not be overwritten: $backupPath"
}

& $pgDump.Source --format=custom --no-owner "--file=$backupPath" "--dbname=$DatabaseUrl"
if ($LASTEXITCODE -ne 0) {
    if (Test-Path -LiteralPath $backupPath -PathType Leaf) {
        Remove-Item -LiteralPath $backupPath -Force
    }
    throw "pg_dump failed with exit code $LASTEXITCODE."
}

if (-not (Test-Path -LiteralPath $backupPath -PathType Leaf) -or (Get-Item -LiteralPath $backupPath).Length -eq 0) {
    throw 'pg_dump did not produce a non-empty backup file.'
}

& $pgRestore.Source --list $backupPath *> $null
if ($LASTEXITCODE -ne 0) {
    throw "pg_restore could not read the backup archive (exit code $LASTEXITCODE)."
}

Write-Output "Backup verified: $backupPath"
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
