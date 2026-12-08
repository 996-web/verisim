// Run from any directory with Node.js 22+; all modules and data are local.
import assert from 'node:assert/strict';
import {modules,makeBench,prepareWave,chooseTop,explain} from '../hdl.js';
import {parseVCD,display,timeText} from '../vcd.js';
import {pack,unpack} from '../project.js';

const src='module adder #(parameter W=4)(input clk, rst_n, input [W-1:0] a,b, output [W-1:0] y);assign y=a+b;endmodule';
const bench=makeBench(src,'adder');
assert.match(bench,/always #5 clk/);
assert.match(bench,/#12 rst_n = 1/);
assert.match(bench,/reg \[W-1:0\] b;/);
assert.equal(modules(bench)[0].name,'adder_tb');
assert.equal(chooseTop(['helper','tb'],'module helper; endmodule module tb; helper child(); endmodule',''),'tb');
assert.throws(()=>chooseTop(['first','second'],'module first;endmodule module second;endmodule',''));
const recorded=prepareWave(bench,'adder_tb',true);
assert.match(recorded.src,/\$dumpvars\(0, adder_tb\)/);
assert.equal(prepareWave(recorded.src,'adder_tb',true).src,recorded.src);
assert.equal(prepareWave(bench,'adder_tb',false).src,bench);
assert.match(explain('You can not instantiate module tb within itself.'),/递归/);

const text='$timescale 10 ps $end\n$scope module tb $end\n$var wire 4 ! a [3:0] $end\n$var wire 4 ! alias [3:0] $end\n$upscope $end\n$enddefinitions $end\n#0 b1x0z !\n#12 b1100 !';
const wave=parseVCD(text),v=wave.vars[0];
assert.equal(wave.vars[1].i,v.i);
assert.equal(timeText(12,wave.scale),'120 ps');
assert.equal(display(v,'1100',10,true),'-4');
assert.equal(display(v,'1x0z',2,false),'1x0z');
assert.equal(display({...v,width:1},'1',10,true),'-1');
assert.equal(display(v,'1100',8,false),'14');
assert.equal(display(v,'1100',16,false),'C');

const files=[{name:'design.v',role:'design',src},{name:'testbench.v',role:'test',src:bench},{name:'adder_netlist.v',role:'generated',src:'module adder; endmodule'}];
const imported=unpack(pack(files,{gen:'2005',top:'adder_tb'},null));
assert.deepEqual(imported.files,files);
assert.equal(imported.options.top,'adder_tb');
console.log('通过：测试顶层、模板、自动波形、诊断、VCD 时间与四态数值、ZIP 角色往返。');
