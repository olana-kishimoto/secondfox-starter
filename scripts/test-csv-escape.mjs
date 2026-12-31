// @ts-check
import { csvEscape } from "../src/lib/csv-escape.ts";

let pass = 0;
let fail = 0;

function eq(label, actual, expected) {
  if (actual === expected) {
    console.log(`  ok  ${label}`);
    pass++;
  } else {
    console.error(`  FAIL ${label}`);
    console.error(`       expected: ${JSON.stringify(expected)}`);
    console.error(`       actual:   ${JSON.stringify(actual)}`);
    fail++;
  }
}

// 数値型は ' を付けない
eq("number -1200",     csvEscape(-1200),    '"-1200"');
eq("number 0",         csvEscape(0),        '"0"');
eq("number 1200.5",    csvEscape(1200.5),   '"1200.5"');

// 数値形式の文字列は ' を付けない
eq("string '-1200'",   csvEscape("-1200"),  '"-1200"');
eq("string '-1.5'",    csvEscape("-1.5"),   '"-1.5"');

// 数式・記号始まりは ' プレフィックス
eq("string '=SUM(A1)'",  csvEscape("=SUM(A1)"),    '"\'=SUM(A1)"');
eq("string '+81-3-1234'",csvEscape("+81-3-1234"),  '"\'+81-3-1234"');
eq("string '@mention'",  csvEscape("@mention"),    '"\'@mention"');

// 数字でない - 始まりは ' プレフィックス
eq("string '-'",         csvEscape("-"),            '"\'-"');
eq("string '-1+1'",      csvEscape("-1+1"),         '"\'-1+1"');

// ダブルクォートは二重化
eq("double quote",       csvEscape('say "hi"'),     '"say ""hi"""');

// null / undefined は空文字
eq("null",               csvEscape(null),           '""');
eq("undefined",          csvEscape(undefined),      '""');

// タブ・CR で始まる値は ' プレフィックス
eq("tab prefix",         csvEscape("\tvalue"),       '"\'\tvalue"');
eq("CR prefix",          csvEscape("\rvalue"),        '"\'\rvalue"');

// 正の整数は ' を付けない
eq("number 1200",        csvEscape(1200),            '"1200"');

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
