[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory = $true)]
    [string]$BackupPath,
    [string]$DatabaseUrl = $env:RESTORE_DATABASE_URL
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
    & $pgRestore.Source --clean --if-exists --exit-on-error --no-owner --no-acl "--dbname=$DatabaseUrl" $resolvedBackupPath
    if ($LASTEXITCODE -ne 0) {
        throw "pg_restore failed with exit code $LASTEXITCODE."
    }

    Write-Output 'Restore completed successfully.'
}
