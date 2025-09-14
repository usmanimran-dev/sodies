import acme from "acme-client";
import { Express } from "express";
import { DOMAIN, EMAIL } from "./index";
import crypto from "crypto";
import fs from "fs/promises";

const challengeStore = new Map<string, string>();
const CERT_KEY_PATH = 'certificate.key';
const CERT_PEM_PATH = 'certificate.pem';

export function setupChallengeRoute(app: Express) {
    app.get('/.well-known/acme-challenge/:token', (req, res) => {
        const token = req.params.token;
        const keyAuthorization = challengeStore.get(token);
        if (!keyAuthorization) {
            res.status(404).send('Not Found');
            return;
        }
        res.send(keyAuthorization);
    });
}

async function saveCertificate(key: Buffer, fullChain: string): Promise<void> {
    await fs.writeFile(CERT_KEY_PATH, key);
    await fs.writeFile(CERT_PEM_PATH, fullChain);
}

async function loadCertificate(): Promise<{ key: Buffer; fullChain: string } | null> {
    try {
        const key = await fs.readFile(CERT_KEY_PATH);
        const fullChain = await fs.readFile(CERT_PEM_PATH, 'utf8');
        return { key, fullChain };
    } catch (error) {
        return null;
    }
}

function isCertificateValid(fullChain: string): boolean {
    try {
        const certificates = fullChain.match(/-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/g);
        if (!certificates?.[0]) return false;

        const cert = new crypto.X509Certificate(certificates[0]);
        const expirationDate = new Date(cert.validTo);
        return expirationDate > new Date();
    } catch (error) {
        console.error('Certificate validation error:', error);
        return false;
    }
}

export async function getCertificate(): Promise<{ key: Buffer; fullChain: string }> {
    // Check existing certificate
    const existing = await loadCertificate();
    if (existing && isCertificateValid(existing.fullChain)) {
        console.log('Using valid existing certificate');
        return existing;
    }

    // Generate new certificate
    const client = new acme.Client({
        directoryUrl: acme.directory.letsencrypt.production,
        accountKey: await acme.forge.createPrivateKey(),
    });

    const [key, csr] = await acme.forge.createCsr({
        commonName: DOMAIN,
        altNames: [DOMAIN, `www.${DOMAIN}`, `api.${DOMAIN}`]
    });

    const fullChain: string = await client.auto({
        csr,
        email: EMAIL,
        termsOfServiceAgreed: true,
        challengeCreateFn: async (_, challenge, keyAuthorization) => {
            console.log(`Storing challenge for token: ${challenge.token}`);
            challengeStore.set(challenge.token, keyAuthorization);
        },
        challengeRemoveFn: async (_, challenge) => {
            console.log(`Removing challenge for token: ${challenge.token}`);
            challengeStore.delete(challenge.token);
        },
    });

    // Save new certificate
    await saveCertificate(key, fullChain);
    console.log('New certificate generated and saved');

    return { key, fullChain };
}