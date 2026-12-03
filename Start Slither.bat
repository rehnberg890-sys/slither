@echo off
cd /d "%~dp0"
start "" http://localhost:5177
node serve.js 5177
