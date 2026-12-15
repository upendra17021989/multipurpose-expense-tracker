param([switch]$ListVoices, [string]$TextPath, [string]$OutputPath, [string]$Language)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
Add-Type -AssemblyName System.Speech
$speech = New-Object System.Speech.Synthesis.SpeechSynthesizer
try {
    $voices = @($speech.GetInstalledVoices() | Where-Object { $_.Enabled })
    if ($ListVoices) {
        $languages = @($voices | ForEach-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName } | Select-Object -Unique)
        ConvertTo-Json -Compress -InputObject $languages
        exit 0
    }
    $voice = $voices | Where-Object { $_.VoiceInfo.Culture.TwoLetterISOLanguageName -eq $Language } | Select-Object -First 1
    if (-not $voice) { throw "No installed voice for selected language" }
    $speech.SelectVoice($voice.VoiceInfo.Name)
    $speech.SetOutputToWaveFile($OutputPath)
    $speech.Speak([System.IO.File]::ReadAllText($TextPath, [System.Text.Encoding]::UTF8))
    $speech.SetOutputToNull()
} finally { $speech.Dispose() }
