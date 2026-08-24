@echo off
title SATC Planos de Ensino Scraper
echo =======================================================
echo          INICIANDO SCRAPER DE PLANOS DE ENSINO
echo =======================================================
echo.

:: Altera o diretorio de trabalho para a pasta onde o .bat esta localizado
cd /d "%~dp0"

:: Executa o scraper
call npm start

echo.
echo =======================================================
echo                 PROCESSO CONCLUIDO!
echo =======================================================
echo.
pause
