@echo off
rem Azure Policy Builder lokal starten (Doppelklick genügt)
cd /d "%~dp0"
start "" http://localhost:8765
python tools\serve.py 8765
