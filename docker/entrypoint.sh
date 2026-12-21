#!/bin/sh
# Terapkan migrasi database (aman diulang: hanya yang belum diterapkan), lalu jalankan perintah utama.
set -e
node scripts/db-migrate.ts
exec "$@"
