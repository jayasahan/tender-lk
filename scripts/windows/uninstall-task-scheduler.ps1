Unregister-ScheduledTask -TaskName "TenderLK-PROMISe-LocalCrawler" -Confirm:$false -ErrorAction SilentlyContinue
Write-Host "Removed Windows Task Scheduler job: TenderLK-PROMISe-LocalCrawler" -ForegroundColor Yellow
