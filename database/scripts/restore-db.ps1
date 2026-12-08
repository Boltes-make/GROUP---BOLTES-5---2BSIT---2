[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupPath,
    [string]$DatabaseUrl = $env:RESTORE_DATABASE_URL
    [ValidateNotNullOrEmpty()]
    [string]$InputFile
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($DatabaseUrl)) {
    throw 'Set RESTORE_DATABASE_URL to an isolated restore target.'
}

$resolvedBackupPath = (Resolve-Path -LiteralPath $BackupPath -ErrorAction Stop).Path
$pgRestore = Get-Command pg_restore -ErrorAction Stop
& $pgRestore.Source --list $resolvedBackupPath *> $null
if ($LASTEXITCODE -ne 0) {
    throw "The backup archive is invalid or unreadable (exit code $LASTEXITCODE)."
}

$target = 'restore database target'
try {
    $target = ([Uri]$DatabaseUrl).DnsSafeHost
} catch {
    $target = 'restore database target'
}

if ($PSCmdlet.ShouldProcess($target, "Replace database objects from $resolvedBackupPath")) {
    & $pgRestore.Source --clean --if-exists --exit-on-error --no-owner "--dbname=$DatabaseUrl" $resolvedBackupPath
    if ($LASTEXITCODE -ne 0) {
        throw "pg_restore failed with exit code $LASTEXITCODE."
    }

    Write-Output 'Restore completed successfully.'
if ([string]::IsNullOrWhiteSpace($env:DATABASE_URL)) {
    throw 'Set DATABASE_URL to the target database connection string before running this restore.'
}

if (-not (Get-Command pg_restore -ErrorAction SilentlyContinue)) {
    throw 'pg_restore was not found on PATH. Install PostgreSQL client tools first.'
}

$fullInputPath = [System.IO.Path]::GetFullPath($InputFile)
if (-not (Test-Path -LiteralPath $fullInputPath -PathType Leaf)) {
    throw "Backup file does not exist: $fullInputPath"
}

& pg_restore --list $fullInputPath | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw "The backup archive could not be read (pg_restore exit code $LASTEXITCODE)."
}

if ($PSCmdlet.ShouldProcess('DATABASE_URL target', "restore from $fullInputPath")) {
    & pg_restore --exit-on-error --clean --if-exists --no-owner --dbname $env:DATABASE_URL $fullInputPath
    if ($LASTEXITCODE -ne 0) {
        throw "pg_restore failed with exit code $LASTEXITCODE."
    }
}
