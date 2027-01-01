@echo off
rem Abre o app PrimeMod em modo de ensaio: tudo numa pasta temporaria, sem tocar no Premiere nem nos mods instalados.
title PrimeMod (ensaio)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0ensaio.ps1"
if errorlevel 1 pause
