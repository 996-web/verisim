const HA_TB = title => `\`timescale 1ns/1ps
module tb;
  reg  a, b;
  wire sum, carry;

  half_adder dut(.a(a), .b(b), .s(sum), .c(carry));

  initial begin
    $dumpfile("dump.vcd");
    $dumpvars(0, tb);
    $display("=== Half Adder — ${title} ===");
    $monitor("t=%0d ns  a=%b b=%b -> sum=%b carry=%b", $time, a, b, sum, carry);
    a=0; b=0;
    #10 a=0; b=1;
    #10 a=1; b=0;
    #10 a=1; b=1;
    #10 $finish;
  end
endmodule
`;
export const EXAMPLES = {
  gate: { tb: HA_TB('Gate-Level'), design:
`\`timescale 1ns/1ps
// Gate-Level Modeling: structural netlist of gate primitives
module half_adder(input a, input b, output s, output c);
  xor (s, a, b);   // sum   = a ^ b
  and (c, a, b);   // carry = a & b
endmodule
` },
  dataflow: { tb: HA_TB('Dataflow'), design:
`\`timescale 1ns/1ps
// Dataflow Modeling: continuous assignment with logic operators
module half_adder(input a, input b, output s, output c);
  assign s = a ^ b;   // sum
  assign c = a & b;   // carry
endmodule
` },
  behavioral: { tb: HA_TB('Behavioral'), design:
`\`timescale 1ns/1ps
// Behavioral Modeling: procedural always block (combinational)
module half_adder(input a, input b, output reg s, output reg c);
  always @(*) begin
    s = a ^ b;        // blocking assignments for combinational logic
    c = a & b;
  end
endmodule
` },
  shiftreg: {
    design:
`\`timescale 1ns/1ps
// 4-bit shift register (serial in, parallel out) — pure DFF chain
module shiftreg(input wire clk, input wire rst, input wire din,
                output reg q0, output reg q1, output reg q2, output reg q3);
  always @(posedge clk or posedge rst)
    if (rst) begin q0<=0; q1<=0; q2<=0; q3<=0; end
    else     begin q0<=din; q1<=q0; q2<=q1; q3<=q2; end   // shift one stage per clock
endmodule
`,
    tb:
`\`timescale 1ns/1ps
module tb;
  reg clk = 0, rst = 1, din = 0;
  wire q0, q1, q2, q3;

  shiftreg dut(.clk(clk), .rst(rst), .din(din), .q0(q0), .q1(q1), .q2(q2), .q3(q3));

  always #5 clk = ~clk;          // 10 ns clock

  initial begin
    $dumpfile("dump.vcd");
    $dumpvars(0, tb);
    $display(" t    din  q3q2q1q0");
    $monitor("%3d    %b    %b%b%b%b", $time, din, q3, q2, q1, q0);
    #12 rst = 0;
    din=1; #10 din=0; #10 din=1; #10 din=1; #10 din=0;   // push pattern 1,0,1,1
    #60 $finish;
  end
endmodule
`
  },
  counter2: {
    design:
`\`timescale 1ns/1ps
// 2-bit synchronous counter with asynchronous reset
module counter2(input wire clk, input wire rst, output reg q0, output reg q1);
  always @(posedge clk or posedge rst)
    if (rst) {q1,q0} <= 2'b0;
    else     {q1,q0} <= {q1,q0} + 2'b1;
endmodule
`,
    tb:
`\`timescale 1ns/1ps
module tb;
  reg clk = 0, rst = 1;
  wire q0, q1;

  counter2 dut(.clk(clk), .rst(rst), .q0(q0), .q1(q1));

  always #5 clk = ~clk;          // 10 ns clock

  initial begin
    $dumpfile("dump.vcd");
    $dumpvars(0, tb);
    $display(" t    q1q0");
    $monitor("%3d    %b%b", $time, q1, q0);
    #12 rst = 0;
    #80 $finish;
  end
endmodule
`
  },
  include: {                                   // v1.40: three tabs — the extra tab is `include'd, not compiled on its own
    design:
`\`timescale 1ns/1ps
// Multiple files: full adder built from two half adders (hierarchical modeling)
\`include "halfadder.v"      // the extra tab "halfadder.v" is pasted in here by the preprocessor
module full_adder(input a, input b, input cin, output s, output cout);
  wire s1, c1, c2;
  half_adder ha1(.a(a),  .b(b),   .s(s1), .c(c1));
  half_adder ha2(.a(s1), .b(cin), .s(s),  .c(c2));
  or (cout, c1, c2);
endmodule
`,
    tb:
`\`timescale 1ns/1ps
module tb;
  reg  a, b, cin;
  wire s, cout;

  full_adder dut(.a(a), .b(b), .cin(cin), .s(s), .cout(cout));

  initial begin
    $dumpfile("dump.vcd");
    $dumpvars(0, tb);
    $display(" a b cin | cout s");
    $monitor(" %b %b  %b  |  %b   %b", a, b, cin, cout, s);
    {a,b,cin} = 3'b000;
    repeat (7) #10 {a,b,cin} = {a,b,cin} + 1;   // walk the whole truth table
    #10 $finish;
  end
endmodule
`,
    extra: [ { name: 'halfadder.v', src:
`\`timescale 1ns/1ps
// halfadder.v — extra tab: NOT compiled on its own, it is pulled in by \`include
module half_adder(input a, input b, output s, output c);
  xor (s, a, b);
  and (c, a, b);
endmodule
` } ]
  }
};
