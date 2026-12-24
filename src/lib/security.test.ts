import test from 'node:test';
import assert from 'node:assert/strict';
import { formatCountdown, parseBulkViewerInput, validateDangerPin } from './security.ts';

test('validateDangerPin enforces min and max length', () => {
  assert.equal(validateDangerPin('123').valid, false);
  assert.equal(validateDangerPin('  1234  ').valid, true);
  assert.equal(validateDangerPin('a'.repeat(65)).valid, false);
});

test('formatCountdown formats milliseconds cleanly as mm:ss', () => {
  assert.equal(formatCountdown(60_000), '01:00');
  assert.equal(formatCountdown(12_300), '00:13');
  assert.equal(formatCountdown(0), '00:00');
  assert.equal(formatCountdown(-5_000), '00:00');
});

test('parseBulkViewerInput parses CSV lines, skips header, normalizes org & divisi', () => {
  const input = [
    'email,nama,organisasi,divisi',
    'andi@gmail.com,Andi Pratama,osis,umum',
    'budi@gmail.com,Budi Santoso,MPK,3a',
    'citra@gmail.com,Citra Ayu,MPK,BPH',
    'dewi@gmail.com,Dewi,MPK',
  ].join('\n');

  const result = parseBulkViewerInput(input);
  assert.equal(result.invalid.length, 0);
  assert.equal(result.valid.length, 4);
  assert.deepEqual(result.valid[0], {
    email: 'andi@gmail.com',
    nama: 'Andi Pratama',
    organisasi: 'OSIS',
    divisi: 'Umum',
  });
  assert.deepEqual(result.valid[1], {
    email: 'budi@gmail.com',
    nama: 'Budi Santoso',
    organisasi: 'MPK',
    divisi: '3A',
  });
  assert.deepEqual(result.valid[2], {
    email: 'citra@gmail.com',
    nama: 'Citra Ayu',
    organisasi: 'MPK',
    divisi: 'BPH',
  });
  assert.deepEqual(result.valid[3], {
    email: 'dewi@gmail.com',
    nama: 'Dewi',
    organisasi: 'MPK',
    divisi: 'Umum',
  });
});

test('parseBulkViewerInput reports invalid, duplicate, and super admin emails', () => {
  const input = [
    'bukan-email,Nama,OSIS',
    'rubyqdn324@gmail.com,Ruby,MPK,BPH',
    'dup@gmail.com,Satu,OSIS',
    'dup@gmail.com,Dua,OSIS',
    'ok@gmail.com,Ok,INVALID',
  ].join('\n');

  const result = parseBulkViewerInput(input);
  assert.equal(result.valid.length, 1);
  assert.equal(result.valid[0].email, 'dup@gmail.com');
  assert.equal(result.invalid.length, 4);
});
