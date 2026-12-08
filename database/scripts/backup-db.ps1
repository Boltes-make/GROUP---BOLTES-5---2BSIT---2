[CmdletBinding()]
param(
    [string]$DatabaseUrl = $env:DATABASE_URL,
    [string]$BackupDirectory = (Join-Path $PSScriptRoot '..\backups')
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

& $pgDump.Source --format=custom --no-owner --no-acl "--file=$backupPath" "--dbname=$DatabaseUrl"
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
