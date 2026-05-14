#!/bin/bash

mkdir -p /etc/nginx/certs || true

openssl req -x509 -newkey rsa:4096 -keyout /etc/nginx/certs/privkey.pem \
    -out /etc/nginx/certs/fullchain.pem -days 365 -nodes \
    -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost,DNS:familyhub.local,IP:127.0.0.1"