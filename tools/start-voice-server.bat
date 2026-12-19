@echo off
chcp 65001 >nul
setlocal

python -c "import edge_tts" >nul 2>&1
if errorlevel 1 (
  echo กำลังติดตั้ง edge-tts กรุณารอสักครู่...
  python -m pip install -U edge-tts
  if errorlevel 1 (
    echo ติดตั้ง edge-tts ไม่สำเร็จ กรุณาตรวจสอบ Python และอินเทอร์เน็ต
    pause
    exit /b 1
  )
)

echo ============================================================================
echo เซิร์ฟเวอร์เสียง Neural พร้อมใช้งานที่ http://127.0.0.1:5050 — เปิดหน้าต่างนี้ค้างไว้ขณะเปิดร้าน
echo ============================================================================
python "%~dp0voice-server.py"
if errorlevel 1 (
  echo.
  echo เซิร์ฟเวอร์หยุดทำงานเนื่องจากเกิดข้อผิดพลาด
  pause
  exit /b 1
)
