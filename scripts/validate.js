#!/usr/bin/env node
// Checks that required project files exist and API handlers export a function.
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
let failed = false;

function check(relPath) {
  const abs = path.join(root, relPath);
  if (!fs.existsSync(abs)) {
    console.error(`MISSING: ${relPath}`);
    failed = true;
  } else {
    console.log(`  OK: ${relPath}`);
  }
}

function checkHandler(relPath) {
  const abs = path.join(root, relPath);
  if (!fs.existsSync(abs)) {
    console.error(`MISSING: ${relPath}`);
    failed = true;
    return;
  }
  try {
    const mod = require(abs);
    if (typeof mod !== 'function') {
      console.error(`NOT A FUNCTION: ${relPath} (module.exports must be a function)`);
      failed = true;
    } else {
      console.log(`  OK: ${relPath}`);
    }
  } catch (err) {
    console.error(`LOAD ERROR: ${relPath} — ${err.message}`);
    failed = true;
  }
}

console.log('Checking required files...');
check('index.html');
check('favicon.svg');
check('package.json');

console.log('Checking API handlers...');
checkHandler('api/health.js');
checkHandler('api/lamp.js');
checkHandler('api/motor.js');
checkHandler('api/_mqtt.js');

if (failed) {
  console.error('\nValidation failed.');
  process.exit(1);
} else {
  console.log('\nAll checks passed.');
}
