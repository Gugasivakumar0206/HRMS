import {test} from 'node:test';
import assert from 'node:assert/strict';
import {portalForLocation,canonicalPortalPath} from '../src/portal.js';
test('employee entry is a dedicated path, including deep links and legacy entry links',()=>{
 for(const path of ['/employee','/employee/','/employee/login','/employee/requests'])assert.equal(portalForLocation(path),'employee');
 assert.equal(portalForLocation('/','?portal=employee'),'employee');
 for(const path of ['/','/login','/employee-other'])assert.equal(portalForLocation(path),'admin');
});
test('role landing preserves employee and HR workspace separation',()=>{assert.equal(canonicalPortalPath('Employee'),'/employee');for(const role of ['Developer','SuperAdmin','CompanyAdmin'])assert.equal(canonicalPortalPath(role),'/');});
