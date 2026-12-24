import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatIdentitySubtitle,
  formatRecorderFromIdentity,
  getJabatanOptionsForSelection,
  getKomisiOptionsForOrg,
  validateUserIdentity,
} from './identity.ts';

test('dependent komisi and jabatan options match selected organisasi', () => {
  const mpkKomisi = getKomisiOptionsForOrg('MPK');
  assert.ok(mpkKomisi.includes('Komisi Bidang 3A'));
  assert.ok(mpkKomisi.includes('Komisi Bidang 3B'));

  const osisKomisi = getKomisiOptionsForOrg('OSIS');
  assert.ok(osisKomisi.includes('Sekbid 1'));
  assert.ok(osisKomisi.includes('Sekbid 10'));

  const mpkBph = getJabatanOptionsForSelection('MPK', 'BPH');
  assert.ok(mpkBph.includes('Ketua Umum MPK'));

  const mpkK3a = getJabatanOptionsForSelection('MPK', 'Komisi Bidang 3A');
  assert.ok(mpkK3a.includes('Koordinator'));
  assert.ok(mpkK3a.includes('Anggota'));

  const osisSekbid = getJabatanOptionsForSelection('OSIS', 'Sekbid 4');
  assert.ok(osisSekbid.includes('Ketua Sekbid'));
});

test('validateUserIdentity rejects blank name or mismatched komisi/jabatan', () => {
  const emptyName = validateUserIdentity({
    nama: '   ',
    organisasi: 'MPK',
    komisiBidang: 'BPH',
    jabatan: 'Ketua Umum MPK',
  });
  assert.equal(emptyName.valid, false);

  const mismatchedRole = validateUserIdentity({
    nama: 'Rina Sari',
    organisasi: 'OSIS',
    komisiBidang: 'Sekbid 1',
    jabatan: 'Ketua Umum MPK',
  });
  assert.equal(mismatchedRole.valid, false);
});

test('validateUserIdentity trims name and formats subtitle & recorder string', () => {
  const ok = validateUserIdentity({
    nama: '  Rina   Sari  ',
    organisasi: 'MPK',
    komisiBidang: 'Komisi Bidang 3A',
    jabatan: 'Koordinator',
  });
  assert.equal(ok.valid, true);
  assert.deepEqual(ok.clean, {
    nama: 'Rina Sari',
    organisasi: 'MPK',
    komisiBidang: 'Komisi Bidang 3A',
    jabatan: 'Koordinator',
  });
  assert.equal(
    formatIdentitySubtitle(ok.clean!),
    'Koordinator · Komisi Bidang 3A · MPK',
  );
  assert.equal(
    formatRecorderFromIdentity(ok.clean!, 'Fallback', 'Admin'),
    'Rina Sari (Koordinator · Komisi Bidang 3A)',
  );
});
