import { criarNucleo } from './banco.nucleo.js';
const nucleo = criarNucleo((m, transferir) => postMessage(m, transferir || []));
onmessage = e => nucleo.receber(e.data);
