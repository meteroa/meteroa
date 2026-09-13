SSL Certificates
================

Place your SSL certificates here:
- fullchain.pem - Certificate chain
- privkey.pem - Private key

For development, you can generate self-signed certificates:
```bash
openssl req -x509 -newkey rsa:4096 -keyout privkey.pem \
    -out fullchain.pem -days 365 -nodes \
    -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"
```