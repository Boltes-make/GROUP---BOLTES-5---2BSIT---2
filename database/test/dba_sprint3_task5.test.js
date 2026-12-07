const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const seed = fs.readFileSync(
  path.join(__dirname, '..', 'seeds', 'sprint_3_hr_demo.sql'),
  'utf8'
);

test('Task 5 seeds HR employees, job definitions, and effective-dated job history', () => {
  assert.match(seed, /INSERT INTO public\.job[\s\S]*ON CONFLICT \(jobcode\) DO NOTHING/i);
  assert.match(seed, /INSERT INTO public\.employee[\s\S]*ON CONFLICT \(empno\) DO NOTHING/i);
  assert.match(seed, /INSERT INTO public\.jobhistory[\s\S]*ON CONFLICT \(empno, jobcode, effdate\) DO NOTHING/i);
  assert.match(seed, /'HRD'/);
  assert.match(seed, /'IT'/);
});
