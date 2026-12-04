// De server staat in dezelfde repo (`server/`), met haar eigen node_modules.
// De app importeert enkel `server/src/contract.ts`; de rest hoort Metro niet te zien.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.blockList = [/\/server\/node_modules\/.*/];

module.exports = config;
