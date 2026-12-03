@echo off
rem Double-click to run otask on your PC (builds the web version the first time, then opens it in your browser).
cd /d "%~dp0"
if not exist node_modules call npm.cmd install
if not exist dist call npm.cmd run build:web
start "" http://localhost:8081
call npm.cmd run serve:web
