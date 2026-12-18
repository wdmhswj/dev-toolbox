param(
    [string]$RemoteHost = "gcp-dev",
    [string]$RemoteDir = "/var/www/dev-toolbox",
    [string]$SiteUrl = "https://tools.yuanqiyuanluo.top"
)

$ErrorActionPreference = "Stop"

Write-Host "==> 1. Building production bundle..." -ForegroundColor Cyan
npm run build

Write-Host "==> 2. Packaging dist/..." -ForegroundColor Cyan
$tarFile = Join-Path $env:TEMP "dev-toolbox-dist.tar.gz"
if (Test-Path $tarFile) { Remove-Item $tarFile }
tar -czf $tarFile -C dist .

Write-Host "==> 3. Uploading to ${RemoteHost}..." -ForegroundColor Cyan
scp $tarFile "${RemoteHost}:/tmp/dev-toolbox-dist.tar.gz"

Write-Host "==> 4. Extracting on ${RemoteHost}:${RemoteDir}..." -ForegroundColor Cyan
ssh $RemoteHost "mkdir -p ${RemoteDir} && rm -rf ${RemoteDir}/* && tar -xzf /tmp/dev-toolbox-dist.tar.gz -C ${RemoteDir} && rm -f /tmp/dev-toolbox-dist.tar.gz"

Remove-Item $tarFile
Write-Host "==> Done! Live at ${SiteUrl}" -ForegroundColor Green
