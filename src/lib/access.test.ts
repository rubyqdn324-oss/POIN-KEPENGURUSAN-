import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAccessProfile,
  getQueryOrgFilter,
  getScopeLabel,
  getVisibleOrganisations,
} from './access.ts';
import { SUPER_ADMIN_EMAIL } from './constants.ts';

test('super admin email resolves to full access and sole admin utama role', () => {
  const profile = buildAccessProfile({
    email: SUPER_ADMIN_EMAIL.toUpperCase(),
    displayName: 'Ruby',
  });
  assert.equal(profile.role, 'super_admin');
  assert.equal(profile.isSuperAdmin, true);
  assert.equal(profile.isAdmin, true);
  assert.equal(profile.isAuthorized, true);
  assert.deepEqual(profile.visibleOrgs, ['OSIS', 'MPK']);
  assert.equal(getQueryOrgFilter(profile.visibleOrgs), null);
});

test('registered BPH or 3A admin gets full org visibility and admin flag without super admin', () => {
  const profile = buildAccessProfile({
    email: 'bph.mpk@gmail.com',
    adminRecord: { divisi: 'BPH', label: 'Sekretaris MPK' },
  });
  assert.equal(profile.role, 'admin');
  assert.equal(profile.isAdmin, true);
  assert.equal(profile.isSuperAdmin, false);
  assert.equal(profile.nama, 'Sekretaris MPK');
  assert.equal(profile.displayRoleLabel, 'Admin BPH');
  assert.deepEqual(profile.visibleOrgs, ['OSIS', 'MPK']);
});

test('OSIS viewer is strictly scoped to OSIS only', () => {
  const profile = buildAccessProfile({
    email: 'osis.member@gmail.com',
    viewerRecord: { nama: 'Siti', organisasi: 'OSIS', divisi: 'Umum' },
  });
  assert.equal(profile.role, 'viewer');
  assert.equal(profile.isAdmin, false);
  assert.deepEqual(profile.visibleOrgs, ['OSIS']);
  assert.equal(getQueryOrgFilter(profile.visibleOrgs), 'OSIS');
  assert.equal(getScopeLabel(profile.visibleOrgs), 'Khusus OSIS');
});

test('MPK general viewer is strictly scoped to MPK only', () => {
  const orgs = getVisibleOrganisations({
    userRole: 'viewer',
    organisasi: 'MPK',
    divisi: 'Umum',
  });
  assert.deepEqual(orgs, ['MPK']);
  assert.equal(getQueryOrgFilter(orgs), 'MPK');
});

test('MPK BPH and 3A viewers can read both OSIS and MPK', () => {
  const bph = getVisibleOrganisations({
    userRole: 'viewer',
    organisasi: 'MPK',
    divisi: 'BPH',
  });
  const k3a = getVisibleOrganisations({
    userRole: 'viewer',
    organisasi: 'MPK',
    divisi: '3A',
  });
  assert.deepEqual(bph, ['OSIS', 'MPK']);
  assert.deepEqual(k3a, ['OSIS', 'MPK']);
  assert.equal(getScopeLabel(bph), 'OSIS & MPK');
});

test('unregistered Google email is denied access', () => {
  const profile = buildAccessProfile({ email: 'outsider@gmail.com', displayName: 'Orang Luar' });
  assert.equal(profile.role, 'unauthorized');
  assert.equal(profile.isAuthorized, false);
  assert.equal(profile.isAdmin, false);
  assert.deepEqual(profile.visibleOrgs, []);
  assert.equal(getScopeLabel(profile.visibleOrgs), 'Tidak Ada Akses');
});
