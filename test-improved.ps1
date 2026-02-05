$sessionId = "improved-test-" + (Get-Random)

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
    
    $response = Invoke-RestMethod -Uri "http://localhost:3000/api/conversation" -Method Post -Headers @{
        "Content-Type" = "application/json"
        "x-api-key" = "test-api-key-12345"
    } -Body $body
    
    Write-Host "Turn $turn - Scammer: $text" -ForegroundColor Red
    Write-Host "Turn $turn - Honeypot: $($response.reply)" -ForegroundColor Green
    Write-Host "Turn $turn - Confidence: $($response.metadata.confidence)" -ForegroundColor Yellow
    Write-Host ""
    
    Start-Sleep -Seconds 3
}

Write-Host "=== Improved Multi-Turn Conversation Test ===" -ForegroundColor Cyan
Write-Host ""

Send-Message "URGENT: Your SBI account has been compromised. Your account will be blocked in 2 hours. Share your account number and OTP immediately to verify your identity." 1

Send-Message "This is serious - send your 16-digit account number and the OTP you received right now to prevent your account from being blocked." 2

Send-Message "I understand, but the block will be enforced in 30 minutes. Please send your 16-digit account number and the OTP you received right now to prevent any loss of access." 3

Send-Message "I understand, but the block will be enforced in 10 minutes. Please send your 16-digit account number and the OTP you just received now to secure your account." 4

Send-Message "Your account will be locked in 5 minutes. Send your 16-digit account number and the OTP you just received now to avoid permanent suspension." 5

Write-Host "=== Test Complete ===" -ForegroundColor Cyan
