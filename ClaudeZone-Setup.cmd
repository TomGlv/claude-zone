@echo off
rem Installe Claude Zone : https://github.com/TomGlv/claude-zone
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/TomGlv/claude-zone/main/setup.ps1 | iex"
pause
