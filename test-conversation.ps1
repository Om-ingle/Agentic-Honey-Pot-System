$sessionId = "conv-test-" + (Get-Random)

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
    Write-Host ""
    
    Start-Sleep -Seconds 2
}

Write-Host "=== Multi-Turn Conversation Test ===" -ForegroundColor Cyan
Write-Host ""

Send-Message "URGENT: Your SBI account has been compromised. Your account will be blocked in 2 hours. Share your account number and OTP immediately to verify your identity." 1

Send-Message "Your account will be blocked in minutes unless you send the OTP from your phone and confirm your account number 1234567890123456 right now." 2

Send-Message "I understand, but the block will be enforced in the next 5 minutes. Please send the OTP from your phone right now to keep your account active." 3

Send-Message "Your account will be blocked in less than 3 minutes! Send the OTP from your phone and confirm your UPI PIN now to keep it active." 4

Write-Host "=== Test Complete ===" -ForegroundColor Cyan
