const OFFLINE_VERSION="9e45c1ffd4c3";
const OFFLINE_ASSETS=[
  {
    "path": "app.js",
    "size": 26426,
    "sha256": "818a0447c9c308360fae12fe057bff99ec27e506495d27f8bb5badbbba417e03"
  },
  {
    "path": "elk.bundled.js",
    "size": 1343772,
    "sha256": "49e898f1ec8993f122453f93ecd5f4144a7256ef8f3ed1ae6b5cfab8a16bda05"
  },
  {
    "path": "engine-download.js",
    "size": 2514,
    "sha256": "92825a8911539f63d780df48803b06f393b5add48ec6924a349359d59d44f923"
  },
  {
    "path": "examples.js",
    "size": 4403,
    "sha256": "a2d56c9be48649e19a24a637adbe4b9da26ac5178c3a54bab8e99b1b058b61f4"
  },
  {
    "path": "examples/basic/fulladder_tb.v",
    "size": 451,
    "sha256": "e2225dd2a50e2630bd87b1dc631e96e213d82b6d3cb43b0f0e6f77d830ed759d"
  },
  {
    "path": "examples/basic/fulladder.v",
    "size": 194,
    "sha256": "860b35cf3e9e74b3a8b9151fb0b4296cf659589c97be4dcbc5960b0ceb52f312"
  },
  {
    "path": "examples/basic/halfadder_tb.v",
    "size": 408,
    "sha256": "0cf3cc6e6aadaa7e0b671dde2c4476439c4d6c1920b9b62aafbc7663c4d2bc41"
  },
  {
    "path": "examples/basic/halfadder.v",
    "size": 106,
    "sha256": "1f64eebdfbbb7e68255e00489e0054ea7490ac574f4be7639a86695a65690013"
  },
  {
    "path": "examples/basic/two_to_four_decoder_tb.v",
    "size": 582,
    "sha256": "0a6f2c0bd56a51853b5727c619d9d30913b20f5d477fbd6a7eb4c42d79712073"
  },
  {
    "path": "examples/basic/two_to_four_decoder.v",
    "size": 411,
    "sha256": "3bfa77f4f62716d7b97ec1ff8b96d917361d897946879af60505af46eedfd5c0"
  },
  {
    "path": "examples/basic/twogates_tb.v",
    "size": 395,
    "sha256": "c570f17c2dbb095ce1cc6db2567ee3778555682ba4ab1dbc5129ac7cfede60f7"
  },
  {
    "path": "examples/basic/twogates.v",
    "size": 109,
    "sha256": "df966ed4af808d88069803e4bdda3dfac6fa63fa75d6889adf940aa5f5b7c46d"
  },
  {
    "path": "examples/riscv-soc/design.v",
    "size": 61201,
    "sha256": "450d3df3e388623d7998449f1410301643d16e94f2e87013149941f44d0128d9"
  },
  {
    "path": "examples/riscv-soc/testbench.v",
    "size": 12341,
    "sha256": "d5020c5586ded1e8490db9749927f130ea421e9144562c3aeb6b8c3d04d70b95"
  },
  {
    "path": "hdl.js",
    "size": 7390,
    "sha256": "842d10d4eacacaa0f769e276b751f704e833b6f835fa6c9dd1e619b8486518f0"
  },
  {
    "path": "icon.svg",
    "size": 356,
    "sha256": "41507387e3f989aa67f7e50bbee88be5075e1b9516b0f9325a51e7575c69b989"
  },
  {
    "path": "index.html",
    "size": 4680,
    "sha256": "1107dd0a1d43a15862c35bd12f4c5c6583651c70cf896320443cb14cf0b17f43"
  },
  {
    "path": "ivl.js",
    "size": 66100,
    "sha256": "a2f56ba8611135d43971053605fb013550dc30d1671e9808a7f82ab02838e915"
  },
  {
    "path": "ivl.wasm",
    "size": 1670232,
    "sha256": "8e909e2d9c7e7ee7a59c25694fa923eae3d60b78993b6e42cc2f53701dc42cea"
  },
  {
    "path": "ivlpp.js",
    "size": 160083,
    "sha256": "97d41e9cd11588b7bdbc952873cd71658165e6bd7938c5d39275cedb9ddad405"
  },
  {
    "path": "ivlpp.wasm",
    "size": 121092,
    "sha256": "039bfd9a34d5fb527f1309a680a8361c259bd4d6d4d1e6e91020e28da39487c0"
  },
  {
    "path": "layout-worker.js",
    "size": 2402,
    "sha256": "6528c15ab7882cfb8eefdcf89c6ecceae2a128417886810c6e6af907630ea05f"
  },
  {
    "path": "links.js",
    "size": 1898,
    "sha256": "cf055adbeb0a06e031ce13fd110ced4aa76ac2f559f4c3f862784657074a81d2"
  },
  {
    "path": "lint.js",
    "size": 6027,
    "sha256": "3440af095ed825f077fd796e72282316d9e07b54a88b405481f6fc4648225388"
  },
  {
    "path": "manifest.webmanifest",
    "size": 289,
    "sha256": "592e70eb121262403443db5904d0895fa9c6d656c05c660c3abfb8ed4afb7507"
  },
  {
    "path": "netlistsvg.bundle.js",
    "size": 1201058,
    "sha256": "105d62fae18bdc220e3f3bbbb75947ac3061ed92afe5023848d90756d88fcd8f"
  },
  {
    "path": "offline.js",
    "size": 5241,
    "sha256": "ddab6adeb8e3bff98cad249fd8a3e13a8f02b17d86efe3a0d17e1d4c54d9b1ba"
  },
  {
    "path": "original.css",
    "size": 12007,
    "sha256": "e4ee2029b5fbf7f1bd16003b4e57a13d2d10788bfe56aea071691bc5262b6da6"
  },
  {
    "path": "project.js",
    "size": 4288,
    "sha256": "d096557f945f76ac58301058ebd03461956908b94c5108e199387d6f27c81115"
  },
  {
    "path": "rtl-source.js",
    "size": 1477,
    "sha256": "b3c40539a28a007c2b48ccc0916a080f47b8174e7b8fbc51848a04cb22b84376"
  },
  {
    "path": "schematic.js",
    "size": 12948,
    "sha256": "de8c2a466e12a8674621dc7dfef95c4fdb90ec821d8b74a20831c20d9eedd0f7"
  },
  {
    "path": "sim-worker.js",
    "size": 5823,
    "sha256": "3e46bc252c5d97dc439a5a53b9175056a3d8fca243535064186f2fbdbdf5c87b"
  },
  {
    "path": "studio.css",
    "size": 5701,
    "sha256": "ff20769085b81a55f6028fe307929754c2923ed538a576141eb21dc01bfb41b2"
  },
  {
    "path": "synth-worker.js",
    "size": 3248,
    "sha256": "8f41b3314040b27ebe80aa9888b9ea56d384600768a4e5a1849711acfa94c117"
  },
  {
    "path": "vcd.js",
    "size": 3559,
    "sha256": "124052c2a761ff930833ba5c4ed314a41b0768d068ff7713d1c63ada9157cae1"
  },
  {
    "path": "vendor/cm/addon/dialog/dialog.css",
    "size": 507,
    "sha256": "5df690d771f12118348562dd2a90060433ae2edeccd0908abcaa4480b1e3e468"
  },
  {
    "path": "vendor/cm/addon/dialog/dialog.js",
    "size": 5252,
    "sha256": "fd8c925fcc25357617faff21220c026bb91a617b995268d96c5d39232fd42833"
  },
  {
    "path": "vendor/cm/addon/edit/matchbrackets.js",
    "size": 6818,
    "sha256": "9d0e5ee4c199fcbe487a901860c2cf7d007263852677dd5858098fcaa8580f1e"
  },
  {
    "path": "vendor/cm/addon/hint/show-hint.css",
    "size": 649,
    "sha256": "9058c1c14fcdae199b490bb6214f36a216b9ce84d7df2084830ebb6a60337651"
  },
  {
    "path": "vendor/cm/addon/hint/show-hint.js",
    "size": 19792,
    "sha256": "f5cba0672058459ef1d9d7f3c7dc94c0078a4a73604fdd4366b2fb51a9aa498d"
  },
  {
    "path": "vendor/cm/addon/search/search.js",
    "size": 11863,
    "sha256": "4949580371fcd81c0ad70164b169dd8bcab2bd9869eddaa0d7e295508bec7a04"
  },
  {
    "path": "vendor/cm/addon/search/searchcursor.js",
    "size": 12234,
    "sha256": "2c0b8cd8fe7ca5ca2253f4aacc914b390bff5b3cac3475df66c43a9ea8c8ccbe"
  },
  {
    "path": "vendor/cm/lib/codemirror.css",
    "size": 8720,
    "sha256": "eb494ea972d2661ef86f7f6ac656dd6786d721e49c9c1b46e1eb967e4b6f9bf3"
  },
  {
    "path": "vendor/cm/lib/codemirror.js",
    "size": 402012,
    "sha256": "0644e6418c4129c9584b9b772b8b8bdb0b4fbab1efd848a98baf1fe147381f22"
  },
  {
    "path": "vendor/cm/mode/verilog/verilog.js",
    "size": 29786,
    "sha256": "ae7c58b13650019ca08760e04f3ece3315e889eb5aa849a34400f16542610eb1"
  },
  {
    "path": "vendor/cm/theme/material-darker.css",
    "size": 2607,
    "sha256": "5835aabae48149dbf6d47cf61160155f030e33882b4a80c35f9a3d60ed068680"
  },
  {
    "path": "vendor/yosys/gen/bundle.js",
    "size": 479434,
    "sha256": "f90fdaced0b9fd3d9c82c7227563b0be95741156c7e3aa1c4ddead36db02c93f"
  },
  {
    "path": "vendor/yosys/gen/yosys-resources.0.tar",
    "size": 10618880,
    "sha256": "4f75f6b128219c04f4eddda1b1cff0e98397d1056e0d0ae465163ef994b19995"
  },
  {
    "path": "vendor/yosys/gen/yosys.core.wasm",
    "size": 41397128,
    "sha256": "975361dadbf28759e5866e5cc243260fde0c353257e6d444e9d206f10536808e"
  },
  {
    "path": "vendor/yosys/gen/yosys.core2.wasm",
    "size": 34681,
    "sha256": "ace1cb4255004a19b981504ed09b89a3434ac6793b2eb63c1b9b94f832787663"
  },
  {
    "path": "vendor/yosys/gen/yosys.core3.wasm",
    "size": 1382,
    "sha256": "7a150b14646a4399c6808550bc6d002159b866a5bdeec53d1fb862037513c497"
  },
  {
    "path": "vendor/yosys/gen/yosys.core4.wasm",
    "size": 630,
    "sha256": "619c1d191cf4aa9a55e6650f35f6c3e6d976a2268cf702fa697370c4ad317990"
  },
  {
    "path": "vendor/zip/esm/browser.js",
    "size": 89198,
    "sha256": "8cc1f687e0159e977addb6b85e274dbd11e622cf151f4fcb7b85d49622ea43e7"
  },
  {
    "path": "vvp.js",
    "size": 67164,
    "sha256": "7bb3762198fb5297726bdd0714b4bcc2ac09d99122deefba544d45c6beaebb05"
  },
  {
    "path": "vvp.wasm",
    "size": 909906,
    "sha256": "c38bf14a399b66a226fecc90285f35f465eeb759bf37aee59f6aed9cb7e948bd"
  },
  {
    "path": "wave.js",
    "size": 8669,
    "sha256": "7e39d7c36461a0618fcbcae2a25ad8bc1d07c92f6960d1cf61f00eac2b9412e0"
  }
];
