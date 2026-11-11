/**
 * Genera un par de claves RSA para firmar los JWT y las imprime listas para copiar
 * al archivo .env de producción.
 */
import { generateKeyPairSync } from 'node:crypto';

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});

const inline = (pem: string) => JSON.stringify(pem.trim()).slice(1, -1);

console.log(`JWT_PRIVATE_KEY="${inline(privateKey)}"`);
console.log(`JWT_PUBLIC_KEY="${inline(publicKey)}"`);
