/* Which device the app goes on, from what adb says is plugged in. The ids are made up. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { read, choose } from '../scripts/devices.mjs';

const adb = (...lines) => ['List of devices attached', ...lines, ''].join('\n');

test('what adb says is read: the id, the state, phone or emulator', () => {
  assert.deepEqual(read(adb('R58N123ABC\tdevice', 'emulator-5554\tdevice', 'ZY22ABCD\tunauthorized', '0123456789\toffline')), [
    { id: 'R58N123ABC', state: 'device', emulator: false }, { id: 'emulator-5554', state: 'device', emulator: true },
    { id: 'ZY22ABCD', state: 'unauthorized', emulator: false }, { id: '0123456789', state: 'offline', emulator: false },
  ]);
  /* Windows ends its lines otherwise; adb's own remarks about its server are not devices */
  assert.deepEqual(read('* daemon not running; starting now at tcp:5037\r\n* daemon started successfully\r\nList of devices attached\r\nR58N123ABC\tdevice\r\n\r\n'), [{ id: 'R58N123ABC', state: 'device', emulator: false }]);
  assert.deepEqual(read(adb('ABC123\tno permissions (user in plugdev group; are your udev rules wrong?); see [http://developer.android.com/tools/device.html]')), [{ id: 'ABC123', state: 'nopermission', emulator: false }]);
  assert.deepEqual([read(adb()), read(''), read(null)], [[], [], []]);
});

test('a phone on USB comes before an emulator', () => {
  const list = read(adb('emulator-5554\tdevice', 'R58N123ABC\tdevice'));
  assert.deepEqual(choose(list), { use: 'R58N123ABC', others: [] });
  assert.deepEqual(choose(read(adb('PHONE_A\tdevice', 'PHONE_B\tdevice'))), { use: 'PHONE_A', others: ['PHONE_B'] });
  assert.deepEqual(choose(read(adb('emulator-5554\tdevice'))), { use: 'emulator-5554', others: [] });
});

test('a phone that is plugged in but may not be used yet is said so: no emulator is started in its place', () => {
  assert.deepEqual(choose(read(adb('R58N123ABC\tunauthorized'))), { wait: 'unauthorized', id: 'R58N123ABC' });
  assert.deepEqual(choose(read(adb('R58N123ABC\toffline', 'emulator-5554\tdevice'))), { wait: 'offline', id: 'R58N123ABC' });
  assert.deepEqual(choose(read(adb('ABC123\tno permissions (udev)'))), { wait: 'nopermission', id: 'ABC123' });
  /* a second phone that is ready is used all the same */
  assert.deepEqual(choose(read(adb('PHONE_A\tunauthorized', 'PHONE_B\tdevice'))), { use: 'PHONE_B', others: [] });
});

test('nothing plugged in: an emulator is started, unless only a phone will do', () => {
  assert.deepEqual(choose(read(adb())), { start: true, seen: [] });
  assert.deepEqual(choose(read(adb()), { phone: true }), { wait: 'none', id: '' });
  assert.deepEqual(choose(read(adb('emulator-5554\tdevice')), { phone: true }), { wait: 'none', id: '' });
  assert.deepEqual(choose(read(adb('emulator-5554\toffline'))), { start: true, seen: ['emulator-5554'] });
});

test('a device or a virtual device asked for by name', () => {
  const list = read(adb('R58N123ABC\tdevice', 'emulator-5554\tdevice', 'ZY22ABCD\tunauthorized'));
  assert.deepEqual(choose(list, { device: 'emulator-5554' }), { use: 'emulator-5554', others: [] });
  assert.deepEqual(choose(list, { device: 'ZY22ABCD' }), { wait: 'unauthorized', id: 'ZY22ABCD' });
  assert.deepEqual(choose(list, { device: 'NOT_THERE' }), { missing: 'NOT_THERE' });
  assert.deepEqual(choose(list, { avd: 'Medium_Phone' }), { start: true, seen: [] });
});
