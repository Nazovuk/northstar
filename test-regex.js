const t1 = "Silver Lake, Egon Durban sell $4.3m in Dell Technologies (NYSE:DELL) stock".toLowerCase();
const regex1 = /(?:sell|disposed|sold|sale|reduces|liquidates|offloaded)[\s\w\$\.\,]{0,40}(?:shares|stake|position|holding|stock|in)/i;

console.log("DELL:", regex1.test(t1));

const t2 = "Bernstein initiates Celsius stock with outperform rating".toLowerCase();
console.log("CELH:", /outperform/i.test(t2));

const t3 = "UnitedHealth Group stock moves -1.28%".toLowerCase();
console.log("UNH moves:", /moves? -?\d+(\.\d+)?%/.test(t3));

