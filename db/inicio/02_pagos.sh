#!/bin/bash
set -e
psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v clave="$CLAVE_COLA" -v clave_api="$CLAVE_API" <<'SQL'
create role api_doublelevel login password :'clave_api';
create role pagos_cola login password :'clave';
create database pagos;
SQL