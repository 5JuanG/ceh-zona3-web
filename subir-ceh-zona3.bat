@echo off
chcp 65001 >nul
title Subir CEH Zona 3 a GitHub y Firebase
color 0B

REM ============================================================
REM  Coloca este archivo en la carpeta raiz del proyecto
REM  (donde estan package.json y src) y dale doble clic.
REM ============================================================

cd /d "%~dp0"

echo.
echo ============================================================
echo   CEH Zona 3 - Subir cambios a GitHub (y Firebase)
echo ============================================================
echo.

REM --- Verificar que Git este instalado ---
where git >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Git no esta instalado o no esta en el PATH.
  echo Descargalo de https://git-scm.com/download/win
  pause
  exit /b 1
)

REM --- Inicializar repositorio si hace falta ---
if not exist ".git" (
  echo No hay repositorio Git aqui. Inicializando...
  git init
  git branch -M main
  git remote add origin https://github.com/5JuanG/ceh-zona3-web.git
)

REM --- Asegurar que el remoto apunte al repo correcto ---
git remote get-url origin >nul 2>&1
if errorlevel 1 (
  git remote add origin https://github.com/5JuanG/ceh-zona3-web.git
) else (
  git remote set-url origin https://github.com/5JuanG/ceh-zona3-web.git
)

REM --- Mensaje del commit ---
echo.
set "MSG="
set /p MSG=Describe los cambios (Enter para usar "Actualizacion"): 
if "%MSG%"=="" set "MSG=Actualizacion"

echo.
echo [1/3] Agregando archivos...
git add -A

echo.
echo [2/3] Creando commit...
git commit -m "%MSG%"
if errorlevel 1 (
  echo.
  echo No hay cambios nuevos para commitear. Se intentara subir de todas formas.
)

echo.
echo [3/3] Subiendo a GitHub (rama main)...
git push -u origin main
if errorlevel 1 (
  echo.
  echo [AVISO] El push fue rechazado. Probablemente GitHub tiene cambios que no
  echo         tienes aqui. Intentando integrar los cambios remotos...
  git pull --rebase origin main
  if errorlevel 1 (
    echo.
    echo [ERROR] Hubo conflictos al integrar. Resuelvelos a mano y vuelve a correr este archivo.
    pause
    exit /b 1
  )
  git push -u origin main
  if errorlevel 1 (
    echo.
    echo [ERROR] No se pudo subir a GitHub. Revisa tu sesion/credenciales.
    pause
    exit /b 1
  )
)

echo.
echo ============================================================
echo   Listo: cambios subidos a GitHub.
echo ============================================================
echo.

REM --- Firebase (opcional) ---
set "DEP="
set /p DEP=Quieres tambien publicar en Firebase Hosting? (S/N): 
if /i not "%DEP%"=="S" goto fin

where npm >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js/npm no esta instalado.
  pause
  exit /b 1
)

echo.
echo Instalando dependencias...
call npm install
if errorlevel 1 (
  echo [ERROR] Fallo npm install.
  pause
  exit /b 1
)

echo.
echo Compilando la app...
call npm run build
if errorlevel 1 (
  echo [ERROR] Fallo la compilacion. No se publico nada.
  pause
  exit /b 1
)

echo.
echo Publicando en Firebase Hosting...
call npx firebase-tools deploy --only hosting
if errorlevel 1 (
  echo.
  echo [ERROR] Fallo el deploy. Si es la primera vez, corre:  npx firebase-tools login
  pause
  exit /b 1
)

echo.
set "RUL="
set /p RUL=Tambien actualizar las reglas de Firestore (firestore.rules)? (S/N): 
if /i "%RUL%"=="S" call npx firebase-tools deploy --only firestore:rules

echo.
echo ============================================================
echo   Publicado en https://cehmedicoscolaboadres.web.app
echo ============================================================

:fin
echo.
pause
