[CmdletBinding(SupportsShouldProcess = $true, ConfirmImpact = 'High')]
param(
    [Parameter(Mandatory = $true)]
    [ValidateNotNullOrEmpty()]
    [string]$InputFile
)

$ErrorActionPreference = 'Stop'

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
