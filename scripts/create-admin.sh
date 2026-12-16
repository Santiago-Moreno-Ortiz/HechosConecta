#!/usr/bin/env bash
set -eu
test -t 0 && test -t 1 || { echo 'Usa un terminal privado.' >&2; exit 1; }
read -r -p 'Correo: ' email
read -r -p 'Nombre: ' name
read -r -s -p 'Contraseña: ' password
echo
read -r -s -p 'Repetir contraseña: ' confirmation
echo
[[ "$password" == "$confirmation" ]] || { echo 'Las contraseñas no coinciden.' >&2; exit 1; }
printf '%s\n' "$email" "$name" "$password" | tsx scripts/bootstrap.ts
