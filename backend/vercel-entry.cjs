const mod = require('./dist/vercel.js');
const app = mod && mod.default ? mod.default : mod;
module.exports = app;
