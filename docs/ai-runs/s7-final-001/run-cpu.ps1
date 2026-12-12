$ErrorActionPreference = 'Stop'
$cpuOutputRoot = Join-Path (Get-Location) 'docs/ai-runs/s7-final-001/cpu'
foreach ($cpuCharacter in @('mage', 'scientist', 'hunter')) {
    for ($cpuRun = 1; $cpuRun -le 5; $cpuRun++) {
        $env:AI_BENCH_CHARACTER = $cpuCharacter
        $env:AI_BENCH_ORDER = if ($cpuRun % 2 -eq 0) { 'baseline-first' } else { 'current-first' }
        $cpuStem = Join-Path $cpuOutputRoot ($cpuCharacter + '-' + $cpuRun)
        if (Test-Path -LiteralPath ($cpuStem + '.json')) { throw ('Refusing to overwrite CPU receipt ' + $cpuStem) }
        $env:AI_BENCH_OUTPUT = $cpuStem + '.json'
        Write-Output ('CPU ' + $cpuCharacter + ' ' + $cpuRun + '/5 ' + $env:AI_BENCH_ORDER)
        node scripts/benchmark-ai.mjs scripts/fixtures/ai-baseline-8263adf.cjs > ($cpuStem + '.log')
        if ($LASTEXITCODE -ne 0) { throw ('CPU benchmark failed: ' + $cpuStem) }
    }
}
