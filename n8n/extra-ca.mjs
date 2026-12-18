// Antivirus programs and company proxies can re-sign HTTPS traffic with their
// own certificate, which containers don't trust. If that happens here, pass
// that one certificate on to them.
import { X509Certificate } from "node:crypto";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import tls from "node:tls";

const OVERRIDE_FILE = "docker-compose.override.yml";
const CA_FOLDER = "n8n/.extra-ca";

const OVERRIDE = `services:
  n8n:
    environment:
      NODE_EXTRA_CA_CERTS: /extra-ca/ca.pem
    volumes:
      - ./${CA_FOLDER}:/extra-ca:ro
  tunnel:
    environment:
      SSL_CERT_DIR: /extra-ca
    volumes:
      - ./${CA_FOLDER}:/extra-ca:ro
`;

function getTopCertificate(host, ca) {
  return new Promise((resolve, reject) => {
    const socket = tls.connect({ host, port: 443, servername: host, ca });
    socket.once("error", reject);
    socket.once("secureConnect", () => {
      let certificate = socket.getPeerX509Certificate();
      while (certificate.issuerCertificate) {
        certificate = certificate.issuerCertificate;
      }
      socket.destroy();
      resolve(certificate);
    });
  });
}

export async function shareExtraCertificate(host) {
  const bundled = tls.getCACertificates("bundled");
  const trusted = [...bundled, ...tls.getCACertificates("system")];
  tls.setDefaultCACertificates(trusted);

  try {
    await getTopCertificate(host, bundled);
    rmSync(OVERRIDE_FILE, { force: true });
    return null;
  } catch (error) {
    if (!/CERT|ISSUER|SIGNATURE/.test(error.code ?? "")) throw error;
  }

  const top = await getTopCertificate(host, trusted);
  const root = trusted
    .map((pem) => new X509Certificate(pem))
    .find((ca) => ca.subject === top.issuer && top.verify(ca.publicKey));
  if (!root) throw new Error(`No trusted root certificate found for ${host}.`);

  mkdirSync(CA_FOLDER, { recursive: true });
  writeFileSync(`${CA_FOLDER}/ca.pem`, root.toString());
  writeFileSync(OVERRIDE_FILE, OVERRIDE);
  return root.subject.match(/CN=(.*)/)?.[1] ?? root.subject;
}
