@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ========================================================
echo   《雨夜回信：旧书店的第十七封信》正在准备本地剧场...
echo ========================================================

node -v >nul 2>&1
if errorlevel 1 (
    echo.
    echo [错误] 未检测到 Node.js 环境！
    echo 请先安装 Node.js (建议 v24 或更高版本^): https://nodejs.org/
    echo [Error] Node.js was not found in PATH. Please install Node.js v24+.
    echo.
    pause
    exit /b 1
)

set "PORT=4173"
set "TARGET_URL=http://127.0.0.1:%PORT%"

powershell -NoProfile -Command "try { $r = Invoke-WebRequest -Uri '%TARGET_URL%/' -UseBasicParsing -TimeoutSec 1; exit 0 } catch { exit 1 }" >nul 2>&1
if errorlevel 1 (
    echo 正在启动本地静态服务器 (%TARGET_URL%^)...
    start "雨夜回信本地服务器" /min cmd /c "node server.mjs"
) else (
    echo 检测到本地服务已在运行 (%TARGET_URL%^)。
)

echo 正在等待服务器就绪...
powershell -NoProfile -Command "$ready = $false; for ($i = 0; $i -lt 20; $i++) { try { $r = Invoke-WebRequest -Uri '%TARGET_URL%/' -UseBasicParsing -TimeoutSec 2; if ($r.StatusCode -ge 200 -and $r.StatusCode -lt 400) { $ready = $true; break } } catch {} Start-Sleep -Milliseconds 500 }; if ($ready) { exit 0 } else { exit 1 }"

if errorlevel 1 (
    echo.
    echo [错误] 本地服务器在 10 秒内未能就绪，请检查端口 %PORT% 是否被占用或手动运行 node server.mjs 查看详情。
    echo.
    pause
    exit /b 1
)

echo 服务已就绪，正在为您打开浏览器...
start "" "%TARGET_URL%"
echo 若未自动弹出窗口，请手动在浏览器访问: %TARGET_URL%
exit /b 0
