$sessionId = "conv-repro-" + (Get-Random)
$messages = @(
    "URGENT: Your SBI account has been compromised. Your account will be blocked in 2 hours. Share your account number and OTP immediately to verify your identity."
)

function Send-Message {
    param($text, $turn)
    
    $body = @{
        sessionId = $sessionId
        message = @{
            text = $text
            timestamp = (Get-Date).ToFileTimeUtc()
            sender = "user"
        }
        metadata = @{
            channel = "whatsapp"
            language = "english"
            locale = "en-IN"
        }
    } | ConvertTo-Json -Depth 10
    
    try {
        $response = Invoke-RestMethod -Uri "http://localhost:3000/api/conversation" -Method Post -Headers @{
            "Content-Type" = "application/json"
            "x-api-key" = "test-api-key-12345"
        } -Body $body -ErrorAction Stop
        
        Write-Host "Turn $turn" -ForegroundColor Cyan
        Write-Host "Scammer: $text" -ForegroundColor Red
        Write-Host "Honeypot: $($response.reply)" -ForegroundColor Green
        
        Write-Host "--- Full Response JSON ---" -ForegroundColor Gray
        $response | ConvertTo-Json -Depth 5 | Write-Host
        Write-Host "--------------------------" -ForegroundColor Gray
        
    } catch {
        Write-Host "Error: $_" -ForegroundColor Red
        if ($_.Exception.Response) {
            $stream = $_.Exception.Response.GetResponseStream()
            $reader = New-Object System.IO.StreamReader($stream)
            Write-Host "Response Body: $($reader.ReadToEnd())" -ForegroundColor Red
        }
    }
}

Write-Host "=== API Structure Verification Test ===" -ForegroundColor Cyan
Write-Host ""

Send-Message $messages[0] 1
