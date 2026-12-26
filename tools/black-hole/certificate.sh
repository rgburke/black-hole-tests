#!/usr/bin/env bash
# Makes a certificate for localhost, and the authority that vouches for it, new
# each time: ca.pem, cert.pem and key.pem, in the folder named. Safari takes every
# address the page has to https, so it can be shown the page as it is built only
# from there (tools/black-hole/systems.mjs, --certificate).
#
# For a machine that is thrown away afterwards. Whoever trusts ca.pem trusts
# whatever ca.key signs, so ca.key isn't kept.
set -euo pipefail
cd "${1:?a folder to put them in}"

printf '[req]\ndistinguished_name = name\nprompt = no\n[name]\nCN = The black hole, tested\n[authority]\nbasicConstraints = critical, CA:TRUE\nkeyUsage = critical, keyCertSign\nsubjectKeyIdentifier = hash\n' > ca.cnf
printf '[req]\ndistinguished_name = name\nprompt = no\n[name]\nCN = localhost\n[site]\nbasicConstraints = CA:FALSE\nkeyUsage = digitalSignature, keyEncipherment\nextendedKeyUsage = serverAuth\nsubjectAltName = DNS:localhost\n' > site.cnf
{
  openssl req -x509 -newkey rsa:2048 -sha256 -nodes -days 30 -config ca.cnf -extensions authority -keyout ca.key -out ca.pem
  openssl req -new -newkey rsa:2048 -sha256 -nodes -config site.cnf -keyout key.pem -out site.csr
  openssl x509 -req -sha256 -days 30 -in site.csr -CA ca.pem -CAkey ca.key -set_serial "0x$(openssl rand -hex 8)" -extfile site.cnf -extensions site -out cert.pem
} 2> made.log || { cat made.log; exit 1; }
rm ca.key ca.cnf site.cnf site.csr made.log
