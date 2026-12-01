# Downloads the website photos from Unsplash (free to use under the Unsplash License: https://unsplash.com/license)
# into src/main/resources/web/img. Run it once from the project folder:
#   powershell -ExecutionPolicy Bypass -File scripts\download-photos.ps1
# If a photo can not be downloaded, the website shows the coloured cover instead, so nothing breaks.

$ErrorActionPreference = "Stop"
$dir = Join-Path $PSScriptRoot "..\src\main\resources\web\img"
New-Item -ItemType Directory -Force -Path $dir | Out-Null

$wide = "?w=1600&h=1000&fit=crop&crop=faces,center&q=72&fm=jpg"
$card = "?w=800&h=500&fit=crop&q=70&fm=jpg"

$photos = [ordered]@{
    # page photos
    "hero.jpg"                                             = "1522202176988-66273c2fd55f" + $wide
    "instructor.jpg"                                       = "1524178232363-1fb2b075b655" + $wide
    # one photo per category (used when a course has no own photo)
    "cat-programming.jpg"                                  = "1517694712202-14dd9538aa97" + $card
    "cat-data.jpg"                                         = "1460925895917-afdab827c52f" + $card
    "cat-web-development.jpg"                              = "1547658719-da2b51169166" + $card
    "cat-cloud-and-devops.jpg"                             = "1451187580459-43490279c0fa" + $card
    "cat-design.jpg"                                       = "1561070791-2526d30994b5" + $card
    "cat-business.jpg"                                     = "1556761175-5973dc0f32e7" + $card
    "cat-general.jpg"                                      = "1503676260728-1c00da094a0b" + $card
    # one photo per sample course
    "course-java-basics.jpg"                               = "1484417894907-623942c8ee29" + $card
    "course-design-patterns.jpg"                           = "1555066931-4365d14bab8c" + $card
    "course-sql-for-beginners.jpg"                         = "1544383835-bda2bc66a55d" + $card
    "course-python-for-everyone.jpg"                       = "1526379095098-d400fd0bf935" + $card
    "course-web-development-with-html-css-and-javascript.jpg" = "1498050108023-c5249f4df085" + $card
    "course-rest-apis-with-java.jpg"                       = "1461749280684-dccba630e2f6" + $card
    "course-data-analysis-with-excel-and-python.jpg"       = "1551288049-bebda4e38f71" + $card
    "course-machine-learning-basics.jpg"                   = "1620712943543-bcc4688e7485" + $card
    "course-cloud-basics.jpg"                              = "1544197150-b99a580bb7a8" + $card
    "course-docker-and-ci-cd.jpg"                          = "1558494949-ef010cbdcc31" + $card
    "course-ui-ux-design-fundamentals.jpg"                 = "1581291518857-4e27b48ff24e" + $card
    "course-digital-marketing.jpg"                         = "1533750349088-cd871a92f312" + $card
}

$ok = 0
$missing = @()
foreach ($name in $photos.Keys) {
    $url = "https://images.unsplash.com/photo-" + $photos[$name]
    $target = Join-Path $dir $name
    try {
        Invoke-WebRequest -Uri $url -OutFile $target -UseBasicParsing
        Write-Host ("ok       " + $name)
        $ok++
    } catch {
        if (Test-Path $target) { Remove-Item $target }
        Write-Host ("missing  " + $name + "  (the coloured cover is shown instead)")
        $missing += $name
    }
}
Write-Host ""
Write-Host ("Downloaded " + $ok + " of " + $photos.Count + " photos into " + (Resolve-Path $dir))
if ($missing.Count -gt 0) { Write-Host ("Missing: " + ($missing -join ", ")) }
