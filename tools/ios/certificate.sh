#!/usr/bin/env bash
# A throwaway certificate for https://deus-school.com, signed by a throwaway authority that only the simulator is told to
# trust (run.sh). So the page runs under its real address there while the stand-in answers. Nothing of it leaves the Mac.
#   tools/ios/certificate.sh FOLDER   ->  ca.pem, site.pem, site.key
set -euo pipefail
mkdir -p "$1"; cd "$1"
cat > ca.cnf <<'CNF'
[req]
distinguished_name = name
x509_extensions = ca
prompt = no
[name]
CN = DEUS simulator test
[ca]
basicConstraints = critical,CA:TRUE
keyUsage = critical,keyCertSign,cRLSign
subjectKeyIdentifier = hash
CNF
cat > site.cnf <<'CNF'
[req]
distinguished_name = name
prompt = no
[name]
CN = deus-school.com
[site]
basicConstraints = CA:FALSE
keyUsage = critical,digitalSignature,keyEncipherment
extendedKeyUsage = serverAuth
subjectAltName = DNS:deus-school.com,DNS:localhost
CNF
openssl req -x509 -newkey rsa:2048 -nodes -sha256 -days 30 -config ca.cnf -keyout ca.key -out ca.pem 2>/dev/null
openssl req -new -newkey rsa:2048 -nodes -sha256 -config site.cnf -keyout site.key -out site.csr 2>/dev/null
openssl x509 -req -sha256 -days 30 -in site.csr -CA ca.pem -CAkey ca.key -CAcreateserial -extfile site.cnf -extensions site -out site.pem 2>/dev/null
rm -f ca.key ca.cnf site.cnf site.csr
openssl verify -CAfile ca.pem site.pem
