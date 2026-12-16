#!/usr/bin/env bash
set -eu
test -t 0 && test -t 1 || { echo 'Usa un terminal privado.' >&2; exit 1; }
read -r -p 'Correo del administrador: ' admin
read -r -s -p 'Contraseña del administrador: ' password
echo
read -r -p 'Correo del participante: ' member
read -r -p 'Nombre del participante (opcional): ' name
printf '%s\n' "$admin" "$password" "$member" "$name" | tsx scripts/create-member.ts
