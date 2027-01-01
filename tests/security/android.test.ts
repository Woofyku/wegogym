/**
 * L'appli Android et le site se reconnaissent par un nom et l'empreinte d'une clé : les mêmes partout,
 * et la clé elle-même jamais dans le dépôt.
 */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ANDROID_APP } from '../../src/ui/lib/native';

const ROOT = join(__dirname, '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const [link] = JSON.parse(read('public/.well-known/assetlinks.json')) as { relation: string[]; target: { package_name: string; sha256_cert_fingerprints: string[] } }[];

/** Le certificat qui signe l'APK, lu dans son bloc de signature (v2, identifiant 0x7109871a). */
function signer(apk: Buffer): string {
  const end = apk.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  const central = apk.readUInt32LE(end + 16);
  expect(apk.subarray(central - 16, central).toString()).toBe('APK Sig Block 42');
  let at = central - Number(apk.readBigUInt64LE(central - 24));
  while (apk.readUInt32LE(at + 8) !== 0x7109871a) at += 8 + Number(apk.readBigUInt64LE(at));
  const u32 = (i: number) => apk.readUInt32LE(i);
  const signed = at + 12 + 4 + 4; // liste des signataires, premier signataire
  const digests = signed + 4;
  const certs = digests + 4 + u32(digests);
  return createHash('sha256').update(apk.subarray(certs + 8, certs + 8 + u32(certs + 4))).digest('hex').toUpperCase().match(/../g)!.join(':');
}

describe('appli Android', () => {
  it('même nom côté site, côté appli et dans le lien de confiance', () => {
    expect(link!.target.package_name).toBe(ANDROID_APP);
    expect(link!.relation).toContain('delegate_permission/common.use_as_origin');
    expect(read('android/app/build.gradle')).toContain(`applicationId '${ANDROID_APP}'`);
  });
  it('l’appli proposée au téléchargement est signée par la clé que le site reconnaît', () => {
    expect(link!.target.sha256_cert_fingerprints).toEqual([signer(readFileSync(join(ROOT, 'public/wegogym.apk')))]);
  });
  it('aucune clé dans le dépôt, et aucune autorisation demandée au téléphone', () => {
    const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], { cwd: ROOT, encoding: 'utf8' }).split('\n');
    expect(tracked.filter((f) => /\.(jks|keystore|p12|pem)$|signing\.properties$/.test(f))).toEqual([]);
    expect(read('android/app/src/main/AndroidManifest.xml')).not.toContain('uses-permission');
  });
  it('l’appli n’ouvre que le site, et ses widgets ne sont pas appelables par les autres', () => {
    const manifest = read('android/app/src/main/AndroidManifest.xml');
    expect([...manifest.matchAll(/android:host="([^"]+)"/g)].map((m) => m[1])).toEqual(['gym.woofyku.wf']);
    for (const r of manifest.matchAll(/<receiver[^>]+>/g)) expect(r[0]).toContain('android:exported="false"');
  });
});
