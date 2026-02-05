$sessionId = "test-" + (Get-Random)
$body = @{
    sessionId = $sessionId
    message = @{
        text = "URGENT: Your SBI account has been compromised. Share your account number and OTP immediately."
        timestamp = 1738800000000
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

Write-Host "=== Response ===" -ForegroundColor Green
Write-Host "Status: $($response.status)"
Write-Host "Reply: $($response.reply)"
Write-Host "Session ID: $($response.sessionId)"
Write-Host "Scam Detected: $($response.metadata.scamDetected)"
Write-Host "Confidence: $($response.metadata.confidence)"
Write-Host "Agent Activated: $($response.metadata.agentActivated)"
