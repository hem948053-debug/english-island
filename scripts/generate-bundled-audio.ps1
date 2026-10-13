$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$audioDirectory = Join-Path (Split-Path $PSScriptRoot -Parent) 'public/audio/en'
New-Item -ItemType Directory -Path $audioDirectory -Force | Out-Null
$synthesizer = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
  $englishVoice = $synthesizer.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'en-US' } | Select-Object -First 1
  if (-not $englishVoice) { throw 'An installed en-US Windows voice is required.' }
  $synthesizer.SelectVoice($englishVoice.VoiceInfo.Name)
  $synthesizer.Rate = -2
  $format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(22050, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $forms = [ordered]@{ cat = 'cats'; dog = 'dogs'; bird = 'birds'; fish = 'fish'; rabbit = 'rabbits' }
  foreach ($word in $forms.Keys) {
    foreach ($phrase in @($word, "This is a $word.", "I like $($forms[$word]).", "I have a $word.")) {
      $filename = ($phrase.ToLowerInvariant().TrimEnd('.').Replace(' ', '-')) + '.wav'
      $synthesizer.SetOutputToWaveFile((Join-Path $audioDirectory $filename), $format)
      $synthesizer.Speak($phrase)
      $synthesizer.SetOutputToNull()
    }
  }
  Write-Output "Generated 20 complete word/sentence recordings using $($englishVoice.VoiceInfo.Name)."
} finally { $synthesizer.Dispose() }
