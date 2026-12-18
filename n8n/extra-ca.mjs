// Antivirus programs and company proxies can re-sign secure traffic with their
// own certificate, which n8n doesn't trust. If that happens here, save that one
// certificate where docker-compose.yml hands it to n8n.
import { X509Certificate } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import tls from "node:tls";

const FOLDER = "n8n/.extra-ca";
const FILE = `${FOLDER}/ca.pem`;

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

async function findExtraRoot(host, bundled, trusted) {
  try {
    await getTopCertificate(host, bundled);
    return null;
  } catch (error) {
    if (!/CERT|ISSUER|SIGNATURE/.test(error.code ?? "")) throw error;
  }

  const top = await getTopCertificate(host, trusted);
  const root = trusted
    .map((pem) => new X509Certificate(pem))
    .find((ca) => ca.subject === top.issuer && top.verify(ca.publicKey));
  if (!root) throw new Error(`No trusted root certificate for ${host}.`);
  return root.toString();
}

// Returns true if n8n has to start again to pick up a new certificate. Never
// removes one: some antivirus programs only inspect part of the traffic.
export async function saveExtraCertificate(host) {
  const bundled = tls.getCACertificates("bundled");
  const trusted = [...bundled, ...tls.getCACertificates("system")];
  tls.setDefaultCACertificates(trusted);

  const found = (await findExtraRoot(host, bundled, trusted)) ?? "";
  const saved = existsSync(FILE) ? readFileSync(FILE, "utf8") : null;
  if (saved?.includes(found)) return false;
  mkdirSync(FOLDER, { recursive: true });
  writeFileSync(FILE, (saved ?? "") + found);
  return found !== "";
}
