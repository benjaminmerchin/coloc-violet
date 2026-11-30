#!/usr/bin/env node
// Chiffre data.json avec un mot de passe et produit docs/index.html.
// Mot de passe pris, dans l'ordre : SITE_PASSWORD, puis mot-de-passe.txt, sinon demandé au clavier.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';

const here = new URL('.', import.meta.url);
const ITER = 600_000;
const { subtle, getRandomValues } = globalThis.crypto;
const rand = (n) => getRandomValues.call(globalThis.crypto, new Uint8Array(n));
const b64 = (u8) => Buffer.from(u8).toString('base64');
const enc = (s) => new TextEncoder().encode(s);

function askHidden(question) {
  if (!process.stdin.isTTY) {
    console.error('Pas de terminal interactif : lance avec SITE_PASSWORD=... node build.mjs');
    process.exit(1);
  }
  return new Promise((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
    rl._writeToOutput = () => {};
  });
}

const pwFile = new URL('mot-de-passe.txt', here);
let password = process.env.SITE_PASSWORD;
if (!password && existsSync(pwFile)) password = (await readFile(pwFile, 'utf8')).trim();
if (!password) {
  const a = await askHidden('Mot de passe du site : ');
  const b = await askHidden('Confirme le mot de passe : ');
  if (a !== b) {
    console.error('Les deux mots de passe ne correspondent pas.');
    process.exit(1);
  }
  password = a;
}
if (password.length < 10) {
  console.warn('⚠️  Mot de passe court : la page publiée pourra être attaquée hors ligne. Vise 3-4 mots au hasard.');
}

// Sel stable entre deux builds : « rester connecté » survit aux mises à jour tant que le mot de passe ne change pas.
const saltFile = new URL('salt.txt', here);
let salt;
if (existsSync(saltFile)) {
  salt = Buffer.from((await readFile(saltFile, 'utf8')).trim(), 'base64');
} else {
  salt = rand(16);
  await writeFile(saltFile, b64(salt) + '\n');
}

const raw = await readFile(new URL('data.json', here), 'utf8');
const data = JSON.parse(raw);

const base = await subtle.importKey('raw', enc(password), 'PBKDF2', false, ['deriveKey']);
const key = await subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: ITER, hash: 'SHA-256' },
  base, { name: 'AES-GCM', length: 256 }, false, ['encrypt']);
const iv = rand(12);
const ct = new Uint8Array(await subtle.encrypt({ name: 'AES-GCM', iv }, key, enc(JSON.stringify(data))));

const tpl = await readFile(new URL('template.html', here), 'utf8');
if (!tpl.includes('__PAYLOAD__')) throw new Error('template.html : marqueur __PAYLOAD__ introuvable');
const payload = JSON.stringify({ v: 1, iter: ITER, salt: b64(salt), iv: b64(iv), ct: b64(ct) });

// docs/ est le dossier servi par GitHub Pages
await mkdir(new URL('docs/', here), { recursive: true });
await writeFile(new URL('docs/index.html', here), tpl.replace('__PAYLOAD__', () => payload));
await writeFile(new URL('docs/.nojekyll', here), '');

// Récap pour vérifier les chiffres sans ouvrir la page
const c = (v) => Math.round(Number(v || 0) * 100);
const e = (x) => (x / 100).toLocaleString('fr-FR', { minimumFractionDigits: 2 }) + ' €';
const du = data.rows.reduce((a, r) => a + c(r.du), 0);
const paid = data.rows.reduce((a, r) => a + c(r.paye), 0);
const repaid = data.repayments.reduce((a, r) => a + c(r.amount), 0);
console.log(`docs/index.html écrit.
  Total dû            ${e(du)}
  Payé (coloc)        ${e(paid)}
  Dette au départ     ${e(du - paid)}
  Remboursé depuis    ${e(repaid)}
  Reste               ${e(du - paid - repaid)}`);
