$ErrorActionPreference = "Stop"

$requiredCommands = @("node", "npm")
$failed = $false

foreach ($command in $requiredCommands) {
    if (Get-Command $command -ErrorAction SilentlyContinue) {
        Write-Output "[OK] $command available"
    } else {
        Write-Output "[FAIL] $command not found"
        $failed = $true
    }
}

if (-not (Test-Path ".env")) {
    Write-Output "[FAIL] .env not found. Copy .env.example to .env first."
    exit 1
}

$envMap = @{}
Get-Content ".env" | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]*)=(.*)$') {
        $envMap[$matches[1].Trim()] = $matches[2].Trim()
    }
}

$requiredVariables = @("INFLUXDB_URL", "INFLUXDB_TOKEN", "INFLUXDB_ORG", "INFLUXDB_BUCKET")
foreach ($key in $requiredVariables) {
    if ([string]::IsNullOrWhiteSpace($envMap[$key])) {
        Write-Output "[FAIL] $key is missing"
        $failed = $true
    } else {
        Write-Output "[OK] $key is set"
    }
}

if ($failed) {
    exit 1
}

try {
    $health = Invoke-RestMethod -Uri "$($envMap.INFLUXDB_URL)/health" -TimeoutSec 10
    if ($health.status -ne "pass") {
        throw "Health status is $($health.status)"
    }
    Write-Output "[OK] InfluxDB health pass (version $($health.version))"
} catch {
    Write-Output "[FAIL] InfluxDB health request failed: $($_.Exception.Message)"
    exit 1
}

try {
    $headers = @{ Authorization = "Token $($envMap.INFLUXDB_TOKEN)" }
    $org = [uri]::EscapeDataString($envMap.INFLUXDB_ORG)
    $bucket = [uri]::EscapeDataString($envMap.INFLUXDB_BUCKET)
    $result = Invoke-RestMethod -Uri "$($envMap.INFLUXDB_URL)/api/v2/buckets?org=$org&name=$bucket" -Headers $headers -TimeoutSec 10

    if ($result.buckets.Count -ne 1) {
        throw "Expected one matching bucket, found $($result.buckets.Count)"
    }

    $retentionSeconds = $result.buckets[0].retentionRules[0].everySeconds
    Write-Output "[OK] Token, organization, and bucket verified"
    Write-Output "[OK] Retention: $([math]::Round($retentionSeconds / 86400)) days"
} catch {
    Write-Output "[FAIL] InfluxDB authorization or bucket check failed: $($_.Exception.Message)"
    exit 1
}

Write-Output "Environment check passed."