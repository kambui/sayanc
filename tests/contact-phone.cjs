const vm = require('node:vm');
const fs = require('node:fs');
const assert = require('node:assert/strict');
const buttons = [...'123456789#0*'].map(digit => ({dataset:{digit},addEventListener(_,fn){this.click=fn;}}));
const output = {}, played = []; let scheduled, delay;
const context = {document:{querySelector(selector){return selector === '.contact-phone' ? {querySelectorAll(){return buttons;}} : output;}}, Audio:class {constructor(src){this.src=src;}pause(){}play(){played.push(this.src);return Promise.resolve();}},matchMedia(){return {matches:true};},setTimeout(fn,ms){scheduled=fn;delay=ms;return 1;},clearTimeout(){scheduled=null;}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../web/scripts/contact-phone.js','utf8'),context);
function press(s){for(const digit of s)buttons.find(b=>b.dataset.digit===digit).click();}
for(const number of ['9674232927','412972286']) { press('*'+number); assert.equal(delay,3000);assert.ok(!played.at(-1).endsWith('/right.mp3'));scheduled();assert.ok(played.at(-1).endsWith('/right.mp3')); }
press('*123'); scheduled();assert.ok(played.at(-1).endsWith('/wrong.mp3'));
press('*967');assert.equal(scheduled,null);press('#');scheduled();assert.ok(played.at(-1).endsWith('/wrong.mp3'));
press('*412972286');press('*');assert.equal(scheduled,null);assert.equal(output.textContent,'Dial either phone number');
console.log('Passed: both correct numbers, three-second delay, wrong number, partial check, clear cancels result.');
